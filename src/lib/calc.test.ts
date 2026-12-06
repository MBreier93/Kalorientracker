import { describe, expect, it } from 'vitest';
import { addDays, bmr, dailyKcal, localDate, macroGoals, recipeValues, scale, sum } from './calc';

describe('Grundumsatz (Mifflin-St Jeor)', () => {
  it('Mann, 80 kg, 180 cm, 35 Jahre', () => {
    // 10*80 + 6.25*180 - 5*35 + 5 = 800 + 1125 - 175 + 5 = 1755
    expect(bmr('m', 80, 180, 35)).toBe(1755);
  });
  it('Frau, 65 kg, 165 cm, 30 Jahre', () => {
    // 650 + 1031.25 - 150 - 161 = 1370.25
    expect(bmr('w', 65, 165, 30)).toBeCloseTo(1370.25);
  });
});

describe('Tagesbedarf', () => {
  it('berücksichtigt Aktivität und Ziel', () => {
    const today = new Date(2026, 11, 6);
    const p = { birthYear: 1991, sex: 'm' as const, heightCm: 180, weightKg: 80, activity: 'mittel' as const, aim: 'abnehmen' as const };
    // 1755 * 1.55 = 2720.25 − 500 = 2220.25 → 2220
    expect(dailyKcal(p, today)).toBe(2220);
  });
});

describe('Makroziele', () => {
  it('verteilt 2000 kcal auf 25/45/30 %', () => {
    expect(macroGoals(2000)).toEqual({ kcal: 2000, protein: 125, carbs: 225, fat: 67 });
  });
});

describe('Umrechnung und Summen', () => {
  it('skaliert pro 100 g auf 250 g', () => {
    expect(scale({ kcal: 100, protein: 10, carbs: 20, fat: 2 }, 250)).toEqual({ kcal: 250, protein: 25, carbs: 50, fat: 5 });
  });
  it('summiert Einträge', () => {
    expect(sum([{ kcal: 100, protein: 1, carbs: 2, fat: 3 }, { kcal: 50, protein: 1, carbs: 1, fat: 1 }])).toEqual({ kcal: 150, protein: 2, carbs: 3, fat: 4 });
  });
});

describe('Rezepte', () => {
  it('berechnet Portion und 100 g', () => {
    const r = recipeValues(
      [
        { per100: { kcal: 350, protein: 12, carbs: 70, fat: 2 }, grams: 200 }, // Nudeln
        { per100: { kcal: 30, protein: 1, carbs: 5, fat: 0.5 }, grams: 400 }, // Soße
      ],
      2,
    );
    expect(r.total.kcal).toBe(820);
    expect(r.perPortion.kcal).toBe(410);
    expect(r.gramsPerPortion).toBe(300);
    expect(r.per100.kcal).toBeCloseTo(136.67, 1);
  });
});

describe('Datum', () => {
  it('nutzt lokales Datum und Monatswechsel', () => {
    expect(localDate(new Date(2026, 11, 6, 23, 30))).toBe('2026-12-06');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
});
