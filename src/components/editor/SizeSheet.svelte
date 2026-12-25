<script lang="ts">
  import { untrack } from "svelte";
  import Sheet from "../Sheet.svelte";
  import { LABEL_PRESETS, validateSize } from "../../lib/label/units";

  let {
    widthMm,
    heightMm,
    colorMode,
    twoUp = undefined,
    maxPrintWidthMm,
    onapply,
    onclose,
  }: {
    widthMm: number;
    heightMm: number;
    colorMode: "mono" | "redblack";
    twoUp?: { gapMm: number; flip: boolean };
    maxPrintWidthMm: number;
    onapply: (s: { widthMm: number; heightMm: number; colorMode: "mono" | "redblack"; twoUp: { gapMm: number; flip: boolean } | undefined }) => void;
    onclose: () => void;
  } = $props();

  // The sheet edits a draft that starts from the current size.
  let w = $state(untrack(() => widthMm));
  let h = $state(untrack(() => heightMm));
  let mode = $state(untrack(() => colorMode));
  let two = $state(untrack(() => !!twoUp));
  let flip = $state(untrack(() => twoUp?.flip ?? false));
  let gap = $state(untrack(() => twoUp?.gapMm ?? 0));
  const check = $derived(validateSize(w, h, maxPrintWidthMm));
</script>

<Sheet title="Label size" {onclose}>
  <div class="grid">
    {#each LABEL_PRESETS as p (p.id)}
      <button class="preset" class:on={p.widthMm === w && p.heightMm === h} onclick={() => ((w = p.widthMm), (h = p.heightMm))}>{p.label}</button>
    {/each}
  </div>
  <div class="row custom">
    <label class="field">Width (mm)<input type="number" inputmode="decimal" bind:value={w} min="10" max="60" /></label>
    <label class="field">Length (mm)<input type="number" inputmode="decimal" bind:value={h} min="10" max="200" /></label>
  </div>
  {#if check.ok && w > maxPrintWidthMm}
    <p class="muted small">The printer prints {maxPrintWidthMm} mm, so keep content inside the middle {maxPrintWidthMm} mm.</p>
  {/if}
  {#each check.errors as e}<p class="err">{e}</p>{/each}
  <div class="modes">
    <button class:on={mode === "mono"} onclick={() => (mode = "mono")}>Black only</button>
    <button class:on={mode === "redblack"} onclick={() => (mode = "redblack")}>Red + Black <span class="beta">beta</span></button>
  </div>
  <p class="muted small">Red + Black needs a two-colour NIIMBOT roll.</p>
  <div class="modes">
    <button class:on={!two} onclick={() => (two = false)}>Single sticker</button>
    <button class:on={two} onclick={() => (two = true)}>2-in-1 (prints twice)</button>
  </div>
  {#if two}
    <div class="two">
      <label class="check"><input type="checkbox" bind:checked={flip} /> Second copy upside down (mirror)</label>
      <label class="field">Gap between the two stickers (mm)<input type="number" min="0" max="5" step="0.5" bind:value={gap} /></label>
      <p class="muted small">You design one {w} × {h} mm sticker; it prints twice on a {w} × {+(h * 2 + (Number(gap) || 0)).toFixed(1).replace(/\.0$/, "")} mm label.</p>
    </div>
  {/if}
  <button class="btn primary wide" disabled={!check.ok} onclick={() => onapply({ widthMm: +w, heightMm: +h, colorMode: mode, twoUp: two ? { gapMm: Math.max(0, Math.min(5, Number(gap) || 0)), flip } : undefined })}>Apply size</button>
</Sheet>

<style>
  .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .preset { border: 1px solid var(--line); background: white; border-radius: 12px; padding: 12px 4px; font-weight: 600; }
  .preset.on, .modes .on { border-color: var(--brand); background: var(--brand-soft); color: var(--brand-dark); }
  .custom { margin: 14px 0 6px; }
  .custom label { flex: 1; }
  .modes { display: flex; gap: 8px; margin-top: 14px; }
  .modes button { flex: 1; border: 1px solid var(--line); background: white; border-radius: 12px; padding: 12px; font-weight: 600; }
  .beta { font-size: 10px; background: #fef3c7; color: #92400e; padding: 2px 6px; border-radius: 99px; vertical-align: middle; }
  .small { font-size: 13px; margin: 6px 0; }
  .err { color: var(--red); font-size: 13px; margin: 4px 0; }
  .wide { width: 100%; margin-top: 12px; padding: 14px; }
  .two { display: grid; gap: 8px; margin-top: 10px; background: var(--bg); border-radius: 12px; padding: 10px; }
  .check { display: flex; gap: 8px; align-items: center; font-size: 15px; }
</style>
