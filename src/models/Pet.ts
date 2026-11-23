import {
  DocumentData,
  QueryDocumentSnapshot,
  SnapshotOptions,
  Timestamp,
} from 'firebase/firestore';
import { converterParaData } from '../utils/statusVacina';
import { BaseModel } from './BaseModel';

export class Pet extends BaseModel {
  usuarioId: string;
  nome: string;
  especie: string;
  raca: string;
  dataNascimento: Date;
  peso: number;
  sexo: string;
  fotoUrl?: string | null;

  constructor(dados?: Partial<Pet>) {
    super(dados?.id);
    this.usuarioId = dados?.usuarioId ?? '';
    this.nome = dados?.nome ?? '';
    this.especie = dados?.especie ?? '';
    this.raca = dados?.raca ?? '';
    this.dataNascimento = converterParaData(dados?.dataNascimento) ?? new Date();
    this.peso = dados?.peso ?? 0;
    this.sexo = dados?.sexo ?? '';
    this.fotoUrl = dados?.fotoUrl ?? null;
  }

  override toFirestore(): DocumentData {
    return {
      usuarioId: this.usuarioId,
      nome: this.nome,
      especie: this.especie,
      raca: this.raca,
      dataNascimento: Timestamp.fromDate(this.dataNascimento),
      peso: this.peso,
      sexo: this.sexo,
      fotoUrl: this.fotoUrl ?? null,
    };
  }

  override fromFirestore(
    snapshot: QueryDocumentSnapshot,
    options?: SnapshotOptions
  ): this {
    const data = snapshot.data(options);
    this.id = snapshot.id;
    this.usuarioId = data.usuarioId ?? '';
    this.nome = data.nome ?? '';
    this.especie = data.especie ?? '';
    this.raca = data.raca ?? '';
    this.dataNascimento = converterParaData(data.dataNascimento) ?? new Date();
    this.peso = typeof data.peso === 'number' ? data.peso : Number(data.peso) || 0;
    this.sexo = data.sexo ?? '';
    this.fotoUrl = data.fotoUrl ?? null;
    return this;
  }

  static override fromFirestore(
    snapshot: QueryDocumentSnapshot,
    options?: SnapshotOptions
  ): Pet {
    return new Pet().fromFirestore(snapshot, options);
  }
}

export default Pet;
