// Bundeslebensmittelschlüssel (BLS) 4.0, Max Rubner-Institut, Lizenz CC BY 4.0.
// Die Daten werden erst bei der ersten Suche geladen und danach offline aus dem Cache bedient.
import type { Food } from './types';

export type BlsRow = [code: string, name: string, kcal: number, protein: number, carbs: number, fat: number];

export const BLS_CITATION =
  'Max Rubner-Institut (2025): Bundeslebensmittelschlüssel (BLS), Version 4.0 — Deutsche Nährstoffdatenbank. Karlsruhe. DOI: 10.25826/Data20251217-134202-0, Lizenz CC BY 4.0';

/** Kleinschreibung, Umlaute vereinheitlicht, Satzzeichen entfernt. */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

interface Indexed { row: BlsRow; norm: string; }

export function buildIndex(rows: BlsRow[]): Indexed[] {
  return rows.map((row) => ({ row, norm: normalize(row[1]) }));
}

/** Alle Suchwörter müssen vorkommen; Treffer am Namensanfang zuerst, dann kürzere Namen. */
export function searchIndex(index: Indexed[], query: string, limit = 30): BlsRow[] {
  const words = normalize(query).split(' ').filter(Boolean);
  if (!words.length) return [];
  const hits = index.filter((x) => words.every((w) => x.norm.includes(w)));
  const first = words[0];
  const score = (x: Indexed) => (x.norm.startsWith(first) ? 0 : x.norm.includes(' ' + first) ? 1 : 2);
  hits.sort((a, b) => score(a) - score(b) || a.norm.length - b.norm.length);
  return hits.slice(0, limit).map((x) => x.row);
}

export function rowToFood(r: BlsRow): Food {
  return {
    name: r[1],
    blsCode: r[0],
    unit: 'g',
    per100: { kcal: r[2], protein: r[3], carbs: r[4], fat: r[5] },
    servings: [],
    source: 'bls',
    favorite: false,
  };
}

let indexPromise: Promise<Indexed[]> | null = null;

export function loadBls(): Promise<Indexed[]> {
  indexPromise ??= import('../data/bls.json').then((m) => buildIndex(m.default as unknown as BlsRow[]));
  return indexPromise;
}

export async function searchBls(query: string, limit = 30): Promise<BlsRow[]> {
  return searchIndex(await loadBls(), query, limit);
}
