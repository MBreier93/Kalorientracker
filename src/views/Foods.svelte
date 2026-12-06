<script lang="ts">
  import { liveQuery } from 'dexie';
  import Sheet from '../components/Sheet.svelte';
  import FoodForm from '../components/FoodForm.svelte';
  import { db } from '../lib/db';
  import { fmt } from '../lib/format';
  import type { Food } from '../lib/types';
  import { commonFoods, rowToFood, searchBls, type BlsRow } from '../lib/bls';

  let query = $state('');
  let editing = $state<Food | 'neu' | null>(null);

  const foods = liveQuery(() => db.foods.orderBy('name').toArray());
  const filtered = $derived(($foods ?? []).filter((f) => !query.trim() || f.name.toLowerCase().includes(query.trim().toLowerCase())));
  const ownBls = $derived(new Set(($foods ?? []).map((f) => f.blsCode).filter(Boolean)));

  // Ohne Suchbegriff: gängige Lebensmittel; mit Suchbegriff: Treffer im ganzen BLS (gängige zuerst).
  let common = $state<BlsRow[]>([]);
  commonFoods().then((r) => (common = r));
  let blsHits = $state<BlsRow[]>([]);
  $effect(() => {
    const q = query.trim();
    if (q.length < 2) { blsHits = []; return; }
    let cancelled = false;
    const t = setTimeout(async () => { const r = await searchBls(q, 40); if (!cancelled) blsHits = r; }, 150);
    return () => { cancelled = true; clearTimeout(t); };
  });
  const blsList = $derived((query.trim().length >= 2 ? blsHits : query.trim() ? [] : common).filter((r) => !ownBls.has(r[0])));

  async function save(f: Food) {
    if (f.id !== undefined) await db.foods.put($state.snapshot(f) as Food);
    else await db.foods.add(f);
    editing = null;
  }

  async function adopt(r: BlsRow) {
    const id = await db.foods.add(rowToFood(r));
    editing = (await db.foods.get(id)) ?? null;
  }

  async function remove(f: Food) {
    const used = await db.entries.where('foodId').equals(f.id!).count();
    const msg = used ? `„${f.name}“ löschen? Die ${used} bisherigen Einträge bleiben erhalten.` : `„${f.name}“ löschen?`;
    if (confirm(msg)) {
      await db.foods.delete(f.id!);
      editing = null;
    }
  }
</script>

<div class="row between">
  <h1>Lebensmittel</h1>
  <button onclick={() => (editing = 'neu')}>＋ Neu</button>
</div>
<input type="search" placeholder="Lebensmittel suchen…" bind:value={query} />

{#if filtered.length || !blsList.length}
  <h2>Meine Lebensmittel</h2>
  <ul class="list card">
    {#each filtered as f (f.id)}
      <li class="row">
        <button class="plain" aria-label="Favorit" onclick={() => db.foods.update(f.id!, { favorite: !f.favorite })}>{f.favorite ? '★' : '☆'}</button>
        <button class="plain grow" style="text-align:left;color:inherit;font-weight:400" onclick={() => (editing = f)}>
          <div>{f.name}{f.brand ? ` · ${f.brand}` : ''}</div>
          <div class="small muted">{fmt(f.per100.kcal)} kcal · E {fmt(f.per100.protein, 1)} · K {fmt(f.per100.carbs, 1)} · F {fmt(f.per100.fat, 1)} pro 100 {f.unit}{f.source === 'off' ? ' · Open Food Facts' : f.source === 'bls' ? ' · BLS' : ''}</div>
        </button>
      </li>
    {:else}
      <li class="muted small">{query.trim() ? 'Keine Treffer.' : 'Noch keine eigenen Lebensmittel.'}</li>
    {/each}
  </ul>
{/if}

{#if blsList.length}
  <h2>{query.trim() ? 'Treffer im Bundeslebensmittelschlüssel' : 'Gängige Lebensmittel'}</h2>
  <ul class="list card">
    {#each blsList as r (r[0])}
      <li class="row">
        <button class="plain grow" style="text-align:left;color:inherit;font-weight:400" onclick={() => adopt(r)}>
          <div>{r[1]}</div>
          <div class="small muted">{fmt(r[2])} kcal · E {fmt(r[3], 1)} · K {fmt(r[4], 1)} · F {fmt(r[5], 1)} pro 100 g</div>
        </button>
        <button class="plain" aria-label="Zu meinen Lebensmitteln" onclick={() => db.foods.add(rowToFood(r))}>＋</button>
      </li>
    {/each}
  </ul>
  <p class="small muted">Quelle: Max Rubner-Institut, Bundeslebensmittelschlüssel 4.0, CC BY 4.0. Mit ＋ übernimmst du ein Lebensmittel in „Meine Lebensmittel“, Antippen öffnet es zum Bearbeiten (z. B. Portionsgröße).</p>
{/if}

{#if editing}
  <Sheet title={editing === 'neu' ? 'Neues Lebensmittel' : 'Lebensmittel bearbeiten'} onclose={() => (editing = null)}>
    <FoodForm food={editing === 'neu' ? undefined : editing} onsave={save} />
    {#if editing !== 'neu'}
      {@const f = editing}
      <button class="danger" style="width:100%;margin-top:8px" onclick={() => remove(f)}>Löschen</button>
    {/if}
  </Sheet>
{/if}
