import Dexie, { type EntityTable } from 'dexie';
import type { Entry, Food, Goal, Profile, Recipe, Weight } from './types';

export class KalorienDB extends Dexie {
  profile!: EntityTable<Profile, 'id'>;
  goals!: EntityTable<Goal, 'id'>;
  foods!: EntityTable<Food, 'id'>;
  recipes!: EntityTable<Recipe, 'id'>;
  entries!: EntityTable<Entry, 'id'>;
  weights!: EntityTable<Weight, 'id'>;

  constructor(name = 'kalorientracker') {
    super(name);
    this.version(1).stores({
      profile: 'id',
      goals: '++id, validFrom',
      foods: '++id, name, barcode, favorite, lastUsed',
      recipes: '++id, name',
      entries: '++id, date, [date+meal], foodId, recipeId',
      weights: '++id, &date',
    });
  }
}

export const db = new KalorienDB();

/** Das am Datum gültige Ziel: das letzte mit validFrom <= date. */
export async function goalFor(date: string): Promise<Goal | undefined> {
  return db.goals.where('validFrom').belowOrEqual(date).last();
}

/** Bittet iOS/Safari, die Daten nicht automatisch zu löschen. */
export async function requestPersistence(): Promise<boolean | null> {
  if (!navigator.storage?.persist) return null;
  if (await navigator.storage.persisted()) return true;
  return navigator.storage.persist();
}
