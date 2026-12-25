<script lang="ts">
  import { ELEMENT_PRESETS } from "../../lib/editor/presets";
  import IconGrid from "./IconGrid.svelte";
  let { onadd, onicon }: { onadd: (id: string) => void; onicon: (name: string) => void } = $props();
  const glyph: Record<string, string> = {
    rect: '<rect x="5" y="5" width="14" height="14"/>',
    rounded: '<rect x="3" y="6" width="18" height="12" rx="3"/>',
    circle: '<circle cx="12" cy="12" r="8"/>',
    line: '<line x1="3" y1="12" x2="21" y2="12"/>',
    thickline: '<line x1="3" y1="12" x2="21" y2="12" stroke-width="4"/>',
    frame: '<rect x="2" y="4" width="20" height="16" rx="1.5"/>',
    doubleframe: '<rect x="2" y="4" width="20" height="16" rx="2"/><rect x="4.5" y="6.5" width="15" height="11" rx="1"/>',
    sidebar: '<rect x="3" y="3" width="4" height="18" fill="currentColor"/><line x1="10" y1="8" x2="20" y2="8"/><line x1="10" y1="13" x2="18" y2="13"/>',
    band: '<rect x="3" y="9" width="18" height="6" fill="currentColor" opacity=".25" stroke="none"/><line x1="6" y1="12" x2="14" y2="12"/>',
    banner: '<rect x="2" y="5" width="20" height="6" fill="currentColor"/><line x1="4" y1="15" x2="20" y2="15"/><line x1="4" y1="19" x2="15" y2="19"/>',
    warning: '<rect x="2" y="5" width="20" height="6" fill="#dc2626" stroke="#dc2626"/><line x1="4" y1="15" x2="20" y2="15"/>',
    dots: '<rect x="3" y="6" width="18" height="12" fill="url(#dots)" stroke="none"/>',
    qr: '<rect x="4" y="4" width="6" height="6"/><rect x="14" y="4" width="6" height="6"/><rect x="4" y="14" width="6" height="6"/><path d="M14 14h2v2h-2zM18 18h2v2h-2zM14 18h2"/>',
    barcode: '<path d="M4 5v14M7 5v14M9 5v14M12 5v14M15 5v14M17 5v14M20 5v14"/>',
  };
</script>

<svg width="0" height="0" style="position:absolute"><defs><pattern id="dots" width="3" height="3" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r=".8" fill="currentColor" /></pattern></defs></svg>
<h3>Shapes &amp; blocks</h3>
<div class="grid">
  {#each ELEMENT_PRESETS as p (p.id)}
    <button class="tile" aria-label={p.label} onclick={() => onadd(p.id)}>
      <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">{@html glyph[p.id] ?? ""}</svg>
      <span>{p.label}</span>
    </button>
  {/each}
</div>
<h3>Icons</h3>
<IconGrid onpick={onicon} limit={48} />

<style>
  h3 { font-size: 14px; margin: 4px 0 8px; color: var(--muted); font-weight: 700; }
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 14px; }
  .tile { border: 1px solid var(--line); background: white; border-radius: 12px; padding: 10px 4px; display: grid; justify-items: center; gap: 4px; color: var(--text); }
  .tile span { font-size: 11px; color: var(--muted); }
</style>
