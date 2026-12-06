<script lang="ts">
  import { liveQuery } from 'dexie';
  import Sheet from '../components/Sheet.svelte';
  import { db } from '../lib/db';
  import { recipeValues } from '../lib/calc';
  import { fmt, parseNum } from '../lib/format';
  import type { Food, Recipe } from '../lib/types';
  import { rowToFood, searchBls, type BlsRow } from '../lib/bls';

  const recipes = liveQuery(() => db.recipes.orderBy('name').toArray());
  const foods = liveQuery(() => db.foods.orderBy('name').toArray());
  const foodMap = $derived(new Map(($foods ?? []).map((f) => [f.id!, f])));

  let editing = $state<Recipe | null>(null);
  let pickQuery = $state('');
  let error = $state('');

  function valuesOf(r: Recipe) {
    const ing = r.ingredients.map((i) => ({ per100: foodMap.get(i.foodId)?.per100 ?? { kcal: 0, protein: 0, carbs: 0, fat: 0 }, grams: i.grams }));
    return recipeValues(ing, r.portions);
  }

  const picks = $derived(
    pickQuery.trim() ? ($foods ?? []).filter((f) => f.name.toLowerCase().includes(pickQuery.trim().toLowerCase())).slice(0, 8) : [],
  );

  let blsHits = $state<BlsRow[]>([]);
  $effect(() => {
    const q = pickQuery.trim();
    if (q.length < 2) { blsHits = []; return; }
    let cancelled = false;
    const t = setTimeout(async () => { const r = await searchBls(q, 8); if (!cancelled) blsHits = r; }, 150);
    return () => { cancelled = true; clearTimeout(t); };
  });
  const ownBls = $derived(new Set(($foods ?? []).map((f) => f.blsCode).filter(Boolean)));

  async function addBls(r: BlsRow) {
    const existing = await db.foods.filter((f) => f.blsCode === r[0]).first();
    const id = existing?.id ?? (await db.foods.add(rowToFood(r)));
    editing!.ingredients.push({ foodId: id!, grams: 100 });
    pickQuery = '';
  }

  function add(f: Food) {
    editing!.ingredients.push({ foodId: f.id!, grams: f.servings[0]?.grams ?? 100 });
    pickQuery = '';
  }

  async function save() {
    const r = $state.snapshot(editing!) as Recipe;
    error = '';
    if (!r.name.trim()) return (error = 'Bitte einen Namen eingeben.');
    if (!r.ingredients.length) return (error = 'Bitte mindestens eine Zutat hinzufügen.');
    r.portions = parseNum(r.portions) || 1;
    r.ingredients = r.ingredients.map((i) => ({ ...i, grams: parseNum(i.grams) || 0 }));
    if (r.id !== undefined) await db.recipes.put(r);
    else await db.recipes.add(r);
    editing = null;
  }

  async function remove(r: Recipe) {
    if (confirm(`Rezept „${r.name}“ löschen? Bisherige Einträge bleiben erhalten.`)) {
      await db.recipes.delete(r.id!);
      editing = null;
    }
  }
</script>

<div class="row between">
  <h1>Rezepte</h1>
  <button onclick={() => (editing = { name: '', portions: 2, ingredients: [] })}>＋ Neu</button>
</div>

<ul class="list card">
  {#each $recipes ?? [] as r (r.id)}
    {@const v = valuesOf(r)}
    <li><button class="plain" style="width:100%;text-align:left;color:inherit;font-weight:400" onclick={() => (editing = structuredClone($state.snapshot(r)) as Recipe)}>
      <div>{r.name}</div>
      <div class="small muted">{fmt(v.perPortion.kcal)} kcal pro Portion · {r.portions} Portionen · {r.ingredients.length} Zutaten</div>
    </button></li>
  {:else}
    <li class="muted small">Noch keine Rezepte. Ein Rezept fasst mehrere Lebensmittel zu einem Gericht zusammen, das du dann portionsweise erfasst.</li>
  {/each}
</ul>

{#if editing}
  {@const v = valuesOf(editing)}
  <Sheet title={editing.id ? 'Rezept bearbeiten' : 'Neues Rezept'} onclose={() => (editing = null)}>
    <label for="r-name">Name</label>
    <input id="r-name" bind:value={editing.name} placeholder="z. B. Spaghetti Bolognese" />
    <label for="r-port">Anzahl Portionen</label>
    <input id="r-port" inputmode="decimal" bind:value={editing.portions} />

    <h2>Zutaten</h2>
    <ul class="list card">
      {#each editing.ingredients as ing, i}
        <li class="row">
          <span class="grow">{foodMap.get(ing.foodId)?.name ?? 'gelöschtes Lebensmittel'}</span>
          <input style="width:80px" inputmode="decimal" aria-label="Menge" bind:value={ing.grams} />
          <span class="small muted">{foodMap.get(ing.foodId)?.unit ?? 'g'}</span>
          <button class="danger plain" aria-label="Entfernen" onclick={() => editing!.ingredients.splice(i, 1)}>✕</button>
        </li>
      {:else}
        <li class="muted small">Noch keine Zutaten.</li>
      {/each}
    </ul>
    <input placeholder="Zutat aus deinen Lebensmitteln suchen…" bind:value={pickQuery} />
    {#if picks.length || blsHits.length}
      <ul class="list card" style="margin-top:8px">
        {#each picks as f (f.id)}
          <li><button class="plain" style="width:100%;text-align:left;color:inherit;font-weight:400" onclick={() => add(f)}>＋ {f.name}{f.brand ? ` · ${f.brand}` : ''}</button></li>
        {/each}
        {#each blsHits.filter((r) => !ownBls.has(r[0])) as r (r[0])}
          <li><button class="plain" style="width:100%;text-align:left;color:inherit;font-weight:400" onclick={() => addBls(r)}>＋ {r[1]} <span class="small muted">· BLS</span></button></li>
        {/each}
      </ul>
    {:else if pickQuery.trim()}
      <p class="small muted">Nicht gefunden, weder bei dir noch im BLS. Lege das Lebensmittel unter „Lebensmittel“ an.</p>
    {/if}

    <div class="card" style="margin-top:12px">
      <div><strong>{fmt(v.perPortion.kcal)} kcal</strong> pro Portion (ca. {fmt(v.gramsPerPortion)} g)</div>
      <div class="small muted">E {fmt(v.perPortion.protein, 1)} g · K {fmt(v.perPortion.carbs, 1)} g · F {fmt(v.perPortion.fat, 1)} g · gesamt {fmt(v.total.kcal)} kcal</div>
    </div>
    {#if error}<p class="error">{error}</p>{/if}
    <button class="primary" style="width:100%" onclick={save}>Speichern</button>
    {#if editing.id !== undefined}
      {@const r = editing}
      <button class="danger" style="width:100%;margin-top:8px" onclick={() => remove(r)}>Löschen</button>
    {/if}
  </Sheet>
{/if}
