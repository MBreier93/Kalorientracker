// Open Food Facts: kostenlos, Daten unter ODbL. Limits laut Doku: 10 Suchen und
// 15 Produktabrufe pro Minute. Deshalb wird nur auf Knopfdruck gesucht.
import type { Food } from './types';

const BASE = 'https://world.openfoodfacts.org';
const FIELDS = 'code,product_name,product_name_de,brands,nutriments,serving_quantity,quantity';

interface OffProduct {
  code?: string;
  product_name?: string;
  product_name_de?: string;
  brands?: string;
  serving_quantity?: number | string;
  nutriments?: Record<string, number | string | undefined>;
}

const num = (v: unknown) => {
  const n = typeof v === 'string' ? parseFloat(v) : typeof v === 'number' ? v : NaN;
  return Number.isFinite(n) ? n : 0;
};

export function toFood(p: OffProduct): Food | null {
  const n = p.nutriments ?? {};
  let kcal = num(n['energy-kcal_100g']);
  if (!kcal && n['energy_100g']) kcal = num(n['energy_100g']) / 4.184; // kJ → kcal
  const name = (p.product_name_de || p.product_name || '').trim();
  if (!name || !kcal) return null;
  const serving = num(p.serving_quantity);
  return {
    name,
    brand: p.brands?.split(',')[0]?.trim() || undefined,
    barcode: p.code,
    unit: 'g',
    per100: { kcal, protein: num(n['proteins_100g']), carbs: num(n['carbohydrates_100g']), fat: num(n['fat_100g']) },
    servings: serving > 0 ? [{ label: '1 Portion', grams: serving }] : [],
    source: 'off',
    favorite: false,
  };
}

export class OffError extends Error {}

async function get(url: string) {
  let res: Response;
  try {
    res = await fetch(url, { headers: { Accept: 'application/json' } });
  } catch {
    throw new OffError('Keine Verbindung zu Open Food Facts. Bist du online?');
  }
  if (res.status === 429 || res.status === 503) throw new OffError('Open Food Facts ist gerade ausgelastet. Bitte in einer Minute erneut versuchen.');
  if (!res.ok) throw new OffError(`Open Food Facts antwortet mit Fehler ${res.status}.`);
  return res.json();
}

export async function searchOff(query: string): Promise<Food[]> {
  const q = encodeURIComponent(query.trim());
  const data = await get(`${BASE}/cgi/search.pl?search_terms=${q}&search_simple=1&action=process&json=1&page_size=20&fields=${FIELDS}&lc=de`);
  return ((data.products ?? []) as OffProduct[]).map(toFood).filter((f): f is Food => f !== null);
}

export async function lookupBarcode(code: string): Promise<Food | null> {
  const data = await get(`${BASE}/api/v2/product/${encodeURIComponent(code.trim())}.json?fields=${FIELDS}`);
  return data.status === 1 && data.product ? toFood(data.product) : null;
}
