import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db, goalFor } from './db';
import { exportData, importData } from './backup';
import { toFood } from './off';

beforeEach(async () => {
  await db.delete();
  await db.open();
  const store: Record<string, string> = {};
  vi.stubGlobal('localStorage', { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => (store[k] = v) });
});

describe('Ziele', () => {
  it('liefert das am Datum gültige Ziel', async () => {
    await db.goals.bulkAdd([
      { validFrom: '2026-11-01', kcal: 2200, protein: 1, carbs: 1, fat: 1 },
      { validFrom: '2026-12-01', kcal: 2000, protein: 1, carbs: 1, fat: 1 },
    ]);
    expect((await goalFor('2026-11-15'))?.kcal).toBe(2200);
    expect((await goalFor('2026-12-06'))?.kcal).toBe(2000);
    expect(await goalFor('2026-10-01')).toBeUndefined();
  });
});

describe('Sicherung', () => {
  it('Export und Import ergeben denselben Bestand', async () => {
    await db.foods.add({ name: 'Haferflocken', unit: 'g', per100: { kcal: 372, protein: 13.5, carbs: 58.7, fat: 7 }, servings: [], source: 'eigen', favorite: true });
    await db.weights.add({ date: '2026-12-06', kg: 80.2 });
    const text = await (await exportData()).text();
    await db.foods.clear();
    await importData(text);
    expect(await db.foods.count()).toBe(1);
    expect((await db.weights.toArray())[0].kg).toBe(80.2);
  });
  it('lehnt fremde Dateien ab', async () => {
    await expect(importData('{"foo":1}')).rejects.toThrow('keine Sicherung');
  });
});

describe('Open Food Facts', () => {
  it('wandelt ein Produkt um und rechnet kJ in kcal', () => {
    const f = toFood({ code: '123', product_name: 'Test', nutriments: { energy_100g: 418.4, proteins_100g: '5' } });
    expect(f?.per100.kcal).toBeCloseTo(100);
    expect(f?.per100.protein).toBe(5);
  });
  it('verwirft Produkte ohne Namen oder Energie', () => {
    expect(toFood({ product_name: 'X', nutriments: {} })).toBeNull();
  });
});
