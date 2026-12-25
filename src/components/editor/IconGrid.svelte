<script lang="ts">
  import { ICON_NAMES, iconMarkup } from "../../lib/render/icons";
  let { onpick, limit = 0 }: { onpick: (name: string) => void; limit?: number } = $props();
  let q = $state("");
  const list = $derived.by(() => {
    const all = ICON_NAMES.filter((n) => n.includes(q.trim().toLowerCase()));
    return limit && !q.trim() ? all.slice(0, limit) : all;
  });
</script>

<input class="search" type="search" placeholder="Search icons (star, gift, wifi, pill…)" aria-label="Search icons" bind:value={q} />
<div class="icons">
  {#each list as name (name)}
    <button aria-label={`Icon ${name}`} title={name} onclick={() => onpick(name)}>
      <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">{@html iconMarkup(name)}</svg>
    </button>
  {/each}
  {#if !list.length}<p class="muted">No icon called "{q}".</p>{/if}
</div>

<style>
  .search { width: 100%; padding: 10px 12px; border: 1px solid var(--line); border-radius: 999px; font-size: 15px; margin-bottom: 10px; }
  .icons { display: grid; grid-template-columns: repeat(auto-fill, minmax(48px, 1fr)); gap: 6px; }
  .icons button { aspect-ratio: 1; border: 1px solid var(--line); background: white; border-radius: 12px; display: grid; place-items: center; color: var(--text); }
</style>
