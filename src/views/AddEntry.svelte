<script lang="ts">
  import { liveQuery } from 'dexie';
  import Sheet from '../components/Sheet.svelte';
  import FoodForm from '../components/FoodForm.svelte';
  import { db } from '../lib/db';
  import { scale } from '../lib/calc';
  import { fmt, parseNum } from '../lib/format';
  import { lookupBarcode, OffError, searchOff } from '../lib/off';
  import { MEALS, type Food, type Meal } from '../lib/types';
  import { untrack } from 'svelte';

  let { date, meal: initialMeal, onclose }: { date: string; meal: Meal; onclose: () => void } = $props();

  const startMeal = untrack(() => initialMeal);
  let meal = $state<Meal>(startMeal);
  let mode = $state<'meine' | 'off' | 'neu'>('meine');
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

  const preview = $derived(selected ? scale(selected.per100, parseNum(amount) || 0) : null);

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
      const existing = selected.barcode ? await db.foods.where('barcode').equals(selected.barcode).first() : undefined;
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
  {#if !selected}
    <div class="segmented" style="margin:12px 0">
      <button class:active={mode === 'meine'} onclick={() => (mode = 'meine')}>Meine</button>
      <button class:active={mode === 'off'} onclick={() => (mode = 'off')}>Open Food Facts</button>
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
          <li class="muted small">Noch keine passenden Lebensmittel. Lege eins unter „Neu“ an oder suche in Open Food Facts.</li>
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
  {:else}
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
