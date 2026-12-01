<script lang="ts">
  import { onMount } from "svelte";
  import { go } from "../router";
  import { addHistory, getTemplate } from "../lib/store/db";
  import { profile, settings, showToast } from "../lib/store/app";
  import { getBuiltin } from "../lib/templates/builtin";
  import type { FieldDef, LabelDoc } from "../lib/doc/model";
  import { extractFieldKeys, resolveValues } from "../lib/doc/fields";
  import { todayLocal } from "../lib/doc/dates";
  import { renderLabel } from "../lib/render/renderLabel";
  import { BLOCKING } from "../lib/render/elementToFabric";
  import { printer } from "../lib/print/instance";
  import { PrintError, type PrintPage } from "../lib/print/printer";
  import { autoMapWithLabels, buildRows, parseTable } from "../lib/batch/csv";
  import PrinterChip from "../components/PrinterChip.svelte";

  let { id }: { id: string } = $props();
  const st = printer.state;

  let doc = $state.raw<LabelDoc | null>(null);
  let notFound = $state(false);
  let text = $state("");
  let table = $state.raw<{ headers: string[]; rows: string[][] } | null>(null);
  let mapping = $state<Record<string, string | null>>({});
  let fixed = $state<Record<string, string>>({});
  let copies = $state(1);
  let density = $state(3);
  let busy = $state<string | null>(null);
  let failed = $state<{ label: string; message: string; resumeIndex: number; printedBefore: string } | null>(null);
  let pending = $state.raw<PrintPage[]>([]);
  let excludedRender = $state.raw<string[]>([]);

  const fields = $derived.by((): FieldDef[] => {
    if (!doc) return [];
    const extra = extractFieldKeys(doc)
      .filter((k) => !doc!.fields.some((f) => f.key === k))
      .map((k) => ({ key: k, label: k.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()), type: "text" as const, required: false }));
    return [...doc.fields, ...extra];
  });
  const rows = $derived(table ? buildRows(table.rows, table.headers, mapping, fixed) : []);
  const checked = $derived(
    doc
      ? rows.map((r) => {
          const res = resolveValues(doc!, r.values, { today: todayLocal(), profile: $profile });
          return { ...r, resolved: res.values, missing: res.missing.map((k) => fields.find((f) => f.key === k)?.label ?? k) };
        })
      : [],
  );
  const good = $derived(checked.filter((r) => r.missing.length === 0));
  const total = $derived(good.length * Math.max(1, Math.round(copies)));

  onMount(async () => {
    const d = (await getTemplate(id)) ?? getBuiltin(id);
    if (!d) {
      notFound = true;
      return;
    }
    doc = d;
    density = Math.round($settings.density);
  });

  function read() {
    table = parseTable(text);
    mapping = autoMapWithLabels(fields, table.headers);
    const f: Record<string, string> = {};
    for (const fd of fields) if (!mapping[fd.key] && fd.type === "date" && !fd.derive) f[fd.key] = todayLocal();
    fixed = f;
    failed = null;
    pending = [];
  }

  async function onFile(e: Event) {
    const file = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!file) return;
    text = await file.text();
    read();
  }

  async function prepare(): Promise<PrintPage[]> {
    const pages: PrintPage[] = [];
    const skipped: string[] = [];
    const n = Math.max(1, Math.min(99, Math.round(copies)));
    for (let i = 0; i < good.length; i++) {
      busy = `Preparing ${i + 1} of ${good.length}…`;
      const r = await renderLabel(doc!, good[i].resolved, { maxPrintWidthMm: $settings.maxPrintWidthMm, profile: $profile });
      const block = r.warnings.find((w) => BLOCKING.includes(w.kind));
      if (block) skipped.push(`Row ${good[i].rowNumber}: ${block.message}`);
      else pages.push({ canvas: r.canvas, copies: n, label: `Row ${good[i].rowNumber}` });
    }
    excludedRender = skipped;
    return pages;
  }

  async function run(pages: PrintPage[]) {
    failed = null;
    busy = `Printing ${pages.length} rows…`;
    try {
      const task = $settings.printTask === "auto" ? undefined : $settings.printTask;
      await printer.printPages(pages, { density, colorMode: doc!.colorMode, printTask: task }, (p) => (busy = `Printed ${p.label} (${p.pageIndex + 1}/${p.pagesTotal})`));
      await addHistory({ docSnapshot: doc!, values: { batch_rows: String(pages.length) }, copies: pages.reduce((a, p) => a + p.copies, 0), printedAt: new Date().toISOString() });
      showToast(`Printed ${pages.reduce((a, p) => a + p.copies, 0)} labels`);
      pending = [];
    } catch (e) {
      const idx = e instanceof PrintError ? e.pageIndex : 0;
      const label = e instanceof PrintError ? e.label : (pages[0]?.label ?? "");
      const before = pages.slice(0, idx).map((p) => p.label);
      failed = {
        label,
        message: e instanceof Error ? e.message : String(e),
        resumeIndex: idx,
        printedBefore: before.length ? `${before.length === 1 ? before[0] : `${before[0]}–${before[before.length - 1].replace("Row ", "")}`} printed` : "Nothing printed yet",
      };
      pending = pages.slice(idx);
    } finally {
      busy = null;
    }
  }

  async function printAll() {
    if (!doc) return;
    const pages = await prepare();
    if (!pages.length) {
      busy = null;
      return;
    }
    await run(pages);
  }
</script>

<header class="topbar">
  <button class="back" aria-label="Back" onclick={() => history.back()}>←</button>
  <h1>Batch print</h1>
