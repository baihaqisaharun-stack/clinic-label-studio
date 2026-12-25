<script lang="ts">
  import { onMount } from "svelte";
  import { go } from "../router";
  import { addHistory, getHistory, getTemplate, listDrugs, recentValues, rememberValue, type Drug } from "../lib/store/db";
  import { profile, settings, showToast } from "../lib/store/app";
  import { getBuiltin } from "../lib/templates/builtin";
  import { buildTestPage } from "../lib/templates/testPage";
  import type { FieldDef, LabelDoc } from "../lib/doc/model";
  import { extractFieldKeys, resolveValues } from "../lib/doc/fields";
  import { todayLocal } from "../lib/doc/dates";
  import { fitsRoll, printSize } from "../lib/doc/printSize";
  import { renderLabel } from "../lib/render/renderLabel";
  import { BLOCKING, type RenderWarning } from "../lib/render/elementToFabric";
  import { printer } from "../lib/print/instance";
  import { PrintError } from "../lib/print/printer";
  import PrinterChip from "../components/PrinterChip.svelte";
  import FieldForm from "../components/print/FieldForm.svelte";
  import CalcPanel from "../components/print/CalcPanel.svelte";
  import PreviewCanvas from "../components/print/PreviewCanvas.svelte";

  let { id }: { id: string } = $props();

  const CALC_KEYS = ["vial_mg", "water_ml", "conc_mcg_ml", "dose_units", "dose_ml"];
  const st = printer.state;
  const det = printer.detectedLabel;

  let doc = $state.raw<LabelDoc | null>(null);
  let notFound = $state(false);
  let inputs = $state<Record<string, string>>({});
  let copies = $state(1);
  let density = $state(3);
  let drugs = $state.raw<Drug[]>([]);
  let recent = $state<Record<string, string[]>>({});
  let preview = $state.raw<HTMLCanvasElement | null>(null);
  let warnings = $state.raw<RenderWarning[]>([]);
  let rendering = $state(true);
  let printing = $state(false);
  let error = $state<string | null>(null);
  let twoUpOn = $state(false);
  let twoUpTouched = false;
  let renderTimer: ReturnType<typeof setTimeout> | undefined;
  let renderToken = 0;

  /** Every fill-in: declared fields plus any placeholder used without a declaration. */
  const formFields = $derived.by((): FieldDef[] => {
    if (!doc) return [];
    const declared = doc.fields;
    const extra = extractFieldKeys(doc)
      .filter((k) => !declared.some((f) => f.key === k))
      .map((k) => ({ key: k, label: k.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()), type: "text" as const, required: false }));
    return [...declared, ...extra];
  });
  const resolved = $derived(doc ? resolveValues(doc, inputs, { today: todayLocal(), profile: $profile }) : { values: {}, missing: [] as string[] });
  const showCalc = $derived(formFields.some((f) => CALC_KEYS.includes(f.key)));
  const reasons = $derived.by(() => {
    const out: string[] = [];
    if (resolved.missing.length) out.push(`Fill in: ${resolved.missing.map((k) => formFields.find((f) => f.key === k)?.label ?? k).join(", ")}`);
    for (const w of warnings) if (BLOCKING.includes(w.kind)) out.push(w.message);
    if (rendering) out.push("Preparing preview…");
    if ($st.status !== "connected") out.push($st.status === "unsupported" ? "Printing needs Chrome on Android" : "Connect the printer");
    return out;
  });
  const notices = $derived(warnings.filter((w) => !BLOCKING.includes(w.kind)));
  /** The doc as it will print: with or without the 2-in-1 copy. */
  const printDoc = $derived(doc ? (twoUpOn ? { ...doc, twoUp: doc.twoUp ?? { gapMm: 0, flip: false } } : { ...doc, twoUp: undefined }) : null);
  const canTwoUp = $derived(!!doc && (!!doc.twoUp || fitsRoll({ ...doc, twoUp: undefined }, $det) === "twoUp"));
  $effect(() => {
    // Default: on for 2-in-1 designs, and for a single sticker when the loaded roll holds two of it.
    if (!doc || twoUpTouched) return;
    twoUpOn = !!doc.twoUp || fitsRoll({ ...doc, twoUp: undefined }, $det) === "twoUp";
  });
  const rollMismatch = $derived.by(() => {
    if (!printDoc || !$det || fitsRoll(printDoc, $det) === "exact") return null;
    const p = printSize(printDoc);
    return `Loaded roll is ${$det.widthMm} × ${$det.heightMm} mm but this label prints ${p.widthMm} × ${p.heightMm} mm. Change the roll, or edit the label size.`;
  });

  onMount(async () => {
    let d: LabelDoc | undefined;
    let start: Record<string, string> = {};
    if (id.startsWith("h:")) {
      const h = await getHistory(id.slice(2));
      d = h?.docSnapshot;
      start = { ...(h?.values ?? {}) };
      if (h) copies = h.copies;
    } else if (/^testpage-\d+(\.\d+)?x\d+(\.\d+)?$/.test(id)) {
      const [w, h] = id.slice(9).split("x").map(Number);
      d = buildTestPage(w, h);
    } else d = (await getTemplate(id)) ?? getBuiltin(id);
    if (!d) {
      notFound = true;
      return;
    }
    const today = todayLocal();
    for (const f of d.fields) if (f.type === "date" && !f.derive && f.required && !start[f.key]) start[f.key] = today;
    inputs = start;
    doc = d;
    density = Math.round($settings.density);
    drugs = await listDrugs();
    const r: Record<string, string[]> = {};
    for (const f of formFields) r[f.key] = await recentValues(f.key);
    recent = r;
  });

  $effect(() => {
    // re-render the preview shortly after any change
    const d = printDoc;
    const values = resolved.values;
    const max = $settings.maxPrintWidthMm;
    const prof = $profile;
    if (!d) return;
    rendering = true;
    clearTimeout(renderTimer);
    const my = ++renderToken;
    renderTimer = setTimeout(async () => {
      try {
        const r = await renderLabel(d, values, { maxPrintWidthMm: max, profile: prof });
        if (my !== renderToken) return;
        preview = r.canvas;
        warnings = r.warnings;
      } finally {
        if (my === renderToken) rendering = false;
      }
    }, 300);
  });

  function setInput(key: string, value: string) {
    inputs = { ...inputs, [key]: value };
    const f = formFields.find((x) => x.key === key);
    if (f?.type !== "list") return;
    const drug = drugs.find((d) => d.name.toLowerCase() === value.trim().toLowerCase());
    if (!drug) return;
    const next = { ...inputs };
    if (formFields.some((x) => x.key === "storage") && !next.storage && drug.storage) next.storage = drug.storage;
    if (formFields.some((x) => x.key === "strength") && !next.strength && drug.strengths.length === 1) next.strength = drug.strengths[0];
    inputs = next;
  }

  async function print() {
    if (!doc || !preview || reasons.length) return;
    printing = true;
    error = null;
    try {
      const task = $settings.printTask === "auto" ? undefined : $settings.printTask;
      await printer.printPages([{ canvas: preview, copies: Math.max(1, Math.min(99, Math.round(copies))), label: doc.name }], { density, colorMode: doc.colorMode, printTask: task });
      await addHistory({ docSnapshot: printDoc ?? doc, values: { ...inputs }, copies, printedAt: new Date().toISOString() });
      for (const f of formFields) if ((f.type === "text" || f.type === "list") && inputs[f.key]) await rememberValue(f.key, inputs[f.key]);
      showToast(copies > 1 ? `Printed ${copies} labels` : "Printed");
    } catch (e) {
      error = e instanceof PrintError ? `Stopped at ${e.label}: ${e.message}` : e instanceof Error ? e.message : String(e);
    } finally {
      printing = false;
    }
  }
