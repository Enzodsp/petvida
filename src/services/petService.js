import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../config/firebase-init';
import { firebaseConverter } from '../converters/firebaseConverter';
import { Cuidado } from '../models/Cuidado';
import { Pet } from '../models/Pet';
import { Vacina } from '../models/Vacina';
import { converterParaData } from '../utils/statusVacina';
import { excluirImagemLocal } from './armazenamentoService';

const petsCollection = collection(db, 'pets').withConverter(
  firebaseConverter(Pet)
);
const vacinasCollection = collection(db, 'vacinas').withConverter(
  firebaseConverter(Vacina)
);
const cuidadosCollection = collection(db, 'cuidados').withConverter(
  firebaseConverter(Cuidado)
);

function obterUsuarioId(usuarioId) {
  const uid = usuarioId ?? auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Usuário não autenticado. Faça login para continuar.');
  }
  return uid;
}

function validarDadosPet(dados) {
  if (dados.nome !== undefined && !dados.nome.trim()) {
    throw new Error('Informe o nome do pet.');
  }
  if (dados.especie !== undefined && !dados.especie.trim()) {
    throw new Error('Informe a espécie do pet.');
  }
  if (dados.peso !== undefined && (Number.isNaN(dados.peso) || dados.peso < 0)) {
    throw new Error('Informe um peso válido.');
  }
  if (
    dados.dataNascimento !== undefined &&
    !converterParaData(dados.dataNascimento)
  ) {
    throw new Error('A data de nascimento informada é inválida.');
  }
}

export async function criarPet(dados, usuarioId) {
  const uid = obterUsuarioId(usuarioId);
  validarDadosPet(dados);

  try {
    const novoPet = new Pet({
      usuarioId: uid,
      nome: dados.nome.trim(),
      especie: dados.especie.trim(),
      raca: (dados.raca || '').trim(),
      dataNascimento: converterParaData(dados.dataNascimento) ?? new Date(),
      peso: dados.peso ?? 0,
      sexo: (dados.sexo || '').trim(),
      fotoUrl: dados.fotoUrl ?? null,
    });

    const docRef = await addDoc(petsCollection, novoPet);
    novoPet.id = docRef.id;
    return novoPet;
  } catch (error) {
    if (error instanceof Error) {
      throw error;
    }
    throw new Error('Não foi possível cadastrar o pet. Tente novamente.');
  }
}

export async function listarPets(usuarioId) {
  const uid = obterUsuarioId(usuarioId);

  try {
    const q = query(petsCollection, where('usuarioId', '==', uid));
    const snapshot = await getDocs(q);
    return snapshot.docs
      .map((item) => item.data())
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  } catch {
    throw new Error('Não foi possível carregar a lista de pets.');
  }
}

export async function buscarPetPorId(id, usuarioId) {
  const uid = obterUsuarioId(usuarioId);

  if (!id) {
    throw new Error('Identificador do pet não informado.');
  }

  try {
    const snapshot = await getDoc(doc(petsCollection, id));
    if (!snapshot.exists()) {
      return null;
    }
    const pet = snapshot.data();
    if (pet.usuarioId !== uid) {
      throw new Error('Você não tem permissão para acessar este pet.');
    }
    return pet;
  } catch (error) {
    if (error instanceof Error) {
      throw error;
    }
    throw new Error('Não foi possível carregar os dados do pet.');
  }
}

export async function atualizarPet(id, dados, usuarioId) {
  const uid = obterUsuarioId(usuarioId);
  validarDadosPet(dados);

  const petExistente = await buscarPetPorId(id, uid);
  if (!petExistente) {
    throw new Error('Pet não encontrado.');
  }

  const fotoAnterior = petExistente.fotoUrl;

  try {
    const petAtualizado = new Pet({
      ...petExistente,
      id,
      usuarioId: uid,
      nome: dados.nome !== undefined ? dados.nome.trim() : petExistente.nome,
      especie:
        dados.especie !== undefined
          ? dados.especie.trim()
          : petExistente.especie,
      raca: dados.raca !== undefined ? dados.raca.trim() : petExistente.raca,
      dataNascimento:
        dados.dataNascimento !== undefined
          ? (converterParaData(dados.dataNascimento) ??
            petExistente.dataNascimento)
          : petExistente.dataNascimento,
      peso: dados.peso !== undefined ? dados.peso : petExistente.peso,
      sexo: dados.sexo !== undefined ? dados.sexo.trim() : petExistente.sexo,
      fotoUrl:
        dados.fotoUrl !== undefined ? dados.fotoUrl : petExistente.fotoUrl,
    });

    await setDoc(doc(petsCollection, id), petAtualizado);

    if (
      dados.fotoUrl !== undefined &&
      fotoAnterior &&
      fotoAnterior !== dados.fotoUrl
    ) {
      await excluirImagemLocal(fotoAnterior);
    }

    return petAtualizado;
  } catch (error) {
    if (error instanceof Error) {
      throw error;
    }
    throw new Error('Não foi possível atualizar os dados do pet.');
  }
}

export async function excluirPet(id, usuarioId) {
  const uid = obterUsuarioId(usuarioId);
  const pet = await buscarPetPorId(id, uid);

  if (!pet) {
    throw new Error('Pet não encontrado.');
  }

  try {
    const vacinasQuery = query(
      vacinasCollection,
      where('petId', '==', id),
      where('usuarioId', '==', uid)
    );
    const cuidadosQuery = query(
      cuidadosCollection,
      where('petId', '==', id),
      where('usuarioId', '==', uid)
    );

    const [vacinasSnapshot, cuidadosSnapshot] = await Promise.all([
      getDocs(vacinasQuery),
      getDocs(cuidadosQuery),
    ]);

    const arquivosParaExcluir = [pet.fotoUrl];

    const batch = writeBatch(db);

    vacinasSnapshot.docs.forEach((vacinaDoc) => {
      const vacina = vacinaDoc.data();
      if (vacina.comprovanteUrl) {
        arquivosParaExcluir.push(vacina.comprovanteUrl);
      }
      batch.delete(vacinaDoc.ref);
    });

    cuidadosSnapshot.docs.forEach((cuidadoDoc) => {
      batch.delete(cuidadoDoc.ref);
    });

    batch.delete(doc(petsCollection, id));

    await batch.commit();

    await Promise.all(
      arquivosParaExcluir.map((uri) => excluirImagemLocal(uri))
    );
  } catch (error) {
    if (error instanceof Error) {
      throw error;
    }
    throw new Error(
      'Não foi possível excluir o pet e seus registros vinculados.'
    );
  }
}
