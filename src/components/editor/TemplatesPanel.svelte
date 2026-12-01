<script lang="ts">
  import { BUILTIN_TEMPLATES } from "../../lib/templates/builtin";
  import type { LabelDoc } from "../../lib/doc/model";
  let { onpick }: { onpick: (t: LabelDoc) => void } = $props();
</script>

<div class="list">
  {#each BUILTIN_TEMPLATES as t (t.id)}
    <button class="item" onclick={() => onpick(t)}>
      <strong>{t.name}</strong>
      <span class="muted">{t.widthMm} × {t.heightMm} mm{t.colorMode === "redblack" ? " · red+black" : ""}</span>
    </button>
  {/each}
</div>

<style>
  .list { display: grid; gap: 8px; }
  .item { text-align: left; display: grid; gap: 2px; border: 1px solid var(--line); background: white; border-radius: 12px; padding: 12px; }
</style>
