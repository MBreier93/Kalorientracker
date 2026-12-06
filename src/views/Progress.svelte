<script lang="ts">
  import { liveQuery } from 'dexie';
  import { db } from '../lib/db';
  import { addDays, localDate } from '../lib/calc';
  import { fmt, parseNum } from '../lib/format';
  import { averageLogged, dailyTotals, weightChange } from '../lib/stats';

  const today = localDate();
  let range = $state<7 | 30 | 90>(30);
  const from = $derived(addDays(today, -(range - 1)));

  const entries = $derived(liveQuery(() => db.entries.where('date').between(from, today, true, true).toArray()));
  const goals = liveQuery(() => db.goals.toArray());
  const weights = $derived(liveQuery(() => db.weights.where('date').between(from, today, true, true).sortBy('date')));
  const allWeights = liveQuery(() => db.weights.orderBy('date').reverse().limit(10).toArray());

  const points = $derived(dailyTotals($entries ?? [], $goals ?? [], from, today));
  const avg = $derived(averageLogged(points));
  const change = $derived(weightChange($weights ?? []));

  let wDate = $state(today);
  let wKg = $state('');
  let wError = $state('');

  async function addWeight() {
    const kg = parseNum(wKg);
    wError = '';
    if (!Number.isFinite(kg) || kg < 20 || kg > 400) return (wError = 'Bitte ein Gewicht in kg eingeben.');
    const existing = await db.weights.where('date').equals(wDate).first();
    if (existing) await db.weights.update(existing.id!, { kg });
    else await db.weights.add({ date: wDate, kg });
    // Profilgewicht aktuell halten, damit der Zielvorschlag stimmt.
    const latest = await db.weights.orderBy('date').last();
    if (latest) await db.profile.update(1, { weightKg: latest.kg });
    wKg = '';
  }

  // Diagramm-Geometrie
  const W = 340, H = 160, PL = 36, PR = 8, PT = 10, PB = 22;
  const x = (i: number, n: number) => PL + (n <= 1 ? 0 : (i / (n - 1)) * (W - PL - PR));
  const short = (d: string) => `${Number(d.slice(8))}.${Number(d.slice(5, 7))}.`;

  const kcalMax = $derived(Math.max(500, ...points.map((p) => Math.max(p.kcal, p.goal ?? 0))) * 1.1);
  const yK = (v: number) => PT + (1 - v / kcalMax) * (H - PT - PB);
  const barW = $derived(Math.max(2, ((W - PL - PR) / points.length) * 0.7));

  const wList = $derived($weights ?? []);
  const wMin = $derived(wList.length ? Math.min(...wList.map((w) => w.kg)) - 1 : 0);
  const wMax = $derived(wList.length ? Math.max(...wList.map((w) => w.kg)) + 1 : 1);
  const yW = (v: number) => PT + (1 - (v - wMin) / (wMax - wMin)) * (H - PT - PB);
  const dayIndex = (d: string) => Math.round((new Date(d + 'T00:00').getTime() - new Date(from + 'T00:00').getTime()) / 864e5);
</script>

<h1>Verlauf</h1>
<div class="segmented" style="margin-bottom:12px">
  <button class:active={range === 7} onclick={() => (range = 7)}>7 Tage</button>
  <button class:active={range === 30} onclick={() => (range = 30)}>30 Tage</button>
  <button class:active={range === 90} onclick={() => (range = 90)}>90 Tage</button>
</div>

