<script lang="ts">
  import { liveQuery } from 'dexie';
  import Sheet from '../components/Sheet.svelte';
  import FoodForm from '../components/FoodForm.svelte';
  import { db } from '../lib/db';
  import { fmt } from '../lib/format';
  import type { Food } from '../lib/types';

  let query = $state('');
  let editing = $state<Food | 'neu' | null>(null);

  const foods = liveQuery(() => db.foods.orderBy('name').toArray());
  const filtered = $derived(($foods ?? []).filter((f) => !query.trim() || f.name.toLowerCase().includes(query.trim().toLowerCase())));

  async function save(f: Food) {
    if (f.id !== undefined) await db.foods.put($state.snapshot(f) as Food);
    else await db.foods.add(f);
    editing = null;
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
<input placeholder="Suchen…" bind:value={query} />
<ul class="list card" style="margin-top:12px">
  {#each filtered as f (f.id)}
    <li class="row">
      <button class="plain" aria-label="Favorit" onclick={() => db.foods.update(f.id!, { favorite: !f.favorite })}>{f.favorite ? '★' : '☆'}</button>
      <button class="plain grow" style="text-align:left;color:inherit;font-weight:400" onclick={() => (editing = f)}>
        <div>{f.name}{f.brand ? ` · ${f.brand}` : ''}</div>
        <div class="small muted">{fmt(f.per100.kcal)} kcal · E {fmt(f.per100.protein, 1)} · K {fmt(f.per100.carbs, 1)} · F {fmt(f.per100.fat, 1)} pro 100 {f.unit}{f.source === 'off' ? ' · Open Food Facts' : f.source === 'bls' ? ' · BLS' : ''}</div>
      </button>
    </li>
  {:else}
    <li class="muted small">Noch keine Lebensmittel. Lege eins an oder füge beim Erfassen Treffer aus Open Food Facts hinzu.</li>
  {/each}
</ul>

{#if editing}
  <Sheet title={editing === 'neu' ? 'Neues Lebensmittel' : 'Lebensmittel bearbeiten'} onclose={() => (editing = null)}>
    <FoodForm food={editing === 'neu' ? undefined : editing} onsave={save} />
    {#if editing !== 'neu'}
      {@const f = editing}
      <button class="danger" style="width:100%;margin-top:8px" onclick={() => remove(f)}>Löschen</button>
    {/if}
  </Sheet>
{/if}
