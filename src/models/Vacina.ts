import {
  DocumentData,
  QueryDocumentSnapshot,
  SnapshotOptions,
  Timestamp,
} from 'firebase/firestore';
import {
  calcularStatusVacina,
  converterParaData,
} from '../utils/statusVacina';
import { BaseModel } from './BaseModel';

export type StatusVacina = 'EM_DIA' | 'PROXIMA' | 'ATRASADA';

export class Vacina extends BaseModel {
  petId: string;
  usuarioId: string;
  nome: string;
  dataAplicacao: Date;
  dataReforco?: Date | null;
  localVeterinario?: string | null;
  observacoes?: string | null;
  comprovanteUrl?: string | null;
  status: StatusVacina;

  constructor(dados?: Partial<Vacina>) {
    super(dados?.id);
    this.petId = dados?.petId ?? '';
    this.usuarioId = dados?.usuarioId ?? '';
    this.nome = dados?.nome ?? '';
    this.dataAplicacao = converterParaData(dados?.dataAplicacao) ?? new Date();
    this.dataReforco = converterParaData(dados?.dataReforco);
    this.localVeterinario = dados?.localVeterinario ?? null;
    this.observacoes = dados?.observacoes ?? null;
    this.comprovanteUrl = dados?.comprovanteUrl ?? null;
    this.status = dados?.status ?? calcularStatusVacina(this.dataReforco);
  }

  override toFirestore(): DocumentData {
    return {
      petId: this.petId,
      usuarioId: this.usuarioId,
      nome: this.nome,
      dataAplicacao: Timestamp.fromDate(this.dataAplicacao),
      dataReforco: this.dataReforco ? Timestamp.fromDate(this.dataReforco) : null,
      localVeterinario: this.localVeterinario ?? null,
      observacoes: this.observacoes ?? null,
      comprovanteUrl: this.comprovanteUrl ?? null,
      status: calcularStatusVacina(this.dataReforco),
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
    this.nome = data.nome ?? '';
    this.dataAplicacao = converterParaData(data.dataAplicacao) ?? new Date();
    this.dataReforco = converterParaData(data.dataReforco);
    this.localVeterinario = data.localVeterinario ?? null;
    this.observacoes = data.observacoes ?? null;
    this.comprovanteUrl = data.comprovanteUrl ?? null;
    this.status = calcularStatusVacina(this.dataReforco);
    return this;
  }

  static override fromFirestore(
    snapshot: QueryDocumentSnapshot,
    options?: SnapshotOptions
  ): Vacina {
    return new Vacina().fromFirestore(snapshot, options);
  }
}

export default Vacina;
