<script lang="ts">
  import type { Snippet } from 'svelte';
  let { title, onclose, children }: { title: string; onclose: () => void; children: Snippet } = $props();
</script>

<div class="sheet-backdrop" role="presentation" onclick={(e) => e.target === e.currentTarget && onclose()}>
  <div class="sheet" role="dialog" aria-modal="true" aria-label={title}>
    <div class="sheet-inner">
      <div class="row between">
        <h2 style="margin:0">{title}</h2>
        <button class="plain" onclick={onclose}>Schließen</button>
      </div>
      {@render children()}
    </div>
  </div>
</div>
