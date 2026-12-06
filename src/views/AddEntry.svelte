<script lang="ts">
  import { liveQuery } from 'dexie';
  import Sheet from '../components/Sheet.svelte';
  import FoodForm from '../components/FoodForm.svelte';
  import { db } from '../lib/db';
  import { recipeValues, scale } from '../lib/calc';
  import { fmt, parseNum } from '../lib/format';
  import { lookupBarcode, OffError, searchOff } from '../lib/off';
  import { commonFoods, rowToFood, searchBls, type BlsRow } from '../lib/bls';
  import { MEALS, type Food, type Meal, type Recipe } from '../lib/types';
  import { untrack } from 'svelte';

  let { date, meal: initialMeal, onclose }: { date: string; meal: Meal; onclose: () => void } = $props();

  const startMeal = untrack(() => initialMeal);
  let meal = $state<Meal>(startMeal);
  let mode = $state<'meine' | 'rezepte' | 'off' | 'neu'>('meine');
  let selectedRecipe = $state<Recipe | null>(null);
  let portions = $state('1');
  const recipes = liveQuery(() => db.recipes.orderBy('name').toArray());
  let query = $state('');
  let selected = $state<Food | null>(null);
  let amount = $state('100');

  let offQuery = $state('');
  let offResults = $state<Food[]>([]);
  let offBusy = $state(false);
  let offError = $state('');

  const foods = liveQuery(() => db.foods.toArray());
  const filtered = $derived.by(() => {
    const q = query.trim().toLowerCase();
    const list = ($foods ?? []).filter((f) => !q || f.name.toLowerCase().includes(q) || f.brand?.toLowerCase().includes(q));
    return list.sort((a, b) => Number(b.favorite) - Number(a.favorite) || (b.lastUsed ?? 0) - (a.lastUsed ?? 0) || a.name.localeCompare(b.name, 'de'));
  });

  const foodMap = $derived(new Map(($foods ?? []).map((f) => [f.id!, f])));
  function perPortion(r: Recipe) {
    const ing = r.ingredients.map((i) => ({ per100: foodMap.get(i.foodId)?.per100 ?? { kcal: 0, protein: 0, carbs: 0, fat: 0 }, grams: i.grams }));
    return recipeValues(ing, r.portions).perPortion;
  }
  const recipePreview = $derived.by(() => {
    if (!selectedRecipe) return null;
    const p = perPortion(selectedRecipe), n = parseNum(portions) || 0;
    return { kcal: p.kcal * n, protein: p.protein * n, carbs: p.carbs * n, fat: p.fat * n };
  });
  // BLS-Treffer zur lokalen Suche (ab 2 Zeichen, offline).
  let blsHits = $state<BlsRow[]>([]);
  let common = $state<BlsRow[]>([]);
  commonFoods().then((r) => (common = r));
  $effect(() => {
    const q = query.trim();
    if (q.length < 2) { blsHits = []; return; }
    let cancelled = false;
    const t = setTimeout(async () => { const r = await searchBls(q, 25); if (!cancelled) blsHits = r; }, 150);
    return () => { cancelled = true; clearTimeout(t); };
  });
  const ownBls = $derived(new Set(($foods ?? []).map((f) => f.blsCode).filter(Boolean)));

  const preview = $derived(selected ? scale(selected.per100, parseNum(amount) || 0) : recipePreview);

  async function saveRecipe() {
    const n = parseNum(portions);
    if (!selectedRecipe || !recipePreview || !Number.isFinite(n) || n <= 0) return;
    await db.entries.add({
      date, meal, recipeId: selectedRecipe.id, name: selectedRecipe.name, amount: n, unit: 'Portion',
      values: $state.snapshot(recipePreview), createdAt: Date.now(),
    });
    onclose();
  }

  async function runOff() {
    const q = offQuery.trim();
    if (!q) return;
    offBusy = true;
    offError = '';
    offResults = [];
    try {
      if (/^\d{8,14}$/.test(q)) {
        const f = await lookupBarcode(q);
        offResults = f ? [f] : [];
        if (!f) offError = 'Kein Produkt mit diesem Barcode gefunden.';
      } else {
        offResults = await searchOff(q);
        if (!offResults.length) offError = 'Keine Treffer mit Nährwerten.';
      }
    } catch (e) {
      offError = e instanceof OffError ? e.message : 'Suche fehlgeschlagen.';
    } finally {
      offBusy = false;
    }
  }

  function choose(f: Food) {
    selected = f;
    amount = String(f.servings[0]?.grams ?? 100);
  }

  async function save() {
    if (!selected) return;
    const a = parseNum(amount);
    if (!Number.isFinite(a) || a <= 0) return;
    let foodId = selected.id;
    if (foodId === undefined) {
      // Treffer aus Open Food Facts lokal speichern (per Barcode nicht doppelt).
      const existing = selected.barcode
        ? await db.foods.where('barcode').equals(selected.barcode).first()
        : selected.blsCode
          ? await db.foods.filter((f) => f.blsCode === selected!.blsCode).first()
          : undefined;
      foodId = existing?.id ?? (await db.foods.add({ ...$state.snapshot(selected) }));
    }
    await db.foods.update(foodId!, { lastUsed: Date.now() });
    await db.entries.add({
      date,
      meal,
      foodId,
      name: selected.name,
      amount: a,
      unit: selected.unit,
      values: scale(selected.per100, a),
      createdAt: Date.now(),
    });
    onclose();
  }
