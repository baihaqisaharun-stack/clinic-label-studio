<script lang="ts">
  import Sheet from "../Sheet.svelte";
  import { ICON_NAMES, iconMarkup } from "../../lib/render/icons";
  let { onpick, onclose }: { onpick: (name: string) => void; onclose: () => void } = $props();
  let q = $state("");
  const list = $derived(ICON_NAMES.filter((n) => n.includes(q.trim().toLowerCase())));
  const svg = iconMarkup;
</script>

<Sheet title="Icons" {onclose}>
  <label class="field"><input placeholder="Search icons (pill, snow, heart…)" bind:value={q} /></label>
  <div class="icons">
    {#each list as name (name)}
      <button aria-label={name} title={name} onclick={() => onpick(name)}>
        <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">{@html svg(name)}</svg>
      </button>
    {/each}
  </div>
</Sheet>

<style>
  .icons { display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px; margin-top: 12px; }
  .icons button { aspect-ratio: 1; border: 1px solid var(--line); background: white; border-radius: 12px; display: grid; place-items: center; }
</style>
