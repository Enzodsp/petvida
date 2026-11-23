import {
  DocumentData,
  QueryDocumentSnapshot,
  SnapshotOptions,
} from 'firebase/firestore';

export abstract class BaseModel {
  id?: string;

  constructor(id?: string) {
    if (id !== undefined) {
      this.id = id;
    }
  }

  toFirestore(): DocumentData {
    const data: DocumentData = {};
    for (const [key, value] of Object.entries(this)) {
      if (key !== 'id' && value !== undefined && typeof value !== 'function') {
        data[key] = value;
      }
    }
    return data;
  }

  fromFirestore(
    snapshot: QueryDocumentSnapshot,
    options?: SnapshotOptions
  ): this {
    const data = snapshot.data(options);
    Object.assign(this, data, { id: snapshot.id });
    return this;
  }

  static fromFirestore(
    snapshot: QueryDocumentSnapshot,
    options?: SnapshotOptions
  ): BaseModel {
    const Constructor = this as unknown as new () => BaseModel;
    return new Constructor().fromFirestore(snapshot, options);
  }
}

export default BaseModel;
