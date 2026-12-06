<script lang="ts">
  import { onMount } from 'svelte';
  import Today from './views/Today.svelte';
  import Foods from './views/Foods.svelte';
  import Profile from './views/Profile.svelte';
  import Recipes from './views/Recipes.svelte';
  import Progress from './views/Progress.svelte';
  import { requestPersistence } from './lib/db';

  type Tab = 'heute' | 'lebensmittel' | 'rezepte' | 'verlauf' | 'profil';
  let tab = $state<Tab>('heute');

  onMount(() => {
    requestPersistence();
  });
</script>

<main>
  {#if tab === 'heute'}
    <Today ongoprofile={() => (tab = 'profil')} />
  {:else if tab === 'lebensmittel'}
    <Foods />
  {:else if tab === 'rezepte'}
    <Recipes />
  {:else if tab === 'verlauf'}
    <Progress />
  {:else}
    <Profile />
  {/if}
</main>

<nav class="tabs">
  <button class:active={tab === 'heute'} onclick={() => (tab = 'heute')}><span class="ico">◐</span>Heute</button>
  <button class:active={tab === 'lebensmittel'} onclick={() => (tab = 'lebensmittel')}><span class="ico">☰</span>Lebensmittel</button>
  <button class:active={tab === 'rezepte'} onclick={() => (tab = 'rezepte')}><span class="ico">◇</span>Rezepte</button>
  <button class:active={tab === 'verlauf'} onclick={() => (tab = 'verlauf')}><span class="ico">↗</span>Verlauf</button>
  <button class:active={tab === 'profil'} onclick={() => (tab = 'profil')}><span class="ico">◉</span>Profil</button>
</nav>
