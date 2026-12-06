<script lang="ts">
  import { fmt } from '../lib/format';
  let { label, value, goal, color }: { label: string; value: number; goal: number; color: string } = $props();
  const pct = $derived(goal > 0 ? Math.min(100, (value / goal) * 100) : 0);
</script>

<div class="macro">
  <div class="row between small"><span>{label}</span><span class="muted">{fmt(value)} / {fmt(goal)} g</span></div>
  <div class="track"><div class="fill" style="width:{pct}%; background:{color}"></div></div>
</div>

<style>
  .macro { margin-top: 8px; }
  .track { height: 6px; border-radius: 3px; background: var(--line); overflow: hidden; margin-top: 4px; }
  .fill { height: 100%; border-radius: 3px; }
</style>
