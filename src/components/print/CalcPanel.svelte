<script lang="ts">
  import { calculate } from "../../lib/calc/reconstitution";
  let { onuse }: { onuse: (fields: Record<string, string>) => void } = $props();
  let vialMg = $state("");
  let waterMl = $state("");
  let dose = $state("");
  let unit = $state<"mcg" | "mg">("mcg");
  const filled = $derived(vialMg !== "" && waterMl !== "" && dose !== "");
  const r = $derived(calculate({ vialMg: Number(vialMg), waterMl: Number(waterMl), dose: Number(dose), doseUnit: unit }));
  const WARN: Record<string, string> = {
    "invalid-input": "Enter numbers above zero.",
    "units-low": "Under 2 units — hard to measure accurately on a U-100 syringe. Consider adding less water.",
    "units-high": "More than one full U-100 syringe (100 units). Consider adding less water or splitting the dose.",
  };
</script>

<div class="card calc">
  <div class="row"><strong>Mixing calculator</strong><span class="muted small">arithmetic only</span></div>
  <div class="grid">
    <label class="field">Vial (mg)<input type="number" inputmode="decimal" step="any" bind:value={vialMg} /></label>
    <label class="field">Water added (mL)<input type="number" inputmode="decimal" step="any" bind:value={waterMl} /></label>
    <label class="field">Dose ({unit})<input type="number" inputmode="decimal" step="any" bind:value={dose} /></label>
    <div class="units">
      <button class:on={unit === "mcg"} onclick={() => (unit = "mcg")}>mcg</button>
      <button class:on={unit === "mg"} onclick={() => (unit = "mg")}>mg</button>
    </div>
  </div>
  {#if filled}
    {#if !r.warnings.includes("invalid-input")}
      <div class="result">
        <div class="big">{r.fields.dose_units}</div>
        <div class="muted">= {r.fields.dose_ml} · {r.fields.conc_mcg_ml} · {r.dosesPerVial} doses/vial</div>
      </div>
      <ol class="working">{#each r.working as line}<li>{line}</li>{/each}</ol>
    {/if}
    {#each r.warnings as w}<p class="warn">{WARN[w]}</p>{/each}
    <button class="btn primary" disabled={r.warnings.includes("invalid-input")} onclick={() => onuse(r.fields)}>Use these values</button>
  {/if}
</div>

<style>
  .calc { display: grid; gap: 10px; }
  .row { justify-content: space-between; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; align-items: end; }
  .units { display: flex; gap: 4px; }
  .units button { flex: 1; border: 1px solid var(--line); background: white; border-radius: 10px; padding: 10px; }
  .units .on { border-color: var(--brand); background: var(--brand-soft); color: var(--brand-dark); font-weight: 700; }
  .result { background: var(--brand-soft); border-radius: 12px; padding: 10px 12px; }
  .big { font-size: 26px; font-weight: 800; color: var(--brand-dark); }
  .working { margin: 0; padding-left: 20px; font-family: "JetBrains Mono", monospace; font-size: 12px; color: var(--muted); }
  .warn { background: #fffbeb; color: #92400e; border-radius: 10px; padding: 8px 10px; margin: 0; font-size: 14px; }
  .small { font-size: 12px; }
</style>
