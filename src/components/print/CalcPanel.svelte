<script lang="ts">
  import { calculate, doseTableText, parseDoseList } from "../../lib/calc/reconstitution";
  let { onuse }: { onuse: (fields: Record<string, string>) => void } = $props();
  let vialMg = $state("");
  let waterMl = $state("");
  let dose = $state("");
  let unit = $state<"mcg" | "mg">("mcg");
  let tableDoses = $state("");
  const filled = $derived(vialMg !== "" && waterMl !== "" && dose !== "");
  const r = $derived(calculate({ vialMg: Number(vialMg), waterMl: Number(waterMl), dose: Number(dose), doseUnit: unit }));
  /** Concentration fields without a single dose (dose 1 is a placeholder; its dose fields are dropped). */
  const base = $derived(calculate({ vialMg: Number(vialMg), waterMl: Number(waterMl), dose: 1 }));
  const table = $derived(doseTableText(Number(vialMg), Number(waterMl), parseDoseList(tableDoses)));
  const canUse = $derived((filled && !r.warnings.includes("invalid-input")) || table !== "");
  function use() {
    const out: Record<string, string> = {};
    if (filled && !r.warnings.includes("invalid-input")) Object.assign(out, r.fields);
    else if (!base.warnings.includes("invalid-input")) {
      out.vial_mg = base.fields.vial_mg;
      out.water_ml = base.fields.water_ml;
      out.conc_mcg_ml = base.fields.conc_mcg_ml;
    }
    if (table) out.dose_table = table;
    onuse(out);
  }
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
  {/if}
  <label class="field">Dose table doses in mg (optional, e.g. 1, 1.5, 2)<input bind:value={tableDoses} inputmode="decimal" /></label>
  {#if table}<pre class="table">{table}</pre>{/if}
  {#if canUse}<button class="btn primary" onclick={use}>Use these values</button>{/if}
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
  .table { margin: 0; background: var(--bg); border-radius: 10px; padding: 8px 10px; font-family: "JetBrains Mono", monospace; font-size: 13px; }
</style>