</script>

<Sheet title="Eintrag hinzufügen" {onclose}>
  {#if !selected && !selectedRecipe}
    <div class="segmented" style="margin:12px 0">
      <button class:active={mode === 'meine'} onclick={() => (mode = 'meine')}>Suchen</button>
      <button class:active={mode === 'rezepte'} onclick={() => (mode = 'rezepte')}>Rezepte</button>
      <button class:active={mode === 'off'} onclick={() => (mode = 'off')}>Suche online</button>
      <button class:active={mode === 'neu'} onclick={() => (mode = 'neu')}>Neu</button>
    </div>

    {#if mode === 'meine'}
      <input placeholder="Suchen…" bind:value={query} />
      <ul class="list card" style="margin-top:12px">
        {#each filtered as f (f.id)}
          <li><button class="plain" style="width:100%;text-align:left;color:inherit;font-weight:400" onclick={() => choose(f)}>
            <div>{f.favorite ? '★ ' : ''}{f.name}{f.brand ? ` · ${f.brand}` : ''}</div>
            <div class="small muted">{fmt(f.per100.kcal)} kcal / 100 {f.unit}</div>
          </button></li>
        {:else}
          <li class="muted small">{query.trim() ? 'Keine eigenen Treffer.' : 'Noch keine eigenen Lebensmittel. Unten findest du gängige Lebensmittel, oder tippe einen Namen.'}</li>
        {/each}
      </ul>
      {#if (query.trim() ? blsHits : common).filter((r) => !ownBls.has(r[0])).length}
        <h2>{query.trim() ? 'Aus dem Bundeslebensmittelschlüssel' : 'Gängige Lebensmittel'}</h2>
        <ul class="list card">
          {#each (query.trim() ? blsHits : common).filter((r) => !ownBls.has(r[0])) as r (r[0])}
            <li><button class="plain" style="width:100%;text-align:left;color:inherit;font-weight:400" onclick={() => choose(rowToFood(r))}>
              <div>{r[1]}</div>
              <div class="small muted">{fmt(r[2])} kcal / 100 g · E {fmt(r[3], 1)} · K {fmt(r[4], 1)} · F {fmt(r[5], 1)}</div>
            </button></li>
          {/each}
        </ul>
        <p class="small muted">Quelle: Max Rubner-Institut, BLS 4.0, CC BY 4.0. Nicht gefunden? Versuche „Suche online“ für Markenprodukte.</p>
      {/if}
    {:else if mode === 'rezepte'}
      <ul class="list card">
        {#each $recipes ?? [] as r (r.id)}
          <li><button class="plain" style="width:100%;text-align:left;color:inherit;font-weight:400" onclick={() => { selectedRecipe = r; portions = '1'; }}>
            <div>{r.name}</div>
            <div class="small muted">{fmt(perPortion(r).kcal)} kcal pro Portion</div>
          </button></li>
        {:else}
          <li class="muted small">Noch keine Rezepte. Lege sie im Tab „Rezepte“ an.</li>
        {/each}
      </ul>
    {:else if mode === 'off'}
      <form class="row" onsubmit={(e) => { e.preventDefault(); runOff(); }}>
        <input class="grow" placeholder="Produktname (oder Barcode-Nummer)" bind:value={offQuery} />
        <button type="submit" disabled={offBusy}>{offBusy ? '…' : 'Suchen'}</button>
      </form>
      {#if offError}<p class="error">{offError}</p>{/if}
      <ul class="list card" style="margin-top:12px">
        {#each offResults as f, i (f.barcode ?? i)}
          <li><button class="plain" style="width:100%;text-align:left;color:inherit;font-weight:400" onclick={() => choose(f)}>
            <div>{f.name}{f.brand ? ` · ${f.brand}` : ''}</div>
            <div class="small muted">{fmt(f.per100.kcal)} kcal / 100 g · E {fmt(f.per100.protein, 1)} · K {fmt(f.per100.carbs, 1)} · F {fmt(f.per100.fat, 1)}</div>
          </button></li>
        {/each}
      </ul>
      <p class="small muted">Daten von <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener">Open Food Facts</a>, Lizenz ODbL. Angaben ohne Gewähr, bitte mit der Packung abgleichen.</p>
    {:else}
      <FoodForm onsave={async (f) => { const id = await db.foods.add(f); choose({ ...f, id }); }} />
    {/if}
  {:else if selectedRecipe}
    <div class="card" style="margin-top:12px"><strong>{selectedRecipe.name}</strong>
      <div class="small muted">{fmt(perPortion(selectedRecipe).kcal)} kcal pro Portion</div></div>
    <label for="ae-port">Portionen</label>
    <input id="ae-port" inputmode="decimal" bind:value={portions} />
    <label for="ae-meal2">Mahlzeit</label>
    <select id="ae-meal2" bind:value={meal}>
      {#each MEALS as m}<option value={m.key}>{m.label}</option>{/each}
    </select>
    {#if preview}
      <p class="muted">= <strong style="color:var(--text)">{fmt(preview.kcal)} kcal</strong> · E {fmt(preview.protein, 1)} g · K {fmt(preview.carbs, 1)} g · F {fmt(preview.fat, 1)} g</p>
    {/if}
    <div class="row">
      <button onclick={() => (selectedRecipe = null)}>Zurück</button>
      <button class="primary grow" onclick={saveRecipe}>Hinzufügen</button>
    </div>
  {:else if selected}
    <div class="card" style="margin-top:12px">
      <div><strong>{selected.name}</strong>{selected.brand ? ` · ${selected.brand}` : ''}</div>
      <div class="small muted">{fmt(selected.per100.kcal)} kcal / 100 {selected.unit}</div>
    </div>
    <label for="ae-amount">Menge in {selected.unit}</label>
    <input id="ae-amount" inputmode="decimal" bind:value={amount} />
    {#if selected.servings.length}
      <div class="row" style="margin-top:8px;flex-wrap:wrap">
        {#each selected.servings as s}
          <button onclick={() => (amount = String(s.grams))}>{s.label} ({fmt(s.grams)} {selected.unit})</button>
        {/each}
      </div>
    {/if}
    <label for="ae-meal">Mahlzeit</label>
    <select id="ae-meal" bind:value={meal}>
      {#each MEALS as m}<option value={m.key}>{m.label}</option>{/each}
    </select>
    {#if preview}
      <p class="muted">= <strong style="color:var(--text)">{fmt(preview.kcal)} kcal</strong> · E {fmt(preview.protein, 1)} g · K {fmt(preview.carbs, 1)} g · F {fmt(preview.fat, 1)} g</p>
    {/if}
    <div class="row">
      <button onclick={() => (selected = null)}>Zurück</button>
      <button class="primary grow" onclick={save}>Hinzufügen</button>
    </div>
  {/if}
</Sheet>
