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

/** Alle Suchwörter müssen vorkommen; gängige Lebensmittel zuerst, dann Treffer am Namensanfang, dann kürzere Namen. */
export function searchIndex(index: Indexed[], query: string, limit = 30, common: Set<string> = new Set()): BlsRow[] {
  const words = normalize(query).split(' ').filter(Boolean);
  if (!words.length) return [];
  const hits = index.filter((x) => words.every((w) => x.norm.includes(w)));
  const first = words[0];
  const score = (x: Indexed) => (x.norm.startsWith(first) ? 0 : x.norm.includes(' ' + first) ? 1 : 2);
  const c = (x: Indexed) => (common.has(x.row[0]) ? 0 : 1);
  hits.sort((a, b) => c(a) - c(b) || score(a) - score(b) || a.norm.length - b.norm.length);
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

interface Loaded { index: Indexed[]; common: BlsRow[]; commonSet: Set<string>; }
let loadPromise: Promise<Loaded> | null = null;

/** Lädt BLS und die Liste gängiger Lebensmittel (Auswahl von Hand, src/data/common.json). */
export function loadBls(): Promise<Loaded> {
  loadPromise ??= Promise.all([import('../data/bls.json'), import('../data/common.json')]).then(([b, c]) => {
    const rows = b.default as unknown as BlsRow[];
    const codes = c.default as string[];
    const byCode = new Map(rows.map((r) => [r[0], r]));
    return {
      index: buildIndex(rows),
      common: codes.map((code) => byCode.get(code)).filter((r): r is BlsRow => !!r),
      commonSet: new Set(codes),
    };
  });
  return loadPromise;
}

export async function searchBls(query: string, limit = 30): Promise<BlsRow[]> {
  const l = await loadBls();
  return searchIndex(l.index, query, limit, l.commonSet);
}

export async function commonFoods(): Promise<BlsRow[]> {
  return (await loadBls()).common;
}
