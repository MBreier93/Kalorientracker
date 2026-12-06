<script lang="ts">
  import { liveQuery } from 'dexie';
  import MacroBar from '../components/MacroBar.svelte';
  import AddEntry from './AddEntry.svelte';
  import { db, goalFor } from '../lib/db';
  import { addDays, localDate, sum } from '../lib/calc';
  import { dayLabel, fmt } from '../lib/format';
  import { MEALS, type Meal } from '../lib/types';

  let { ongoprofile }: { ongoprofile: () => void } = $props();

  const today = localDate();
  let date = $state(today);
  let addFor = $state<Meal | null>(null);

  const entries = $derived(liveQuery(() => db.entries.where('date').equals(date).toArray()));
  const goal = $derived(liveQuery(() => goalFor(date)));

  const total = $derived(sum(($entries ?? []).map((e) => e.values)));
  const remaining = $derived($goal ? $goal.kcal - total.kcal : null);
</script>

<div class="row between">
  <button class="plain" aria-label="Vorheriger Tag" onclick={() => (date = addDays(date, -1))}>‹</button>
  <h1 style="margin:8px 0">{dayLabel(date, today)}</h1>
  <button class="plain" aria-label="Nächster Tag" onclick={() => (date = addDays(date, 1))}>›</button>
</div>

<div class="card">
  {#if $goal}
    <div class="row between">
      <div>
        <div class="small muted">{remaining! >= 0 ? 'Noch übrig' : 'Über dem Ziel'}</div>
        <div style="font-size:34px;font-weight:700;color:{remaining! >= 0 ? 'var(--text)' : 'var(--warn)'}">{fmt(Math.abs(remaining!))} kcal</div>
      </div>
      <div class="small muted" style="text-align:right">Ziel {fmt($goal.kcal)}<br />Gegessen {fmt(total.kcal)}</div>
    </div>
    <MacroBar label="Eiweiß" value={total.protein} goal={$goal.protein} color="var(--protein)" />
    <MacroBar label="Kohlenhydrate" value={total.carbs} goal={$goal.carbs} color="var(--carbs)" />
    <MacroBar label="Fett" value={total.fat} goal={$goal.fat} color="var(--fat)" />
  {:else}
    <p>Gegessen: <strong>{fmt(total.kcal)} kcal</strong></p>
    <p class="small muted">Noch kein Tagesziel festgelegt.</p>
    <button onclick={ongoprofile}>Ziel im Profil festlegen</button>
  {/if}
</div>

{#each MEALS as m}
  {@const list = ($entries ?? []).filter((e) => e.meal === m.key)}
  <div class="card">
    <div class="row between">
      <strong>{m.label}</strong>
      <span class="row"><span class="small muted">{fmt(sum(list.map((e) => e.values)).kcal)} kcal</span>
        <button class="plain" aria-label="{m.label} hinzufügen" onclick={() => (addFor = m.key)}>＋</button></span>
    </div>
    {#if list.length}
      <ul class="list">
        {#each list as e (e.id)}
          <li class="row between">
            <div class="grow"><div>{e.name}</div><div class="small muted">{fmt(e.amount, 1)} {e.unit === 'Portion' && e.amount !== 1 ? 'Portionen' : e.unit}</div></div>
            <span class="small">{fmt(e.values.kcal)} kcal</span>
            <button class="danger plain" aria-label="Löschen" onclick={() => db.entries.delete(e.id!)}>✕</button>
          </li>
        {/each}
      </ul>
    {/if}
  </div>
{/each}

{#if addFor}
  <AddEntry {date} meal={addFor} onclose={() => (addFor = null)} />
{/if}
