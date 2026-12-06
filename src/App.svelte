<script lang="ts">
  import { onMount } from 'svelte';
  import Today from './views/Today.svelte';
  import Foods from './views/Foods.svelte';
  import Profile from './views/Profile.svelte';
  import { requestPersistence } from './lib/db';

  type Tab = 'heute' | 'lebensmittel' | 'profil';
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
  {:else}
    <Profile />
  {/if}
</main>

<nav class="tabs">
  <button class:active={tab === 'heute'} onclick={() => (tab = 'heute')}><span class="ico">◐</span>Heute</button>
  <button class:active={tab === 'lebensmittel'} onclick={() => (tab = 'lebensmittel')}><span class="ico">☰</span>Lebensmittel</button>
  <button class:active={tab === 'profil'} onclick={() => (tab = 'profil')}><span class="ico">◉</span>Profil</button>
</nav>
