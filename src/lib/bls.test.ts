import { describe, expect, it } from 'vitest';
import { buildIndex, normalize, rowToFood, searchIndex, type BlsRow } from './bls';

const rows: BlsRow[] = [
  ['A', 'Apfel, roh', 52, 0.3, 11.4, 0.2],
  ['B', 'Apfelsaft', 46, 0.1, 10.7, 0.1],
  ['C', 'Bratapfel mit Füllung', 120, 1, 22, 3],
  ['D', 'Käse, Gouda 45 % Fett i. Tr.', 356, 25, 0, 28],
  ['E', 'Haferflocken', 372, 13.5, 58.7, 7],
];
const idx = buildIndex(rows);

describe('BLS-Suche', () => {
  it('normalisiert Umlaute', () => {
    expect(normalize('Käse, Gouda')).toBe('kaese gouda');
  });
  it('findet mit und ohne Umlaut', () => {
    expect(searchIndex(idx, 'kase').length).toBe(0); // "kase" ≠ "kaese"
    expect(searchIndex(idx, 'Käse')[0][0]).toBe('D');
    expect(searchIndex(idx, 'kaese gouda')[0][0]).toBe('D');
  });
  it('sortiert Treffer am Wortanfang nach vorn', () => {
    expect(searchIndex(idx, 'apfel').map((r) => r[0])).toEqual(['A', 'B', 'C']);
  });
  it('wandelt in ein Lebensmittel um', () => {
    const f = rowToFood(rows[4]);
    expect(f.source).toBe('bls');
    expect(f.per100.kcal).toBe(372);
  });
});
