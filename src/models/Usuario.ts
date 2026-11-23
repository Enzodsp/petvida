import {
  DocumentData,
  QueryDocumentSnapshot,
  SnapshotOptions,
  Timestamp,
} from 'firebase/firestore';
import { converterParaData } from '../utils/statusVacina';
import { BaseModel } from './BaseModel';

export class Usuario extends BaseModel {
  nome: string;
  email: string;
  emailVerificado: boolean;
  criadoEm: Date;
  fotoUrl?: string | null;

  constructor(dados?: Partial<Usuario>) {
    super(dados?.id);
    this.nome = dados?.nome ?? '';
    this.email = dados?.email ?? '';
    this.emailVerificado = dados?.emailVerificado ?? false;
    this.criadoEm = converterParaData(dados?.criadoEm) ?? new Date();
    this.fotoUrl = dados?.fotoUrl ?? null;
  }

  override toFirestore(): DocumentData {
    return {
      nome: this.nome,
      email: this.email,
      emailVerificado: this.emailVerificado,
      criadoEm: Timestamp.fromDate(this.criadoEm),
      fotoUrl: this.fotoUrl ?? null,
    };
  }

  override fromFirestore(
    snapshot: QueryDocumentSnapshot,
    options?: SnapshotOptions
  ): this {
    const data = snapshot.data(options);
    this.id = snapshot.id;
    this.nome = data.nome ?? '';
    this.email = data.email ?? '';
    this.emailVerificado = Boolean(data.emailVerificado);
    this.criadoEm = converterParaData(data.criadoEm) ?? new Date();
    this.fotoUrl = data.fotoUrl ?? null;
    return this;
  }

  static override fromFirestore(
    snapshot: QueryDocumentSnapshot,
    options?: SnapshotOptions
  ): Usuario {
    return new Usuario().fromFirestore(snapshot, options);
  }
}

export default Usuario;