<div class="card">
  <div class="row between"><strong>Kalorien pro Tag</strong>
    <span class="small muted">Ø {avg === null ? '–' : fmt(avg)} kcal an erfassten Tagen</span></div>
  <svg viewBox="0 0 {W} {H}" width="100%" role="img" aria-label="Kalorien pro Tag mit Ziel">
    <line x1={PL} x2={W - PR} y1={yK(0)} y2={yK(0)} stroke="var(--line)" />
    <text x={PL - 4} y={yK(kcalMax / 1.1) + 4} font-size="10" text-anchor="end" fill="var(--muted)">{fmt(kcalMax / 1.1)}</text>
    {#each points as p, i}
      {#if p.kcal > 0}
        <rect x={x(i, points.length) - barW / 2} y={yK(p.kcal)} width={barW} height={yK(0) - yK(p.kcal)} rx="1.5"
          fill={p.goal !== null && p.kcal > p.goal ? 'var(--warn)' : 'var(--accent)'} opacity="0.85" />
      {/if}
    {/each}
    {#each points as p, i}
      {#if p.goal !== null}
        {@const half = (W - PL - PR) / Math.max(points.length - 1, 1) / 2}
        <line x1={x(i, points.length) - half} x2={x(i, points.length) + half} y1={yK(p.goal)} y2={yK(p.goal)}
          stroke="var(--text)" stroke-width="1.25" stroke-dasharray="4 3" />
      {/if}
    {/each}
    <text x={PL} y={H - 6} font-size="10" fill="var(--muted)">{short(from)}</text>
    <text x={W - PR} y={H - 6} font-size="10" text-anchor="end" fill="var(--muted)">{short(today)}</text>
  </svg>
  <p class="small muted" style="margin:4px 0 0">Gestrichelt: Tagesziel. Orange: über dem Ziel.</p>
</div>

<div class="card">
  <div class="row between"><strong>Gewicht</strong>
    <span class="small muted">{change === null ? 'mind. 2 Einträge nötig' : `${change > 0 ? '+' : ''}${fmt(change, 1)} kg im Zeitraum`}</span></div>
  {#if wList.length}
    <svg viewBox="0 0 {W} {H}" width="100%" role="img" aria-label="Gewichtsverlauf">
      <text x={PL - 4} y={yW(wMax) + 10} font-size="10" text-anchor="end" fill="var(--muted)">{fmt(wMax, 1)}</text>
      <text x={PL - 4} y={yW(wMin)} font-size="10" text-anchor="end" fill="var(--muted)">{fmt(wMin, 1)}</text>
      <path fill="none" stroke="var(--protein)" stroke-width="2"
        d={wList.map((w, i) => `${i ? 'L' : 'M'}${x(dayIndex(w.date), range)} ${yW(w.kg)}`).join(' ')} />
      {#each wList as w}
        <circle cx={x(dayIndex(w.date), range)} cy={yW(w.kg)} r="3" fill="var(--protein)" />
      {/each}
      <text x={PL} y={H - 6} font-size="10" fill="var(--muted)">{short(from)}</text>
      <text x={W - PR} y={H - 6} font-size="10" text-anchor="end" fill="var(--muted)">{short(today)}</text>
    </svg>
  {:else}
    <p class="small muted">Noch keine Gewichtseinträge in diesem Zeitraum.</p>
  {/if}
</div>

<h2>Gewicht eintragen</h2>
<div class="card">
  <div class="grid2">
    <div><label for="w-d">Datum</label><input id="w-d" type="date" bind:value={wDate} max={today} /></div>
    <div><label for="w-kg">Gewicht kg</label><input id="w-kg" inputmode="decimal" bind:value={wKg} /></div>
  </div>
  {#if wError}<p class="error">{wError}</p>{/if}
  <button class="primary" style="width:100%;margin-top:12px" onclick={addWeight}>Speichern</button>
  {#if ($allWeights ?? []).length}
    <ul class="list" style="margin-top:12px">
      {#each $allWeights ?? [] as w (w.id)}
        <li class="row between"><span>{new Date(w.date + 'T00:00').toLocaleDateString('de-DE')}</span>
          <span class="row">{fmt(w.kg, 1)} kg <button class="danger plain" aria-label="Löschen" onclick={() => db.weights.delete(w.id!)}>✕</button></span></li>
      {/each}
    </ul>
  {/if}
</div>
