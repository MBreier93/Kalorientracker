// Schutz der Nutzerdaten bei Updates: Die Datenbank darf nie umbenannt werden,
// bestehende Tabellen dürfen nicht verschwinden, und Daten einer älteren
// Schema-Version müssen nach dem Öffnen mit dem aktuellen Code erhalten bleiben.
import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { describe, expect, it } from 'vitest';
import { KalorienDB } from './db';

// Schema der ersten veröffentlichten Version (3cdebf2). Nicht ändern.
const V1 = {
  profile: 'id',
  goals: '++id, validFrom',
  foods: '++id, name, barcode, favorite, lastUsed',
  recipes: '++id, name',
  entries: '++id, date, [date+meal], foodId, recipeId',
  weights: '++id, &date',
};

describe('Update-Sicherheit der Daten', () => {
  it('Datenbankname bleibt gleich', () => {
    expect(new KalorienDB().name).toBe('kalorientracker');
  });

  it('Daten aus Schema-Version 1 bleiben nach dem Öffnen mit dem aktuellen Code erhalten', async () => {
    const name = 'upgrade-test';
    const old = new Dexie(name);
    old.version(1).stores(V1);
    await old.table('profile').put({ id: 1, birthYear: 1993, sex: 'm', heightCm: 182, weightKg: 84, activity: 'mittel', aim: 'halten' });
    await old.table('foods').add({ name: 'Testbrot', unit: 'g', per100: { kcal: 250, protein: 8, carbs: 48, fat: 2 }, servings: [], source: 'eigen', favorite: false });
    await old.table('entries').add({ date: '2026-12-06', meal: 'fruehstueck', foodId: 1, name: 'Testbrot', amount: 100, unit: 'g', values: { kcal: 250, protein: 8, carbs: 48, fat: 2 }, createdAt: 1 });
    await old.table('weights').add({ date: '2026-12-06', kg: 84 });
    old.close();

    const current = new KalorienDB(name);
    await current.open();
    expect(current.verno).toBeGreaterThanOrEqual(1);
    for (const table of Object.keys(V1)) expect(current.tables.map((t) => t.name)).toContain(table);
    expect(await current.profile.count()).toBe(1);
    expect(await current.foods.count()).toBe(1);
    expect(await current.entries.count()).toBe(1);
    expect((await current.weights.toArray())[0].kg).toBe(84);
    current.close();
    await Dexie.delete(name);
  });
});
