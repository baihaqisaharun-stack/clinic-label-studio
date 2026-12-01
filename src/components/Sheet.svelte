<script lang="ts">
  import type { Snippet } from "svelte";
  let { title, onclose, children }: { title: string; onclose: () => void; children: Snippet } = $props();
</script>

<div class="sheet-backdrop" role="presentation" onclick={onclose}></div>
<div class="sheet" role="dialog" aria-label={title}>
  <div class="head">
    <h2>{title}</h2>
    <button class="x" aria-label="Close" onclick={onclose}>✕</button>
  </div>
  {@render children()}
</div>

<style>
  .head { display: flex; align-items: center; margin-bottom: 12px; }
  h2 { flex: 1; margin: 0; font-size: 18px; }
  .x { border: 0; background: var(--line); width: 34px; height: 34px; border-radius: 50%; }
</style>
