import { addDays } from './calc';
import type { Entry, Goal, Weight } from './types';

export interface DayPoint { date: string; kcal: number; goal: number | null; }

/** kcal pro Tag im Zeitraum [from, to], inkl. Tagen ohne Einträge (0) und dem jeweils gültigen Ziel. */
export function dailyTotals(entries: Entry[], goals: Goal[], from: string, to: string): DayPoint[] {
  const byDay = new Map<string, number>();
  for (const e of entries) byDay.set(e.date, (byDay.get(e.date) ?? 0) + e.values.kcal);
  const sorted = [...goals].sort((a, b) => a.validFrom.localeCompare(b.validFrom));
  const out: DayPoint[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const g = sorted.filter((x) => x.validFrom <= d).at(-1);
    out.push({ date: d, kcal: byDay.get(d) ?? 0, goal: g ? g.kcal : null });
  }
  return out;
}

/** Durchschnitt über Tage mit mindestens einem Eintrag. */
export function averageLogged(points: DayPoint[]): number | null {
  const logged = points.filter((p) => p.kcal > 0);
  return logged.length ? logged.reduce((a, p) => a + p.kcal, 0) / logged.length : null;
}

export function weightChange(weights: Weight[]): number | null {
  if (weights.length < 2) return null;
  const s = [...weights].sort((a, b) => a.date.localeCompare(b.date));
  return s.at(-1)!.kg - s[0].kg;
}
