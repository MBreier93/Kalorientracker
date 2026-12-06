<script lang="ts">
  import { onMount } from 'svelte';
  import { db, goalFor } from '../lib/db';
  import { dailyKcal, localDate, macroGoals } from '../lib/calc';
  import { fmt, parseNum } from '../lib/format';
  import { exportData, importData, lastExport } from '../lib/backup';
  import type { Activity, Aim, Sex } from '../lib/types';
  import { APP_VERSION, checkForUpdate } from '../lib/pwa';
  let updateMsg = $state('');
  async function doUpdate() { updateMsg = 'Suche nach Updates…'; await checkForUpdate(); setTimeout(() => (updateMsg = 'Du hast die neueste Version, sonst lädt die App gleich neu.'), 2500); }

  let birthYear = $state('');
  let sex = $state<Sex>('m');
  let heightCm = $state('');
  let weightKg = $state('');
  let activity = $state<Activity>('leicht');
  let aim = $state<Aim>('halten');

  let kcal = $state('');
  let protein = $state('');
  let carbs = $state('');
  let fat = $state('');

  let message = $state('');
  let error = $state('');
  let persisted = $state<boolean | null>(null);
  let exportedAt = $state<Date | null>(lastExport());

  onMount(async () => {
    const p = await db.profile.get(1);
    if (p) {
      birthYear = String(p.birthYear); sex = p.sex; heightCm = String(p.heightCm); weightKg = String(p.weightKg); activity = p.activity; aim = p.aim;
    }
    const g = await goalFor(localDate());
    if (g) { kcal = String(g.kcal); protein = String(g.protein); carbs = String(g.carbs); fat = String(g.fat); }
    persisted = navigator.storage?.persisted ? await navigator.storage.persisted() : null;
  });

  const profileValid = $derived(parseNum(birthYear) > 1900 && parseNum(heightCm) > 0 && parseNum(weightKg) > 0);
  const suggestion = $derived(
    profileValid ? dailyKcal({ birthYear: parseNum(birthYear), sex, heightCm: parseNum(heightCm), weightKg: parseNum(weightKg), activity, aim }) : null,
  );

  function applySuggestion() {
    if (!suggestion) return;
    const m = macroGoals(suggestion);
    kcal = String(m.kcal); protein = String(m.protein); carbs = String(m.carbs); fat = String(m.fat);
  }

  async function save() {
    error = ''; message = '';
    if (!profileValid) return (error = 'Bitte Geburtsjahr, Größe und Gewicht angeben.');
    const g = { kcal: parseNum(kcal), protein: parseNum(protein), carbs: parseNum(carbs), fat: parseNum(fat) };
    if (Object.values(g).some((v) => !Number.isFinite(v) || v < 0)) return (error = 'Bitte alle Zielwerte als Zahlen angeben.');
    await db.profile.put({ id: 1, birthYear: parseNum(birthYear), sex, heightCm: parseNum(heightCm), weightKg: parseNum(weightKg), activity, aim });
    const today = localDate();
    const existing = await db.goals.where('validFrom').equals(today).first();
    if (existing) await db.goals.update(existing.id!, g);
    else await db.goals.add({ validFrom: today, ...g });
    message = 'Gespeichert. Das Ziel gilt ab heute; frühere Tage behalten ihr altes Ziel.';
  }

  async function doExport() {
    const blob = await exportData();
    const file = new File([blob], `kalorientracker-${localDate()}.json`, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'Kalorientracker-Sicherung' }); } catch { /* abgebrochen */ }
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(file); a.download = file.name; a.click();
      URL.revokeObjectURL(a.href);
    }
    exportedAt = lastExport();
  }

  async function doImport(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!confirm('Alle aktuellen Daten werden durch die Sicherung ersetzt. Fortfahren?')) return;
    try {
      await importData(await file.text());
      location.reload();
    } catch (err) {
      error = err instanceof Error ? err.message : 'Import fehlgeschlagen.';
    }
  }

  const exportOld = $derived(!exportedAt || Date.now() - exportedAt.getTime() > 14 * 864e5);
</script>

