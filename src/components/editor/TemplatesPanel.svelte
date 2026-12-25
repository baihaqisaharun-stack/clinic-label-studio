<script lang="ts">
  import { BUILTIN_TEMPLATES } from "../../lib/templates/builtin";
  import { CHIP_FILTERS } from "../../lib/templates/categories";
  import type { LabelDoc } from "../../lib/doc/model";
  import TemplateCard from "../TemplateCard.svelte";
  let { onpick, widthMm, heightMm }: { onpick: (t: LabelDoc) => void; widthMm: number; heightMm: number } = $props();
  let cat = $state("all");
  let q = $state("");
  let sameSize = $state(false);
  const chip = $derived(CHIP_FILTERS.find((c) => c.id === cat) ?? CHIP_FILTERS[0]);
  const list = $derived(
    BUILTIN_TEMPLATES.filter((t) => chip.match(t.category))
      .filter((t) => t.name.toLowerCase().includes(q.trim().toLowerCase()))
      .filter((t) => !sameSize || (t.widthMm === widthMm && t.heightMm === heightMm)),
  );
</script>

<input class="search" type="search" placeholder="Search templates" aria-label="Search templates" bind:value={q} />
<div class="chips">
  <button class="chip" class:on={sameSize} aria-pressed={sameSize} onclick={() => (sameSize = !sameSize)}>{widthMm}×{heightMm} only</button>
  {#each CHIP_FILTERS as c (c.id)}<button class="chip" class:on={cat === c.id} aria-pressed={cat === c.id} onclick={() => (cat = c.id)}>{c.label}</button>{/each}
</div>
{#if !list.length}<p class="muted">No templates match.</p>{/if}
<div class="grid">
  {#each list as t (t.id)}
    <TemplateCard doc={t} sample actions={[{ label: "Use", aria: `Use ${t.name}`, primary: true, run: () => onpick(t) }]} />
  {/each}
</div>

<style>
  .search { width: 100%; padding: 10px 12px; border: 1px solid var(--line); border-radius: 999px; font-size: 15px; margin-bottom: 8px; }
  .chips { display: flex; gap: 6px; overflow-x: auto; padding-bottom: 10px; }
  .chip { flex: none; border: 1px solid var(--line); background: white; border-radius: 99px; padding: 7px 12px; font-weight: 600; font-size: 13px; color: var(--muted); }
  .chip.on { background: var(--brand); border-color: var(--brand); color: white; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; }
</style>