</script>

<header class="topbar">
  <button class="back" aria-label="Back" onclick={() => history.back()}>←</button>
  <h1>Print</h1>
  {#if doc && !doc.builtin && !id.startsWith("h:")}<button class="btn" onclick={() => go(`/edit/${doc!.id}`)}>Edit</button>{/if}
</header>

<main class="page">
  {#if notFound}
    <div class="card">Label not found. <button class="btn" onclick={() => go("/")}>Home</button></div>
  {:else if doc}
    <PrinterChip />
    <h2 class="name">{doc.name} <span class="muted">· {doc.widthMm}×{doc.heightMm} mm{printDoc?.twoUp ? ` · 2-in-1 · prints ${printSize(printDoc).widthMm}×${printSize(printDoc).heightMm} mm` : ""}{doc.colorMode === "redblack" ? " · red+black (beta)" : ""}</span></h2>
    <PreviewCanvas canvas={preview} busy={rendering} />
    {#if canTwoUp}
      <label class="twoup card"><input type="checkbox" checked={twoUpOn} onchange={(e) => ((twoUpTouched = true), (twoUpOn = (e.currentTarget as HTMLInputElement).checked))} /> 2-in-1 sticker (prints twice)</label>
    {/if}
    {#if rollMismatch}<div class="roll" role="status">{rollMismatch}</div>{/if}
    {#if notices.length}<ul class="notes">{#each notices as w}<li>{w.message}</li>{/each}</ul>{/if}

    {#if showCalc}<CalcPanel onuse={(f) => (inputs = { ...inputs, ...f })} />{/if}

    {#if formFields.length}
      <div class="card"><FieldForm fields={formFields} {inputs} resolved={resolved.values} {recent} {drugs} onset={setInput} /></div>
    {/if}

    <div class="card opts">
      <label class="field">Copies<input type="number" min="1" max="99" bind:value={copies} /></label>
      <label class="field">Darkness ({$st.densityRange[0]}–{$st.densityRange[1]})
        <input type="range" min={$st.densityRange[0]} max={$st.densityRange[1]} step="1" bind:value={density} />
        <span class="muted small">{density}</span>
      </label>
    </div>

    {#if error}<div class="error" role="alert">{error}</div>{/if}
  {:else}
    <p class="muted">Loading…</p>
  {/if}
</main>

{#if doc}
  <footer class="printbar">
    {#if reasons.length}<div class="reasons">{#each reasons as r}<div>{r}</div>{/each}</div>{/if}
    <button class="printbtn" disabled={reasons.length > 0 || printing} onclick={print}>{printing ? "Printing…" : `Print ${copies > 1 ? `${copies} labels` : "label"}`}</button>
  </footer>
{/if}

<style>
  .back { border: 0; background: transparent; color: white; font-size: 22px; width: 36px; }
  .page { display: grid; gap: 14px; padding-bottom: 170px; }
  .name { font-size: 18px; margin: 4px 0 0; }
  .notes { margin: 0; padding: 0; list-style: none; display: grid; gap: 4px; font-size: 13px; }
  .notes li { background: #fff7ed; color: #9a3412; padding: 6px 10px; border-radius: 8px; }
  .twoup { display: flex; align-items: center; gap: 10px; font-weight: 600; padding: 12px 14px; }
  .twoup input { width: 20px; height: 20px; accent-color: var(--brand); }
  .roll { background: #fef3c7; color: #78350f; border: 1px solid #fcd34d; padding: 10px 12px; border-radius: 12px; font-size: 14px; font-weight: 600; }
  .opts { display: grid; grid-template-columns: 110px 1fr; gap: 12px; align-items: end; }
  .opts input[type="range"] { padding: 0; border: 0; accent-color: var(--brand); }
  .small { font-size: 12px; }
  .error { background: #fee2e2; color: #991b1b; padding: 12px; border-radius: 12px; font-weight: 600; }
  .printbar { position: fixed; left: 0; right: 0; bottom: 0; background: white; border-top: 1px solid var(--line); padding: 10px 16px calc(10px + env(safe-area-inset-bottom)); display: grid; gap: 8px; z-index: 20; }
  .reasons { font-size: 13px; color: #b45309; display: grid; gap: 2px; }
  .printbtn { border: 0; border-radius: 14px; padding: 16px; font-size: 17px; font-weight: 800; background: var(--brand); color: white; }
  .printbtn:disabled { background: #94a3b8; }
</style>