<h1>Profil</h1>
<div class="card">
  <div class="grid2">
    <div><label for="p-by">Geburtsjahr</label><input id="p-by" inputmode="numeric" bind:value={birthYear} /></div>
    <div><label for="p-sex">Geschlecht</label>
      <select id="p-sex" bind:value={sex}><option value="m">männlich</option><option value="w">weiblich</option><option value="d">divers</option></select></div>
    <div><label for="p-h">Größe cm</label><input id="p-h" inputmode="decimal" bind:value={heightCm} /></div>
    <div><label for="p-w">Gewicht kg</label><input id="p-w" inputmode="decimal" bind:value={weightKg} /></div>
  </div>
  <label for="p-act">Aktivität im Alltag</label>
  <select id="p-act" bind:value={activity}>
    <option value="sitzend">kaum Bewegung (Bürojob)</option>
    <option value="leicht">leicht aktiv (1–3× Sport/Woche)</option>
    <option value="mittel">mäßig aktiv (3–5× Sport/Woche)</option>
    <option value="hoch">sehr aktiv (6–7× Sport/Woche)</option>
    <option value="sehr_hoch">extrem aktiv (körperliche Arbeit + Sport)</option>
  </select>
  <label for="p-aim">Ziel</label>
  <select id="p-aim" bind:value={aim}>
    <option value="abnehmen">abnehmen (−500 kcal)</option>
    <option value="halten">Gewicht halten</option>
    <option value="zunehmen">zunehmen (+300 kcal)</option>
  </select>
</div>

<h2>Tagesziel</h2>
<div class="card">
  {#if suggestion}
    <div class="row between"><span class="small muted">Vorschlag (Mifflin-St Jeor): <strong style="color:var(--text)">{fmt(suggestion)} kcal</strong></span>
      <button onclick={applySuggestion}>Übernehmen</button></div>
  {/if}
  <div class="grid2">
    <div><label for="g-k">kcal</label><input id="g-k" inputmode="decimal" bind:value={kcal} /></div>
    <div><label for="g-p">Eiweiß g</label><input id="g-p" inputmode="decimal" bind:value={protein} /></div>
    <div><label for="g-c">Kohlenhydrate g</label><input id="g-c" inputmode="decimal" bind:value={carbs} /></div>
    <div><label for="g-f">Fett g</label><input id="g-f" inputmode="decimal" bind:value={fat} /></div>
  </div>
  <p class="small muted">Übernehmen verteilt die Kalorien auf 25 % Eiweiß, 45 % Kohlenhydrate, 30 % Fett. Du kannst die Werte frei ändern.</p>
  {#if error}<p class="error">{error}</p>{/if}
  {#if message}<p class="small" style="color:var(--accent)">{message}</p>{/if}
  <button class="primary" style="width:100%" onclick={save}>Speichern</button>
</div>

<h2>Daten sichern</h2>
<div class="card">
  <p class="small {exportOld ? 'error' : 'muted'}">
    {exportedAt ? `Letzte Sicherung: ${exportedAt.toLocaleDateString('de-DE')}` : 'Noch keine Sicherung erstellt.'}
    {exportOld ? ' Bitte regelmäßig sichern, deine Daten liegen nur auf diesem iPhone.' : ''}
  </p>
  <div class="row">
    <button class="grow" onclick={doExport}>Sicherung exportieren</button>
    <label class="grow" style="margin:0"><span class="sr">Sicherung importieren</span>
      <input type="file" accept="application/json,.json" style="display:none" onchange={doImport} />
      <span role="button" tabindex="0" style="display:block;text-align:center;padding:10px;border-radius:10px;background:var(--accent-soft);color:var(--accent);font-weight:600;font-size:16px">Importieren</span>
    </label>
  </div>
  <p class="small muted">Dauerhafter Speicher: {persisted === null ? 'unbekannt' : persisted ? 'gewährt' : 'nicht gewährt'}.</p>
</div>

<h2>App</h2>
<div class="card">
  <div class="row between"><span class="small muted">Version {APP_VERSION}</span><button onclick={doUpdate}>Nach Update suchen</button></div>
  {#if updateMsg}<p class="small muted">{updateMsg}</p>{/if}
</div>

<p class="small muted">Produktdaten von <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener">Open Food Facts</a> unter der Open Database License (ODbL). Grundlebensmittel: Max Rubner-Institut (2025), <a href="https://blsdb.de" target="_blank" rel="noopener">Bundeslebensmittelschlüssel (BLS) 4.0</a>, DOI 10.25826/Data20251217-134202-0, Lizenz <a href="https://creativecommons.org/licenses/by/4.0/deed.de" target="_blank" rel="noopener">CC BY 4.0</a>; auf kcal und Makros reduziert. Kalorienziele sind Schätzungen und ersetzen keine ärztliche Beratung.</p>

<style>
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
</style>
