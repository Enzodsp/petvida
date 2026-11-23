import {
  DocumentData,
  FirestoreDataConverter,
  QueryDocumentSnapshot,
  SnapshotOptions,
  WithFieldValue,
} from 'firebase/firestore';
import { BaseModel } from '../models/BaseModel';

export type ModelConstructor<T extends BaseModel> = {
  new (...args: any[]): T;
  fromFirestore?: (
    snapshot: QueryDocumentSnapshot,
    options?: SnapshotOptions
  ) => T;
};

export function firebaseConverter<T extends BaseModel>(
  ModelClass: ModelConstructor<T>
): FirestoreDataConverter<T> {
  return {
    toFirestore(model: WithFieldValue<T>): DocumentData {
      if (
        model instanceof BaseModel &&
        typeof model.toFirestore === 'function'
      ) {
        return model.toFirestore();
      }
      const { id, ...data } = model as Record<string, any>;
      return data;
    },
    fromFirestore(
      snapshot: QueryDocumentSnapshot,
      options?: SnapshotOptions
    ): T {
      if (typeof ModelClass.fromFirestore === 'function') {
        return ModelClass.fromFirestore(snapshot, options);
      }
      const instance = new ModelClass();
      if (typeof instance.fromFirestore === 'function') {
        return instance.fromFirestore(snapshot, options);
      }
      const data = snapshot.data(options);
      return Object.assign(instance, data, { id: snapshot.id });
    },
  };
}

export default firebaseConverter;
