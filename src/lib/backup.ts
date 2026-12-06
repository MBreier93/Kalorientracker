import { db } from './db';

export const BACKUP_VERSION = 1;
const LAST_EXPORT_KEY = 'letzterExport';

export async function exportData(): Promise<Blob> {
  const data = {
    app: 'kalorientracker',
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    profile: await db.profile.toArray(),
    goals: await db.goals.toArray(),
    foods: await db.foods.toArray(),
    recipes: await db.recipes.toArray(),
    entries: await db.entries.toArray(),
    weights: await db.weights.toArray(),
  };
  localStorage.setItem(LAST_EXPORT_KEY, data.exportedAt);
  return new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
}

export function lastExport(): Date | null {
  const v = localStorage.getItem(LAST_EXPORT_KEY);
  return v ? new Date(v) : null;
}

/** Ersetzt alle Daten durch den Inhalt der Sicherung. */
export async function importData(text: string): Promise<void> {
  const data = JSON.parse(text);
  if (data?.app !== 'kalorientracker') throw new Error('Das ist keine Sicherung dieser App.');
  if (typeof data.version !== 'number' || data.version > BACKUP_VERSION) throw new Error('Die Sicherung stammt aus einer neueren App-Version.');
  const tables = [db.profile, db.goals, db.foods, db.recipes, db.entries, db.weights];
  await db.transaction('rw', tables, async () => {
    for (const t of tables) await t.clear();
    await db.profile.bulkAdd(data.profile ?? []);
    await db.goals.bulkAdd(data.goals ?? []);
    await db.foods.bulkAdd(data.foods ?? []);
    await db.recipes.bulkAdd(data.recipes ?? []);
    await db.entries.bulkAdd(data.entries ?? []);
    await db.weights.bulkAdd(data.weights ?? []);
  });
}
