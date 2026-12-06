<script lang="ts">
  import type { Food } from '../lib/types';
  import { untrack } from 'svelte';
  import { parseNum } from '../lib/format';

  let { food, onsave }: { food?: Food; onsave: (f: Food) => void } = $props();

  // Formularwerte einmalig aus dem übergebenen Lebensmittel übernehmen.
  const init = untrack(() => food);
  let name = $state(init?.name ?? '');
  let brand = $state(init?.brand ?? '');
  let unit = $state<'g' | 'ml'>(init?.unit ?? 'g');
  let kcal = $state(String(init?.per100.kcal ?? ''));
  let protein = $state(String(init?.per100.protein ?? ''));
  let carbs = $state(String(init?.per100.carbs ?? ''));
  let fat = $state(String(init?.per100.fat ?? ''));
  let servingLabel = $state(init?.servings[0]?.label ?? '');
  let servingGrams = $state(String(init?.servings[0]?.grams ?? ''));
  let error = $state('');

  function save() {
    const v = { kcal: parseNum(kcal), protein: parseNum(protein || 0), carbs: parseNum(carbs || 0), fat: parseNum(fat || 0) };
    if (!name.trim()) return (error = 'Bitte einen Namen eingeben.');
    if (!Number.isFinite(v.kcal) || v.kcal < 0) return (error = 'Bitte Kalorien pro 100 ' + unit + ' eingeben.');
    if ([v.protein, v.carbs, v.fat].some((x) => !Number.isFinite(x) || x < 0)) return (error = 'Makros müssen Zahlen ab 0 sein.');
    const sg = parseNum(servingGrams);
    onsave({
      ...(init ?? { source: 'eigen', favorite: false }),
      name: name.trim(),
      brand: brand.trim() || undefined,
      unit,
      per100: v,
      servings: servingLabel.trim() && sg > 0 ? [{ label: servingLabel.trim(), grams: sg }] : [],
    } as Food);
  }
</script>

<label for="ff-name">Name</label>
<input id="ff-name" bind:value={name} placeholder="z. B. Haferflocken" />
<label for="ff-brand">Marke (optional)</label>
<input id="ff-brand" bind:value={brand} />
<label for="ff-unit">Angaben pro</label>
<select id="ff-unit" bind:value={unit}><option value="g">100 g</option><option value="ml">100 ml</option></select>
<div class="grid2">
  <div><label for="ff-kcal">kcal</label><input id="ff-kcal" inputmode="decimal" bind:value={kcal} /></div>
  <div><label for="ff-p">Eiweiß g</label><input id="ff-p" inputmode="decimal" bind:value={protein} /></div>
  <div><label for="ff-c">Kohlenhydrate g</label><input id="ff-c" inputmode="decimal" bind:value={carbs} /></div>
  <div><label for="ff-f">Fett g</label><input id="ff-f" inputmode="decimal" bind:value={fat} /></div>
</div>
<div class="grid2">
  <div><label for="ff-sl">Portion (optional)</label><input id="ff-sl" bind:value={servingLabel} placeholder="1 Scheibe" /></div>
  <div><label for="ff-sg">Portion in {unit}</label><input id="ff-sg" inputmode="decimal" bind:value={servingGrams} /></div>
</div>
{#if error}<p class="error">{error}</p>{/if}
<button class="primary" style="width:100%;margin-top:16px" onclick={save}>Speichern</button>