</header>

<main class="page">
  {#if notFound}
    <div class="card">Label not found. <button class="btn" onclick={() => go("/")}>Home</button></div>
  {:else if doc}
    <PrinterChip />
    <p class="muted">{doc.name} · one label per row. First row must be column names.</p>
    <div class="card stack">
      <label class="field">Paste a list<textarea rows="5" bind:value={text} placeholder={"Patient,Test\nAhmad,FBC\nSiti,Lipid"}></textarea></label>
      <div class="row">
        <button class="btn primary" onclick={read} disabled={!text.trim()}>Read list</button>
        <label class="btn">Open CSV file<input type="file" accept=".csv,.txt,text/csv,text/plain" hidden onchange={onFile} /></label>
      </div>
    </div>

    {#if table}
      {#if !table.rows.length}
        <div class="card">No rows found. Put column names on the first line.</div>
      {:else}
        <div class="card stack">
          <strong>Match columns to fields</strong>
          {#each fields as f (f.key)}
            <div class="maprow">
              <span>{f.label}{f.required ? " *" : ""}</span>
              <select aria-label={`Column for ${f.label}`} value={mapping[f.key] ?? ""} onchange={(e) => (mapping = { ...mapping, [f.key]: (e.currentTarget as HTMLSelectElement).value || null })}>
                <option value="">— same for all —</option>
                {#each table.headers as h}<option value={h}>{h}</option>{/each}
              </select>
              {#if !mapping[f.key]}
                {#if f.type === "date" && f.derive}
                  <span class="muted small">auto</span>
                {:else}
                  <input aria-label={`Value for ${f.label}`} type={f.type === "date" ? "date" : "text"} value={fixed[f.key] ?? ""} placeholder={f.default ?? ""} oninput={(e) => (fixed = { ...fixed, [f.key]: (e.currentTarget as HTMLInputElement).value })} />
                {/if}
              {/if}
            </div>
          {/each}
        </div>

        <div class="card stack">
          <strong>{good.length} of {checked.length} rows ready</strong>
          {#each checked.filter((r) => r.missing.length) as r}<div class="bad">Row {r.rowNumber}: missing {r.missing.join(", ")}</div>{/each}
          {#each excludedRender as m}<div class="bad">{m}</div>{/each}
          <div class="tablewrap">
            <table>
              <thead><tr><th>#</th>{#each fields.slice(0, 4) as f}<th>{f.label}</th>{/each}</tr></thead>
              <tbody>
                {#each checked.slice(0, 50) as r}
                  <tr class:skip={r.missing.length}><td>{r.missing.length ? "⚠" : "✓"} {r.rowNumber}</td>{#each fields.slice(0, 4) as f}<td>{r.resolved[f.key] ?? ""}</td>{/each}</tr>
                {/each}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card opts">
          <label class="field">Copies per row<input type="number" min="1" max="99" bind:value={copies} /></label>
          <label class="field">Darkness<input type="range" min={$st.densityRange[0]} max={$st.densityRange[1]} bind:value={density} /></label>
        </div>

        {#if failed}
          <div class="error" role="alert">
            <div>Stopped at {failed.label}: {failed.message}</div>
            <div class="small">{failed.printedBefore}</div>
            <button class="btn" onclick={() => run(pending)}>Resume from {failed.label}</button>
          </div>
        {/if}
      {/if}
    {/if}
  {:else}
    <p class="muted">Loading…</p>
  {/if}
</main>

{#if table && good.length}
  <footer class="printbar">
    {#if busy}<div class="muted small">{busy}</div>{/if}
    {#if $st.status !== "connected"}<div class="warn small">Connect the printer to print</div>{/if}
    <button class="printbtn" disabled={!!busy || $st.status !== "connected"} onclick={printAll}>Print {total} labels</button>
  </footer>
{/if}

<style>
  .back { border: 0; background: transparent; color: white; font-size: 22px; width: 36px; }
  .page { display: grid; gap: 14px; padding-bottom: 150px; }
  .stack { display: grid; gap: 10px; }
  .maprow { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; align-items: center; font-size: 14px; }
  .maprow select, .maprow input { padding: 8px; border: 1px solid var(--line); border-radius: 8px; font-size: 15px; min-width: 0; }
  .maprow input { grid-column: 2; }
  .bad { background: #fff7ed; color: #9a3412; padding: 6px 10px; border-radius: 8px; font-size: 14px; }
  .tablewrap { overflow-x: auto; }
  table { border-collapse: collapse; font-size: 13px; width: 100%; }
  th, td { text-align: left; padding: 6px; border-bottom: 1px solid var(--line); white-space: nowrap; }
  tr.skip { color: #b45309; }
  .opts { display: grid; grid-template-columns: 140px 1fr; gap: 12px; align-items: end; }
  .opts input[type="range"] { padding: 0; border: 0; accent-color: var(--brand); }
  .error { background: #fee2e2; color: #991b1b; padding: 12px; border-radius: 12px; font-weight: 600; display: grid; gap: 8px; }
  .small { font-size: 13px; }
  .warn { color: #b45309; }
  .printbar { position: fixed; left: 0; right: 0; bottom: 0; background: white; border-top: 1px solid var(--line); padding: 10px 16px calc(10px + env(safe-area-inset-bottom)); display: grid; gap: 6px; z-index: 20; }
  .printbtn { border: 0; border-radius: 14px; padding: 16px; font-size: 17px; font-weight: 800; background: var(--brand); color: white; }
  .printbtn:disabled { background: #94a3b8; }
</style>
