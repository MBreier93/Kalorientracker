import { describe, expect, it } from 'vitest';
import { averageLogged, dailyTotals, weightChange } from './stats';
import type { Entry } from './types';

const e = (date: string, kcal: number): Entry => ({ date, meal: 'snack', name: 'x', amount: 1, unit: 'g', values: { kcal, protein: 0, carbs: 0, fat: 0 }, createdAt: 0 });

describe('Tagessummen', () => {
  it('füllt leere Tage und ordnet Ziele zu', () => {
    const pts = dailyTotals([e('2026-12-01', 500), e('2026-12-01', 300), e('2026-12-03', 1000)],
      [{ validFrom: '2026-12-02', kcal: 2000, protein: 0, carbs: 0, fat: 0 }], '2026-12-01', '2026-12-03');
    expect(pts).toEqual([
      { date: '2026-12-01', kcal: 800, goal: null },
      { date: '2026-12-02', kcal: 0, goal: 2000 },
      { date: '2026-12-03', kcal: 1000, goal: 2000 },
    ]);
    expect(averageLogged(pts)).toBe(900);
  });
  it('Gewichtsveränderung vom ersten zum letzten Eintrag', () => {
    expect(weightChange([{ date: '2026-12-05', kg: 79 }, { date: '2026-12-01', kg: 80.5 }])).toBeCloseTo(-1.5);
    expect(weightChange([{ date: '2026-12-01', kg: 80 }])).toBeNull();
  });
});
