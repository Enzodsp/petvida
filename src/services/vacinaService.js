import { isAfter, startOfDay } from 'date-fns';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { auth, db } from '../config/firebase-init';
import { firebaseConverter } from '../converters/firebaseConverter';
import { Vacina } from '../models/Vacina';
import {
  calcularStatusVacina,
  converterParaData,
} from '../utils/statusVacina';
import { excluirImagemLocal } from './armazenamentoService';

const vacinasCollection = collection(db, 'vacinas').withConverter(
  firebaseConverter(Vacina)
);

function obterUsuarioId(usuarioId) {
  const uid = usuarioId ?? auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Usuário não autenticado. Faça login para continuar.');
  }
  return uid;
}

function validarDatasVacina(dataAplicacao, dataReforco) {
  if (
    dataReforco &&
    !isAfter(startOfDay(dataReforco), startOfDay(dataAplicacao))
  ) {
    throw new Error(
      'A data de reforço deve ser posterior à data de aplicação da vacina.'
    );
  }
}

export async function criarVacina(dados, usuarioId) {
  const uid = obterUsuarioId(usuarioId);

  if (!dados.petId) {
    throw new Error('Selecione o pet vinculado á vacina.');
  }
  if (!dados.nome || !dados.nome.trim()) {
    throw new Error('Informe o nome da vacina.');
  }

  const dataAplicacao = converterParaData(dados.dataAplicacao);
  if (!dataAplicacao) {
    throw new Error('Informe uma data de aplicação válida.');
  }

  const dataReforco =
    dados.dataReforco !== undefined && dados.dataReforco !== null
      ? converterParaData(dados.dataReforco)
      : null;

  if (dados.dataReforco && !dataReforco) {
    throw new Error('A data de reforço informada é inválida.');
  }

  validarDatasVacina(dataAplicacao, dataReforco);

  try {
    const novaVacina = new Vacina({
      petId: dados.petId,
      usuarioId: uid,
      nome: dados.nome.trim(),
      dataAplicacao,
      dataReforco,
      localVeterinario: dados.localVeterinario?.trim() || null,
      observacoes: dados.observacoes?.trim() || null,
      comprovanteUrl: dados.comprovanteUrl ?? null,
      status: calcularStatusVacina(dataReforco),
    });

    const docRef = await addDoc(vacinasCollection, novaVacina);
    novaVacina.id = docRef.id;
    return novaVacina;
  } catch (error) {
    if (error instanceof Error) {
      throw error;
    }
    throw new Error('Não foi possível registrar a vacina. Tente novamente.');
  }
}

export async function listarVacinasPorPet(petId, usuarioId) {
  const uid = obterUsuarioId(usuarioId);

  if (!petId) {
    throw new Error('Identificador do pet não informado.');
  }

  try {
    const q = query(
      vacinasCollection,
      where('petId', '==', petId),
      where('usuarioId', '==', uid)
    );
    const snapshot = await getDocs(q);
    return snapshot.docs
      .map((item) => item.data())
      .sort((a, b) => b.dataAplicacao.getTime() - a.dataAplicacao.getTime());
  } catch {
    throw new Error('Não foi possível carregar as vacinas deste pet.');
  }
}

export async function listarVacinasDoUsuario(usuarioId) {
  const uid = obterUsuarioId(usuarioId);

  try {
    const q = query(vacinasCollection, where('usuarioId', '==', uid));
    const snapshot = await getDocs(q);
    return snapshot.docs
      .map((item) => item.data())
      .sort((a, b) => b.dataAplicacao.getTime() - a.dataAplicacao.getTime());
  } catch {
    throw new Error('Não foi possível carregar o histórico de vacinas.');
  }
}

export async function buscarVacinaPorId(id, usuarioId) {
  const uid = obterUsuarioId(usuarioId);

  if (!id) {
    throw new Error('Identificador da vacina não informado.');
  }

  try {
    const snapshot = await getDoc(doc(vacinasCollection, id));
    if (!snapshot.exists()) {
      return null;
    }
    const vacina = snapshot.data();
    if (vacina.usuarioId !== uid) {
      throw new Error('Você não tem permissão para acessar esta vacina.');
    }
    return vacina;
  } catch (error) {
    if (error instanceof Error) {
      throw error;
    }
    throw new Error('Não foi possível carregar os dados da vacina.');
  }
}

export async function atualizarVacina(id, dados, usuarioId) {
  const uid = obterUsuarioId(usuarioId);
  const vacinaExistente = await buscarVacinaPorId(id, uid);

  if (!vacinaExistente) {
    throw new Error('Vacina não encontrada.');
  }

  if (dados.nome !== undefined && !dados.nome.trim()) {
    throw new Error('Informe o nome da vacina.');
  }

  const dataAplicacao =
    dados.dataAplicacao !== undefined
      ? converterParaData(dados.dataAplicacao)
      : vacinaExistente.dataAplicacao;

  if (!dataAplicacao) {
    throw new Error('A data de aplicação informada é inválida.');
  }

  let dataReforco = vacinaExistente.dataReforco ?? null;
  if (dados.dataReforco !== undefined) {
    if (dados.dataReforco === null || dados.dataReforco === '') {
      dataReforco = null;
    } else {
      const convertida = converterParaData(dados.dataReforco);
      if (!convertida) {
        throw new Error('A data de reforço informada é inválida.');
      }
      dataReforco = convertida;
    }
  }

  validarDatasVacina(dataAplicacao, dataReforco);

  const comprovanteAnterior = vacinaExistente.comprovanteUrl;

  try {
    const vacinaAtualizada = new Vacina({
      ...vacinaExistente,
      id,
      usuarioId: uid,
      nome: dados.nome !== undefined ? dados.nome.trim() : vacinaExistente.nome,
      dataAplicacao,
      dataReforco,
      localVeterinario:
        dados.localVeterinario !== undefined
          ? dados.localVeterinario?.trim() || null
          : vacinaExistente.localVeterinario,
      observacoes:
        dados.observacoes !== undefined
          ? dados.observacoes?.trim() || null
          : vacinaExistente.observacoes,
      comprovanteUrl:
        dados.comprovanteUrl !== undefined
          ? dados.comprovanteUrl
          : vacinaExistente.comprovanteUrl,
      status: calcularStatusVacina(dataReforco),
    });

    await setDoc(doc(vacinasCollection, id), vacinaAtualizada);

    if (
      dados.comprovanteUrl !== undefined &&
      comprovanteAnterior &&
      comprovanteAnterior !== dados.comprovanteUrl
    ) {
      await excluirImagemLocal(comprovanteAnterior);
    }

    return vacinaAtualizada;
  } catch (error) {
    if (error instanceof Error) {
      throw error;
    }
    throw new Error('Não foi possível atualizar a vacina.');
  }
}

export async function excluirVacina(id, usuarioId) {
  const uid = obterUsuarioId(usuarioId);
  const vacina = await buscarVacinaPorId(id, uid);

  if (!vacina) {
    throw new Error('Vacina não encontrada.');
  }

  try {
    await deleteDoc(doc(vacinasCollection, id));
    if (vacina.comprovanteUrl) {
      await excluirImagemLocal(vacina.comprovanteUrl);
    }
  } catch (error) {
    if (error instanceof Error) {
      throw error;
    }
    throw new Error('Não foi possí­vel excluir a vacina.');
  }
}
