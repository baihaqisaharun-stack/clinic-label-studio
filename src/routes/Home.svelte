<script lang="ts">
  import { onMount } from "svelte";
  import { go } from "../router";
  import { deleteTemplate, listHistory, listTemplates, type HistoryEntry } from "../lib/store/db";
  import { settings } from "../lib/store/app";
  import { copyBuiltin, createBlank, duplicate } from "../lib/store/newLabel";
  import type { DocCategory, LabelDoc } from "../lib/doc/model";
  import { BUILTIN_TEMPLATES } from "../lib/templates/builtin";
  import { printer } from "../lib/print/instance";
  import PrinterChip from "../components/PrinterChip.svelte";
  import TemplateCard from "../components/TemplateCard.svelte";
  import BottomNav from "../components/BottomNav.svelte";
  import SizeSheet from "../components/editor/SizeSheet.svelte";

  const st = printer.state;
  const det = printer.detectedLabel;
  let mine = $state.raw<LabelDoc[]>([]);
  let recent = $state.raw<HistoryEntry[]>([]);
  let showNew = $state(false);
  let query = $state("");

  const CATS: { id: "all" | DocCategory; label: string }[] = [
    { id: "all", label: "All" },
    { id: "peptide", label: "Peptide" },
    { id: "medicine", label: "Medicine" },
    { id: "vial", label: "Vial" },
    { id: "lab", label: "Lab" },
    { id: "storage", label: "Storage" },
  ];
  let cat = $state<"all" | DocCategory>("all");
  let fitsOnly = $state(false);
  let fitsTouched = false;
  $effect(() => {
    // Turn on "fits roll" automatically when a roll is detected, unless the user switched it off.
    if (!fitsTouched) fitsOnly = !!$det;
  });
  const fits = (t: LabelDoc) => !!$det && t.widthMm === $det.widthMm && t.heightMm === $det.heightMm;
  const filteredBuiltins = $derived(
    BUILTIN_TEMPLATES.filter((t) => t.name.toLowerCase().includes(query.toLowerCase()))
      .filter((t) => cat === "all" || t.category === cat)
      .filter((t) => !fitsOnly || !$det || fits(t)),
  );
  const filteredMine = $derived(mine.filter((t) => t.name.toLowerCase().includes(query.toLowerCase())));

  async function load() {
    mine = await listTemplates();
    recent = await listHistory(8);
  }
  onMount(load);

  async function editBuiltin(id: string) {
    const c = await copyBuiltin(id);
    go(`/edit/${c.id}`);
  }
  async function remove(d: LabelDoc) {
    if (!confirm(`Delete "${d.name}"?`)) return;
    await deleteTemplate(d.id);
    await load();
  }
  async function dup(d: LabelDoc) {
    await duplicate(d);
    await load();
  }
  async function createNew(s: { widthMm: number; heightMm: number; colorMode: "mono" | "redblack" }) {
    showNew = false;
    const d = await createBlank(s.widthMm, s.heightMm, s.colorMode);
    go(`/edit/${d.id}`);
  }
  const fmt = (iso: string) => new Date(iso).toLocaleString("en-MY", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
  const summary = (h: HistoryEntry) =>
    Object.entries(h.values)
      .filter(([, v]) => v)
      .slice(0, 2)
      .map(([, v]) => v)
      .join(" · ");
</script>

<header class="topbar home">
  <h1>Clinic Label Studio</h1>
</header>

<main class="page">
  {#if $st.status === "unsupported"}
    <div class="banner">Printing uses Bluetooth: open this app in Chrome on Android. You can still design labels here.</div>
  {/if}
  <PrinterChip />

  <div class="quick">
    <button class="qa" onclick={() => (showNew = true)}><span class="ic">＋</span>New label</button>
    <button class="qa" onclick={() => document.getElementById("templates")?.scrollIntoView({ behavior: "smooth" })}><span class="ic t">▤</span>Templates</button>
  </div>

  <input class="search" type="search" placeholder="Search labels" bind:value={query} aria-label="Search labels" />

  <section aria-label="My labels">
    <h2>My labels</h2>
    {#if !filteredMine.length}
      <p class="muted empty">{mine.length ? "No match." : "Labels you make or edit appear here."}</p>
    {:else}
      <div class="grid">
        {#each filteredMine as d (d.id + d.updatedAt)}
          <TemplateCard doc={d} actions={[
            { label: "Print", primary: true, run: () => go(`/print/${d.id}`) },
            { label: "Edit", run: () => go(`/edit/${d.id}`) },
            { label: "Duplicate", run: () => dup(d) },
            { label: "Delete", danger: true, run: () => remove(d) },
          ]} />
        {/each}
      </div>
    {/if}
  </section>

  <section aria-label="Recent prints">
    <h2>Recent prints</h2>
    {#if !recent.length}
      <p class="muted empty">Nothing printed yet.</p>
    {:else}
      <ul class="hist">
        {#each recent as h (h.id)}
          <li>
            <div class="hinfo"><strong>{h.docSnapshot.name}</strong><span class="muted">{fmt(h.printedAt)} · ×{h.copies}{summary(h) ? ` · ${summary(h)}` : ""}</span></div>
            <button class="btn" onclick={() => go(`/print/h:${h.id}`)}>Reprint</button>
          </li>
        {/each}
      </ul>
    {/if}
  </section>

  <section id="templates" aria-label="Start from a template">
    <h2>Start from a template</h2>
    <div class="chips">
      {#if $det}
        <button class="chip fit" class:on={fitsOnly} aria-pressed={fitsOnly} onclick={() => ((fitsTouched = true), (fitsOnly = !fitsOnly))}>✓ Fits roll {$det.widthMm}×{$det.heightMm}</button>
      {/if}
      {#each CATS as c (c.id)}
        <button class="chip" class:on={cat === c.id} aria-pressed={cat === c.id} onclick={() => (cat = c.id)}>{c.label}</button>
      {/each}
    </div>
    {#if !filteredBuiltins.length}
      <p class="muted empty">No template {fitsOnly && $det ? `for a ${$det.widthMm}×${$det.heightMm} roll` : "here"} yet. Tap <strong>New label</strong> to make one{fitsOnly && $det ? " at this size" : ""}, or turn off the filter.</p>
    {/if}
    <div class="grid">
      {#each filteredBuiltins as t (t.id)}
        <TemplateCard doc={t} sample actions={[
          { label: "Print", primary: true, run: () => go(`/print/${t.id}`) },
          { label: "Edit", run: () => editBuiltin(t.id) },
        ]} subtitle={fits(t) ? "fits roll" : ""} />
      {/each}
    </div>
  </section>
</main>

<BottomNav onnew={() => (showNew = true)} />

{#if showNew}
  <SizeSheet widthMm={$det?.widthMm ?? 40} heightMm={$det?.heightMm ?? 30} colorMode="mono" maxPrintWidthMm={$settings.maxPrintWidthMm} onapply={createNew} onclose={() => (showNew = false)} />
{/if}

<style>
  .page { display: grid; gap: 16px; grid-template-columns: minmax(0, 1fr); }
  section { min-width: 0; }
  .banner { background: #fef3c7; color: #78350f; padding: 10px 12px; border-radius: 12px; font-size: 14px; }
  .quick { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .qa { border: 0; background: white; border-radius: var(--radius); box-shadow: var(--shadow); padding: 16px 8px; display: grid; justify-items: center; gap: 8px; font-weight: 700; }
  .ic { width: 52px; height: 52px; border-radius: 16px; background: var(--brand); color: white; display: grid; place-items: center; font-size: 26px; }
  .ic.t { background: #f59e0b; }
  .search { padding: 12px 14px; border-radius: 999px; border: 1px solid var(--line); font-size: 16px; background: white; }
  h2 { font-size: 18px; margin: 4px 0 10px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 12px; }
  .empty { margin: 0 0 10px; font-size: 14px; }
  .chips { display: flex; gap: 6px; overflow-x: auto; padding-bottom: 10px; -webkit-overflow-scrolling: touch; }
  .chip { flex: none; border: 1px solid var(--line); background: white; border-radius: 99px; padding: 8px 14px; font-weight: 600; font-size: 14px; color: var(--muted); }
  .chip.on { background: var(--brand); border-color: var(--brand); color: white; }
  .chip.fit:not(.on) { border-color: var(--brand); color: var(--brand-dark); }
  .hist { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
  .hist li { background: white; border-radius: 12px; padding: 10px 12px; display: flex; align-items: center; gap: 10px; box-shadow: var(--shadow); }
  .hinfo { flex: 1; display: grid; min-width: 0; font-size: 14px; }
  .hinfo .muted { font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
