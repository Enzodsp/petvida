import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db } from '../config/firebase-init';
import { firebaseConverter } from '../converters/firebaseConverter';
import { Cuidado } from '../models/Cuidado';
import { converterParaData } from '../utils/statusVacina';

const cuidadosCollection = collection(db, 'cuidados').withConverter(
  firebaseConverter(Cuidado)
);

const TIPOS_CUIDADO_VALIDOS = [
  'VERMIFUGO',
  'MEDICAMENTO',
  'BANHO',
  'CONSULTA',
];

function obterUsuarioId(usuarioId) {
  const uid = usuarioId ?? auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Usuário não autenticado. Faça login para continuar.');
  }
  return uid;
}

export async function criarCuidado(dados, usuarioId) {
  const uid = obterUsuarioId(usuarioId);

  if (!dados.petId) {
    throw new Error('Selecione o pet vinculado ao cuidado.');
  }
  if (!TIPOS_CUIDADO_VALIDOS.includes(dados.tipo)) {
    throw new Error('Tipo de cuidado inválido.');
  }
  if (!dados.titulo || !dados.titulo.trim()) {
    throw new Error('Informe o título do cuidado.');
  }

  const dataPrevista = converterParaData(dados.dataPrevista);
  if (!dataPrevista) {
    throw new Error('Informe uma data prevista válida.');
  }

  try {
    const novoCuidado = new Cuidado({
      petId: dados.petId,
      usuarioId: uid,
      tipo: dados.tipo,
      titulo: dados.titulo.trim(),
      dataPrevista,
      observacoes: dados.observacoes?.trim() || null,
      concluido: Boolean(dados.concluido),
    });

    const docRef = await addDoc(cuidadosCollection, novoCuidado);
    novoCuidado.id = docRef.id;
    return novoCuidado;
  } catch (error) {
    if (error instanceof Error) {
      throw error;
    }
    throw new Error('Não foi possí­vel registrar o cuidado. Tente novamente.');
  }
}

export async function listarCuidadosPorPet(petId, usuarioId) {
  const uid = obterUsuarioId(usuarioId);

  if (!petId) {
    throw new Error('Identificador do pet não informado.');
  }

  try {
    const q = query(
      cuidadosCollection,
      where('petId', '==', petId),
      where('usuarioId', '==', uid)
    );
    const snapshot = await getDocs(q);
    return snapshot.docs
      .map((item) => item.data())
      .sort((a, b) => a.dataPrevista.getTime() - b.dataPrevista.getTime());
  } catch {
    throw new Error('Não foi possí­vel carregar os cuidados deste pet.');
  }
}

export async function listarCuidadosDoUsuario(usuarioId) {
  const uid = obterUsuarioId(usuarioId);

  try {
    const q = query(cuidadosCollection, where('usuarioId', '==', uid));
    const snapshot = await getDocs(q);
    return snapshot.docs
      .map((item) => item.data())
      .sort((a, b) => a.dataPrevista.getTime() - b.dataPrevista.getTime());
  } catch {
    throw new Error('Não foi possí­vel carregar a agenda de cuidados.');
  }
}

export async function buscarCuidadoPorId(id, usuarioId) {
  const uid = obterUsuarioId(usuarioId);

  if (!id) {
    throw new Error('Identificador do cuidado não informado.');
  }

  try {
    const snapshot = await getDoc(doc(cuidadosCollection, id));
    if (!snapshot.exists()) {
      return null;
    }
    const cuidado = snapshot.data();
    if (cuidado.usuarioId !== uid) {
      throw new Error('Você não tem permissão para acessar este cuidado.');
    }
    return cuidado;
  } catch (error) {
    if (error instanceof Error) {
      throw error;
    }
    throw new Error('Não foi possível carregar os dados do cuidado.');
  }
}

export async function atualizarCuidado(id, dados, usuarioId) {
  const uid = obterUsuarioId(usuarioId);
  const cuidadoExistente = await buscarCuidadoPorId(id, uid);

  if (!cuidadoExistente) {
    throw new Error('Cuidado não encontrado.');
  }

  if (dados.tipo !== undefined && !TIPOS_CUIDADO_VALIDOS.includes(dados.tipo)) {
    throw new Error('Tipo de cuidado inválido.');
  }
  if (dados.titulo !== undefined && !dados.titulo.trim()) {
    throw new Error('Informe o tí­tulo do cuidado.');
  }

  const dataPrevista =
    dados.dataPrevista !== undefined
      ? converterParaData(dados.dataPrevista)
      : cuidadoExistente.dataPrevista;

  if (!dataPrevista) {
    throw new Error('A data prevista informada é inválida.');
  }

  try {
    const cuidadoAtualizado = new Cuidado({
      ...cuidadoExistente,
      id,
      usuarioId: uid,
      tipo: dados.tipo ?? cuidadoExistente.tipo,
      titulo:
        dados.titulo !== undefined
          ? dados.titulo.trim()
          : cuidadoExistente.titulo,
      dataPrevista,
      observacoes:
        dados.observacoes !== undefined
          ? dados.observacoes?.trim() || null
          : cuidadoExistente.observacoes,
      concluido:
        dados.concluido !== undefined
          ? Boolean(dados.concluido)
          : cuidadoExistente.concluido,
    });

    await setDoc(doc(cuidadosCollection, id), cuidadoAtualizado);
    return cuidadoAtualizado;
  } catch (error) {
    if (error instanceof Error) {
      throw error;
    }
    throw new Error('Não foi possí­vel atualizar o cuidado.');
  }
}

export async function alternarConcluido(id, concluido, usuarioId) {
  const uid = obterUsuarioId(usuarioId);
  const cuidadoExistente = await buscarCuidadoPorId(id, uid);

  if (!cuidadoExistente) {
    throw new Error('Cuidado não encontrado.');
  }

  try {
    await updateDoc(doc(cuidadosCollection, id), { concluido });
  } catch {
    throw new Error('Não foi possí­vel atualizar o status do cuidado.');
  }
}

export async function excluirCuidado(id, usuarioId) {
  const uid = obterUsuarioId(usuarioId);
  const cuidadoExistente = await buscarCuidadoPorId(id, uid);

  if (!cuidadoExistente) {
    throw new Error('Cuidado não encontrado.');
  }

  try {
    await deleteDoc(doc(cuidadosCollection, id));
  } catch {
    throw new Error('Não foi possí­vel excluir o cuidado.');
  }
}
