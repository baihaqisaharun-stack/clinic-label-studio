<script lang="ts">
  import { TEXT_PRESETS } from "../../lib/editor/presets";
  let { onadd }: { onadd: (id: string) => void } = $props();
  const look: Record<string, string> = {
    heading: "font-size:22px;font-weight:800",
    subheading: "font-size:17px;font-weight:700",
    body: "font-size:15px",
    small: "font-size:12px;font-family:'Roboto Condensed'",
    combo: "font-size:15px;font-weight:700",
    tag: "font-size:13px;font-weight:700;background:#0f172a;color:white;padding:2px 8px;border-radius:4px",
    vertical: "font-size:13px;font-weight:700;background:#0f172a;color:white;padding:2px 6px;border-radius:4px",
    price: "font-size:20px;font-weight:800",
    date: "font-size:14px;font-family:'Roboto Condensed'",
    expiry: "font-size:14px;font-weight:700;font-family:'Roboto Condensed'",
  };
</script>

<div class="list">
  {#each TEXT_PRESETS as p (p.id)}
    <button class="preset" aria-label={p.label} onclick={() => onadd(p.id)}>
      <span style={look[p.id] ?? ""}>{p.label}</span>
    </button>
  {/each}
</div>

<style>
  .list { display: grid; gap: 8px; }
  .preset { text-align: left; border: 1px solid var(--line); background: white; border-radius: 12px; padding: 12px 14px; color: var(--text); }
</style>
