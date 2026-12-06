import type { Activity, Aim, Macros, Profile, Sex } from './types';

export const ZERO: Macros = { kcal: 0, protein: 0, carbs: 0, fat: 0 };

export const ACTIVITY_FACTORS: Record<Activity, number> = {
  sitzend: 1.2,
  leicht: 1.375,
  mittel: 1.55,
  hoch: 1.725,
  sehr_hoch: 1.9,
};

// Annahme: −500 kcal zum Abnehmen, +300 kcal zum Zunehmen.
export const AIM_OFFSET: Record<Aim, number> = { abnehmen: -500, halten: 0, zunehmen: 300 };

// Annahme: Standard-Verteilung der Energie auf Makros (änderbar im Profil).
export const DEFAULT_SPLIT = { protein: 0.25, carbs: 0.45, fat: 0.3 };

const KCAL_PER_G = { protein: 4, carbs: 4, fat: 9 };

/** Grundumsatz nach Mifflin-St Jeor. Für "divers" der Mittelwert beider Formeln (Annahme). */
export function bmr(sex: Sex, weightKg: number, heightCm: number, age: number): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  const offset = sex === 'm' ? 5 : sex === 'w' ? -161 : -78;
  return base + offset;
}

export function ageFromBirthYear(birthYear: number, today = new Date()): number {
  return today.getFullYear() - birthYear;
}

/** Tagesbedarf inkl. Aktivität und Ziel, gerundet auf 10 kcal. */
export function dailyKcal(p: Omit<Profile, 'id'>, today = new Date()): number {
  const tdee = bmr(p.sex, p.weightKg, p.heightCm, ageFromBirthYear(p.birthYear, today)) * ACTIVITY_FACTORS[p.activity];
  return Math.round((tdee + AIM_OFFSET[p.aim]) / 10) * 10;
}

export function macroGoals(kcal: number, split = DEFAULT_SPLIT): Macros {
  return {
    kcal,
    protein: Math.round((kcal * split.protein) / KCAL_PER_G.protein),
    carbs: Math.round((kcal * split.carbs) / KCAL_PER_G.carbs),
    fat: Math.round((kcal * split.fat) / KCAL_PER_G.fat),
  };
}

/** Rechnet Werte pro 100 g/ml auf eine Menge um. */
export function scale(per100: Macros, amount: number): Macros {
  const f = amount / 100;
  return {
    kcal: per100.kcal * f,
    protein: per100.protein * f,
    carbs: per100.carbs * f,
    fat: per100.fat * f,
  };
}

export function sum(list: Macros[]): Macros {
  return list.reduce(
    (a, b) => ({ kcal: a.kcal + b.kcal, protein: a.protein + b.protein, carbs: a.carbs + b.carbs, fat: a.fat + b.fat }),
    { ...ZERO },
  );
}

/** Nährwerte eines Rezepts: gesamt, pro Portion und pro 100 g. */
export function recipeValues(ingredients: { per100: Macros; grams: number }[], portions: number) {
  const total = sum(ingredients.map((i) => scale(i.per100, i.grams)));
  const grams = ingredients.reduce((a, i) => a + i.grams, 0);
  const p = Math.max(portions, 1);
  const div = (m: Macros, d: number): Macros => ({ kcal: m.kcal / d, protein: m.protein / d, carbs: m.carbs / d, fat: m.fat / d });
  return {
    total,
    grams,
    perPortion: div(total, p),
    gramsPerPortion: grams / p,
    per100: grams > 0 ? div(total, grams / 100) : { ...ZERO },
  };
}

/** Lokales Datum als YYYY-MM-DD (nicht UTC, damit der Tag nach Mitternacht stimmt). */
export function localDate(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return localDate(new Date(y, m - 1, d + days));
}

export const round = (n: number) => Math.round(n);
export const round1 = (n: number) => Math.round(n * 10) / 10;
