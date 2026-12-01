<script lang="ts">
  import Sheet from "../Sheet.svelte";
  import type { LabelElement } from "../../lib/doc/model";
  let {
    elements,
    selectedId,
    onselect,
    onmove,
    ontoggle,
    onclose,
  }: {
    elements: LabelElement[];
    selectedId: string | null;
    onselect: (id: string) => void;
    onmove: (id: string, dir: 1 | -1) => void;
    ontoggle: (id: string, key: "hidden" | "locked") => void;
    onclose: () => void;
  } = $props();
  const topFirst = $derived([...elements].reverse());
</script>

<Sheet title="Layers" {onclose}>
  {#if !elements.length}<p class="muted">No elements yet.</p>{/if}
  <ul>
    {#each topFirst as el (el.id)}
      <li class:sel={el.id === selectedId}>
        <button class="name" onclick={() => onselect(el.id)}>{el.name}<span class="muted"> · {el.type}</span></button>
        <button aria-label={`Move ${el.name} up`} onclick={() => onmove(el.id, 1)}>↑</button>
        <button aria-label={`Move ${el.name} down`} onclick={() => onmove(el.id, -1)}>↓</button>
        <button aria-label={el.hidden ? `Show ${el.name}` : `Hide ${el.name}`} onclick={() => ontoggle(el.id, "hidden")}>{el.hidden ? "🙈" : "👁"}</button>
        <button aria-label={el.locked ? `Unlock ${el.name}` : `Lock ${el.name}`} onclick={() => ontoggle(el.id, "locked")}>{el.locked ? "🔒" : "🔓"}</button>
      </li>
    {/each}
  </ul>
</Sheet>

<style>
  ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
  li { display: flex; gap: 4px; align-items: center; border: 1px solid var(--line); border-radius: 12px; padding: 4px; }
  li.sel { border-color: var(--brand); background: var(--brand-soft); }
  li button { border: 0; background: transparent; padding: 8px; border-radius: 8px; }
  .name { flex: 1; text-align: left; font-weight: 600; }
</style>
