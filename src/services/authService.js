import { FirebaseError } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { auth, db } from '../config/firebase-init';
import { firebaseConverter } from '../converters/firebaseConverter';
import { Usuario } from '../models/Usuario';

const usuariosCollection = collection(db, 'usuarios').withConverter(
  firebaseConverter(Usuario)
);

function mapearErroAuth(error, mensagemPadrao) {
  if (error instanceof FirebaseError) {
    switch (error.code) {
      case 'auth/email-already-in-use':
        return new Error('Este e-mail já está cadastrado em outra conta.');
      case 'auth/invalid-email':
        return new Error('O endereço de e-mail informado é inválido.');
      case 'auth/weak-password':
        return new Error('A senha deve ter pelo menos 6 caracteres.');
      case 'auth/user-not-found':
      case 'auth/wrong-password':
      case 'auth/invalid-credential':
        return new Error('E-mail ou senha incorretos.');
      case 'auth/user-disabled':
        return new Error(
          'Esta conta foi desativada. Entre em contato com o suporte.'
        );
      case 'auth/too-many-requests':
        return new Error(
          'Muitas tentativas seguidas. Aguarde alguns instantes e tente novamente.'
        );
      case 'auth/network-request-failed':
        return new Error(
          'Sem conexão com a internet. Verifique sua rede e tente novamente.'
        );
      default:
        return new Error(mensagemPadrao);
    }
  }

  if (error instanceof Error) {
    return error;
  }

  return new Error(mensagemPadrao);
}

export async function cadastrar(nome, email, senha) {
  const nomeLimpo = nome.trim();
  const emailLimpo = email.trim().toLowerCase();

  if (!nomeLimpo) {
    throw new Error('Informe seu nome para concluir o cadastro.');
  }
  if (!emailLimpo) {
    throw new Error('Informe um endereço de e-mail válido.');
  }
  if (!senha || senha.length < 6) {
    throw new Error('A senha deve ter pelo menos 6 caracteres.');
  }

  try {
    const credencial = await createUserWithEmailAndPassword(
      auth,
      emailLimpo,
      senha
    );
    const { user } = credencial;

    await updateProfile(user, { displayName: nomeLimpo });

    const novoUsuario = new Usuario({
      id: user.uid,
      nome: nomeLimpo,
      email: emailLimpo,
      emailVerificado: user.emailVerified,
      criadoEm: new Date(),
      fotoUrl: null,
    });

    await setDoc(doc(usuariosCollection, user.uid), novoUsuario);
    await sendEmailVerification(user);
    await signOut(auth);

    return novoUsuario;
  } catch (error) {
    throw mapearErroAuth(
      error,
      'Não foi possível criar sua conta. Tente novamente.'
    );
  }
}

export async function autenticar(email, senha) {
  const emailLimpo = email.trim().toLowerCase();

  if (!emailLimpo || !senha) {
    throw new Error('Informe seu e-mail e sua senha para entrar.');
  }

  try {
    const credencial = await signInWithEmailAndPassword(
      auth,
      emailLimpo,
      senha
    );
    const { user } = credencial;

    await reload(user);

    if (!user.emailVerified) {
      await signOut(auth);
      throw new Error(
        'Seu e-mail ainda não foi verificado. Acesse sua caixa de entrada (ou spam) e clique no link de verificação antes de entrar.'
      );
    }

    const usuarioRef = doc(usuariosCollection, user.uid);
    const snapshot = await getDoc(usuarioRef);

    if (snapshot.exists()) {
      const usuario = snapshot.data();
      if (!usuario.emailVerificado) {
        usuario.emailVerificado = true;
        await updateDoc(usuarioRef, { emailVerificado: true });
      }
      return usuario;
    }

    const usuarioFallback = new Usuario({
      id: user.uid,
      nome: user.displayName ?? '',
      email: user.email ?? emailLimpo,
      emailVerificado: true,
      criadoEm: new Date(),
      fotoUrl: user.photoURL ?? null,
    });

    await setDoc(usuarioRef, usuarioFallback);
    return usuarioFallback;
  } catch (error) {
    throw mapearErroAuth(
      error,
      'Não foi possível fazer login. Verifique seus dados e tente novamente.'
    );
  }
}

export async function recuperarSenha(email) {
  const emailLimpo = email.trim().toLowerCase();

  if (!emailLimpo) {
    throw new Error('Informe o e-mail cadastrado para recuperar sua senha.');
  }

  try {
    await sendPasswordResetEmail(auth, emailLimpo);
  } catch (error) {
    throw mapearErroAuth(
      error,
      'Não foi possível enviar o e-mail de recuperação de senha.'
    );
  }
}

export async function atualizarPerfil(dados) {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Usuário não autenticado. Faça login novamente.');
  }

  const nomeAtualizado =
    dados.nome !== undefined ? dados.nome.trim() : undefined;
  if (nomeAtualizado !== undefined && !nomeAtualizado) {
    throw new Error('O nome não pode ficar em branco.');
  }

  try {
    if (nomeAtualizado !== undefined) {
      await updateProfile(user, { displayName: nomeAtualizado });
    }

    const usuarioRef = doc(usuariosCollection, user.uid);
    const snapshot = await getDoc(usuarioRef);

    const usuarioAtual = snapshot.exists()
      ? snapshot.data()
      : new Usuario({
          id: user.uid,
          nome: user.displayName ?? '',
          email: user.email ?? '',
          emailVerificado: user.emailVerified,
          criadoEm: new Date(),
          fotoUrl: null,
        });

    const usuarioAtualizado = new Usuario({
      ...usuarioAtual,
      id: user.uid,
      nome: nomeAtualizado ?? usuarioAtual.nome,
      fotoUrl:
        dados.fotoUrl !== undefined ? dados.fotoUrl : usuarioAtual.fotoUrl,
      emailVerificado: user.emailVerified,
    });

    await setDoc(usuarioRef, usuarioAtualizado);
    return usuarioAtualizado;
  } catch (error) {
    throw mapearErroAuth(
      error,
      'Não foi possível atualizar os dados do perfil.'
    );
  }
}

export async function obterUsuarioAtual() {
  const user = auth.currentUser;
  if (!user) {
    return null;
  }

  try {
    const snapshot = await getDoc(doc(usuariosCollection, user.uid));
    if (snapshot.exists()) {
      return snapshot.data();
    }

    return new Usuario({
      id: user.uid,
      nome: user.displayName ?? '',
      email: user.email ?? '',
      emailVerificado: user.emailVerified,
      criadoEm: new Date(),
      fotoUrl: user.photoURL ?? null,
    });
  } catch (error) {
    throw mapearErroAuth(
      error,
      'Não foi possível carregar os dados do usuário.'
    );
  }
}

export async function encerrarSessao() {
  try {
    await signOut(auth);
  } catch (error) {
    throw mapearErroAuth(error, 'Não foi possível encerrar a sessão.');
  }
}
