import {
  DocumentData,
  QueryDocumentSnapshot,
  SnapshotOptions,
  Timestamp,
} from 'firebase/firestore';
import { converterParaData } from '../utils/statusVacina';
import { BaseModel } from './BaseModel';

export type TipoCuidado = 'VERMIFUGO' | 'MEDICAMENTO' | 'BANHO' | 'CONSULTA';

export class Cuidado extends BaseModel {
  petId: string;
  usuarioId: string;
  tipo: TipoCuidado;
  titulo: string;
  dataPrevista: Date;
  observacoes?: string | null;
  concluido: boolean;

  constructor(dados?: Partial<Cuidado>) {
    super(dados?.id);
    this.petId = dados?.petId ?? '';
    this.usuarioId = dados?.usuarioId ?? '';
    this.tipo = dados?.tipo ?? 'CONSULTA';
    this.titulo = dados?.titulo ?? '';
    this.dataPrevista = converterParaData(dados?.dataPrevista) ?? new Date();
    this.observacoes = dados?.observacoes ?? null;
    this.concluido = dados?.concluido ?? false;
  }

  override toFirestore(): DocumentData {
    return {
      petId: this.petId,
      usuarioId: this.usuarioId,
      tipo: this.tipo,
      titulo: this.titulo,
      dataPrevista: Timestamp.fromDate(this.dataPrevista),
      observacoes: this.observacoes ?? null,
      concluido: this.concluido,
    };
  }

  override fromFirestore(
    snapshot: QueryDocumentSnapshot,
    options?: SnapshotOptions
  ): this {
    const data = snapshot.data(options);
    this.id = snapshot.id;
    this.petId = data.petId ?? '';
    this.usuarioId = data.usuarioId ?? '';
    this.tipo = (data.tipo as TipoCuidado) ?? 'CONSULTA';
    this.titulo = data.titulo ?? '';
    this.dataPrevista = converterParaData(data.dataPrevista) ?? new Date();
    this.observacoes = data.observacoes ?? null;
    this.concluido = Boolean(data.concluido);
    return this;
  }

  static override fromFirestore(
    snapshot: QueryDocumentSnapshot,
    options?: SnapshotOptions
  ): Cuidado {
    return new Cuidado().fromFirestore(snapshot, options);
  }
}

export default Cuidado;
