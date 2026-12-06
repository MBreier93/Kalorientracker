export const fmt = (n: number, digits = 0) => n.toLocaleString('de-DE', { maximumFractionDigits: digits, minimumFractionDigits: 0 });

export function dayLabel(date: string, today: string): string {
  const [y, m, d] = date.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const diff = Math.round((dt.getTime() - new Date(today + 'T00:00').getTime()) / 864e5);
  if (diff === 0) return 'Heute';
  if (diff === -1) return 'Gestern';
  if (diff === 1) return 'Morgen';
  return dt.toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' });
}

/** Wandelt Eingaben mit Komma in Zahlen um ("12,5" → 12.5). */
export const parseNum = (s: string | number) => (typeof s === 'number' ? s : parseFloat(String(s).replace(',', '.')));
