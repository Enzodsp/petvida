import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { onAuthStateChanged, reload } from 'firebase/auth';
import { auth } from '../config/firebase-init';
import {
  autenticar,
  cadastrar,
  encerrarSessao,
  obterUsuarioAtual,
  recuperarSenha,
} from '../services/authService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [usuarioDados, setUsuarioDados] = useState(null);
  const [loading, setLoading] = useState(true);

  const carregarDadosUsuario = useCallback(async (firebaseUser) => {
    if (!firebaseUser) {
      setUser(null);
      setUsuarioDados(null);
      return null;
    }

    try {
      await reload(firebaseUser);
    } catch {
      // Mantém o estado atual se não for possível recarregar (ex.: offline)
    }

    setUser(firebaseUser);

    if (!firebaseUser.emailVerified) {
      setUsuarioDados(null);
      return null;
    }

    try {
      const dados = await obterUsuarioAtual();
      setUsuarioDados(dados);
      return dados;
    } catch {
      setUsuarioDados(null);
      return null;
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      try {
        await carregarDadosUsuario(firebaseUser);
      } finally {
        setLoading(false);
      }
    });

    return unsubscribe;
  }, [carregarDadosUsuario]);

  const login = useCallback(async (email, senha) => {
    const dados = await autenticar(email, senha);
    setUser(auth.currentUser);
    setUsuarioDados(dados);
    return dados;
  }, []);

  const register = useCallback(async (nome, email, senha) => {
    const novoUsuario = await cadastrar(nome, email, senha);
    setUser(null);
    setUsuarioDados(null);
    return novoUsuario;
  }, []);

  const logout = useCallback(async () => {
    await encerrarSessao();
    setUser(null);
    setUsuarioDados(null);
  }, []);

  const resetPassword = useCallback(async (email) => {
    await recuperarSenha(email);
  }, []);

  const refreshUser = useCallback(async () => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      setUser(null);
      setUsuarioDados(null);
      return null;
    }
    return carregarDadosUsuario(currentUser);
  }, [carregarDadosUsuario]);

  return (
    <AuthContext.Provider
      value={{
        user,
        usuarioDados,
        loading,
        login,
        register,
        logout,
        resetPassword,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth deve ser utilizado dentro de um AuthProvider.');
  }
  return context;
}

export default AuthContext;
