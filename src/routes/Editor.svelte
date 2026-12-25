<script lang="ts">
  import { onDestroy, onMount, tick } from "svelte";
  import * as fabric from "fabric";
  import { go } from "../router";
  import { getTemplate, saveTemplate } from "../lib/store/db";
  import { profile, settings, showToast } from "../lib/store/app";
  import { getBuiltin } from "../lib/templates/builtin";
  import { newElement, uid, type FieldDef, type LabelDoc, type LabelElement } from "../lib/doc/model";
  import { extractFieldKeys } from "../lib/doc/fields";
  import { fitsRoll } from "../lib/doc/printSize";
  import { elementToFabric, BLOCKING, type RenderWarning } from "../lib/render/elementToFabric";
  import { ensureFonts } from "../lib/render/fonts";
  import { createHistory, type History } from "../lib/editor/history";
  import { snap, type Guide } from "../lib/editor/snap";
  import { objectToPatch } from "../lib/editor/scene";
  import { editorValues } from "../lib/editor/editorValues";
  import { readImageFile } from "../lib/editor/images";
  import { printer } from "../lib/print/instance";
  import { textPreset, elementPreset } from "../lib/editor/presets";
  import ContextToolbar, { type Tool, type ToolAction } from "../components/editor/ContextToolbar.svelte";
  import TextPanel from "../components/editor/TextPanel.svelte";
  import ElementsPanel from "../components/editor/ElementsPanel.svelte";
  import PhotosPanel from "../components/editor/PhotosPanel.svelte";
  import PropertiesPanel from "../components/editor/PropertiesPanel.svelte";
  import SizeSheet from "../components/editor/SizeSheet.svelte";
  import LayersSheet from "../components/editor/LayersSheet.svelte";
  import FieldsPanel from "../components/editor/FieldsPanel.svelte";
  import TemplatesPanel from "../components/editor/TemplatesPanel.svelte";
  import IconPicker from "../components/editor/IconPicker.svelte";
  import Sheet from "../components/Sheet.svelte";

  let { id }: { id: string } = $props();
  const history_replace = (hash: string) => window.history.replaceState(null, "", hash);

  let doc = $state.raw<LabelDoc | null>(null);
  let notFound = $state(false);
  let selectedId = $state<string | null>(null);
  type Tab = "templates" | "text" | "elements" | "photos" | "fields";
  const TABS: { id: Tab; label: string; glyph: string }[] = [
    { id: "templates", label: "Templates", glyph: "▤" },
    { id: "text", label: "Text", glyph: "T" },
    { id: "elements", label: "Elements", glyph: "◇" },
    { id: "photos", label: "Photos", glyph: "▣" },
    { id: "fields", label: "Fields", glyph: "{ }" },
  ];
  let tab = $state<Tab>("text");
  let tool = $state<Tool | null>(null);
  let zoom = $state(1);
  let replaceTarget: string | null = null;
  let liveDirty = false;
  let liveTimer: ReturnType<typeof setTimeout> | undefined;
  let sheet = $state<null | "size" | "layers" | "icon" | "name" | "more">(null);
  let iconTarget = $state<string | null>(null);
  let warnings = $state.raw<RenderWarning[]>([]);
  let guides = $state.raw<Guide[]>([]);
  let canUndo = $state(false);
  let canRedo = $state(false);
  let scale = $state(8);
  let dirty = $state(false);
  let newFieldKey = $state("");
  let fileInput: HTMLInputElement | undefined = $state();

  let wrap: HTMLDivElement | undefined = $state();
  let canvasEl: HTMLCanvasElement | undefined = $state();
  let fc: fabric.Canvas | null = null;
  let history: History<LabelDoc> | null = null;
  let rebuildToken = 0;
  let rebuilding = false;
  let saveTimer: ReturnType<typeof setTimeout> | undefined;

  const detected = printer.detectedLabel;
  const selected = $derived(doc && selectedId ? (doc.elements.find((e) => e.id === selectedId) ?? null) : null);
  const fieldKeys = $derived(doc ? Array.from(new Set([...doc.fields.map((f) => f.key), ...extractFieldKeys(doc)])) : []);
  const blocking = $derived(warnings.filter((w) => BLOCKING.includes(w.kind)));

  onMount(async () => {
    let d = await getTemplate(id);
    if (!d) {
      const builtin = getBuiltin(id);
      if (!builtin) {
        notFound = true;
        return;
      }
      d = await saveTemplate({ ...builtin, id: uid("doc"), builtin: false });
      if (typeof window !== "undefined") history_replace(`#/edit/${d.id}`);
    }
    doc = d;
    history = createHistory(d);
    await tick();
    setupCanvas();
    await rebuild();
  });

  let destroyed = false;
  onDestroy(() => {
    destroyed = true;
    clearTimeout(liveTimer);
    clearTimeout(saveTimer);
    if (doc && dirty) void saveTemplate(doc);
    const c = fc;
    fc = null;
    void c?.dispose();
  });

  function computeScale(d: LabelDoc): number {
    const avail = Math.max(240, (wrap?.clientWidth || 360) - 32);
    return Math.min(24, Math.max(4, avail / d.widthMm)) * zoom;
  }

  function setupCanvas() {
    if (!canvasEl || !doc) return;
    scale = computeScale(doc);
    fc = new fabric.Canvas(canvasEl, { width: doc.widthMm * scale, height: doc.heightMm * scale, backgroundColor: "#ffffff", preserveObjectStacking: true, selection: false });
    fc.on("selection:created", onSelect);
    fc.on("selection:updated", onSelect);
    fc.on("selection:cleared", () => {
      if (!rebuilding) selectedId = null;
    });
    fc.on("object:moving", onMoving);
    fc.on("object:modified", onModified);
    fc.on("mouse:up", () => (guides = []));
    fc.on("mouse:dblclick", () => {
      if (selected?.type === "text") tool = "edit";
    });
  }

  function idOf(o: fabric.FabricObject | undefined): string | undefined {
    return (o as unknown as { data?: { id?: string } } | undefined)?.data?.id;
  }

  function onSelect() {
    const id = idOf(fc?.getActiveObject());
    if (id && id !== selectedId) tool = null;
    if (id) selectedId = id;
  }

  function onMoving(e: { target: fabric.FabricObject }) {
    if (!doc) return;
    const el = doc.elements.find((x) => x.id === idOf(e.target));
    if (!el || el.rotation % 90 !== 0) return;
    const p = objectToPatch(e.target, el, scale);
    const others = doc.elements.filter((x) => x.id !== el.id && !x.hidden).map((x) => ({ x: x.x, y: x.y, w: x.w, h: x.h }));
    const s = snap({ x: p.x, y: p.y, w: p.w, h: p.h }, others, { w: doc.widthMm, h: doc.heightMm }, 6 / scale);
    e.target.set({ left: (s.x + p.w / 2) * scale, top: (s.y + p.h / 2) * scale });
    guides = s.guides;
  }

  function onModified(e: { target: fabric.FabricObject }) {
    if (!doc) return;
    const el = doc.elements.find((x) => x.id === idOf(e.target));
    if (!el) return;
    patchEl(el.id, objectToPatch(e.target, el, scale));
  }

  async function rebuild() {
    if (destroyed || !fc || !doc) return;
    const my = ++rebuildToken;
    const d = doc;
    rebuilding = true;
    await ensureFonts();
    // Work out the zoom first: objects must be built at the same scale the canvas uses.
    const sc = computeScale(d);
    const values = editorValues(d, $profile);
    const objs: fabric.FabricObject[] = [];
    const ws: RenderWarning[] = [];
    for (const el of d.elements) {
      if (el.hidden) continue;
      const b = await elementToFabric(el, sc, values, $profile);
      if (my !== rebuildToken) return;
      ws.push(...b.warnings);
      if (!b.obj) continue;
      b.obj.set({ selectable: !el.locked, evented: !el.locked, hasControls: !el.locked, lockScalingFlip: true, cornerColor: "#0f766e", borderColor: "#0f766e", transparentCorners: false, cornerSize: 14, touchCornerSize: 28 });
      objs.push(b.obj);
    }
    if (my !== rebuildToken || destroyed || !fc) return;
    scale = sc;
    fc.discardActiveObject();
    fc.clear();
    fc.setDimensions({ width: d.widthMm * scale, height: d.heightMm * scale });
    fc.backgroundColor = "#ffffff";
    for (const o of objs) fc.add(o);
    const flagged = new Set(ws.filter((w) => w.elementId && w.kind !== "missing-image").map((w) => w.elementId));
    for (const el of d.elements) {
      if (!flagged.has(el.id) || el.hidden) continue;
      fc.add(new fabric.Rect({ left: (el.x + el.w / 2) * scale, top: (el.y + el.h / 2) * scale, originX: "center", originY: "center", width: el.w * scale, height: el.h * scale, angle: el.rotation, fill: "rgba(220,38,38,0.08)", stroke: "#dc2626", strokeDashArray: [4, 3], strokeWidth: 1.5, selectable: false, evented: false }));
    }
    warnings = ws;
    const keep = selectedId ? fc.getObjects().find((o) => idOf(o) === selectedId) : undefined;
    if (keep) fc.setActiveObject(keep);
    fc.requestRenderAll();
    rebuilding = false;
  }

  function commit(next: LabelDoc, opts: { rebuild?: boolean } = {}) {
    liveDirty = false;
    next = { ...next, updatedAt: new Date().toISOString() };
    doc = next;
    history?.push(next);
    canUndo = !!history?.canUndo();
    canRedo = !!history?.canRedo();
    dirty = true;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => void persist(), 800);
    if (opts.rebuild !== false) void rebuild();
  }

  async function persist(toast = false) {
    if (!doc) return;
    clearTimeout(saveTimer);
    await saveTemplate(doc);
    dirty = false;
    if (toast) showToast("Saved");
  }

  function patchEl(elId: string, patch: Partial<LabelElement>) {
    if (!doc) return;
    commit({ ...doc, elements: doc.elements.map((e) => (e.id === elId ? ({ ...e, ...patch } as LabelElement) : e)) });
  }

  /** Change while typing/dragging a slider: redraw quickly, but record one undo step when the edit ends. */
  function livePatch(elId: string, patch: Partial<LabelElement>) {
    if (!doc) return;
    doc = { ...doc, updatedAt: new Date().toISOString(), elements: doc.elements.map((e) => (e.id === elId ? ({ ...e, ...patch } as LabelElement) : e)) };
    liveDirty = true;
    dirty = true;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => void persist(), 800);
    clearTimeout(liveTimer);
    liveTimer = setTimeout(() => void rebuild(), 120);
  }

  function endLive() {
    if (!liveDirty || !doc) return;
    liveDirty = false;
    history?.push(doc);
    canUndo = !!history?.canUndo();
    canRedo = !!history?.canRedo();
  }

  /** Add preset elements as they come (already sized and placed), select the last one. */
  function addElements(els: LabelElement[]) {
    if (!doc || !els.length) return;
    selectedId = els[els.length - 1].id;
    tool = null;
    commit({ ...doc, elements: [...doc.elements, ...els] });
  }

  function moveTo(elId: string, where: "front" | "back") {
    if (!doc) return;
    const el = doc.elements.find((e) => e.id === elId);
    if (!el) return;
    const rest = doc.elements.filter((e) => e.id !== elId);
    commit({ ...doc, elements: where === "front" ? [...rest, el] : [el, ...rest] });
  }

  function onToolAction(a: ToolAction) {
    if (!doc || !selected) return;
    if (a === "front" || a === "back") moveTo(selected.id, a);
    else if (a === "forward" || a === "backward") moveLayer(selected.id, a === "forward" ? 1 : -1);
    else if (a === "more") sheet = "more";
    else if (a === "replaceImage") {
      replaceTarget = selected.id;
      fileInput?.click();
    } else if (a === "useLogo") {
      if (!$profile.logo) showToast("Add a logo in Settings first");
      else patchEl(selected.id, { src: "profile:logo" } as Partial<LabelElement>);
    } else onPropAction(a === "duplicate" || a === "delete" || a === "done" || a === "pickIcon" ? a : "done");
  }

  function addIcon(name: string) {
    if (!doc) return;
    const s = Math.min(10, doc.heightMm - 2, doc.widthMm - 2);
    const el = newElement("icon", { x: (doc.widthMm - s) / 2, y: (doc.heightMm - s) / 2 });
    if (el.type === "icon") Object.assign(el, { icon: name, w: s, h: s, name: `${name} icon` });
    addElements([el]);
  }

  async function addPhoto(f: File) {
    if (!doc) return;
    try {
      const src = await readImageFile(f);
      const s = Math.min(16, doc.heightMm - 2, doc.widthMm - 2);
      const el = newElement("image", { x: (doc.widthMm - s) / 2, y: (doc.heightMm - s) / 2 });
      if (el.type === "image") Object.assign(el, { src, w: s, h: s });
      addElements([el]);
    } catch {
      showToast("That file isn't an image");
    }
  }

  function addLogo() {
    if (!doc) return;
    if (!$profile.logo) {
      showToast("Add a logo in Settings first");
      return;
    }
    const s = Math.min(14, doc.heightMm - 2, doc.widthMm - 2);
    const el = newElement("image", { x: (doc.widthMm - s) / 2, y: (doc.heightMm - s) / 2 });
    if (el.type === "image") Object.assign(el, { src: "profile:logo", dither: "threshold", w: s, h: s, name: "Clinic logo" });
    addElements([el]);
  }

  function setZoom(z: number) {
    zoom = Math.max(1, Math.min(4, Math.round(z * 4) / 4));
    void rebuild();
  }

  function onKey(e: KeyboardEvent) {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === "z") {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
      return;
    }
    if (mod && e.key.toLowerCase() === "y") {
      e.preventDefault();
      redo();
      return;
    }
    if (!selected || !doc) return;
    const step = e.shiftKey ? 2 : 0.5;
    const moves: Record<string, Partial<LabelElement>> = {
      ArrowLeft: { x: selected.x - step },
      ArrowRight: { x: selected.x + step },
      ArrowUp: { y: selected.y - step },
      ArrowDown: { y: selected.y + step },
    };
    if (moves[e.key]) {
      e.preventDefault();
      patchEl(selected.id, moves[e.key]);
    } else if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      onPropAction("delete");
    } else if (mod && e.key.toLowerCase() === "d") {
      e.preventDefault();
      onPropAction("duplicate");
    } else if (e.key === "Escape") onPropAction("done");
  }

  function addElement(el: LabelElement, extraFields: FieldDef[] = []) {
    if (!doc) return;
    el.w = Math.min(el.w, doc.widthMm - 2);
    el.h = Math.min(el.h, doc.heightMm - 2);
    el.x = Math.max(0, (doc.widthMm - el.w) / 2);
    el.y = Math.max(0, (doc.heightMm - el.h) / 2);
    selectedId = el.id;
    commit({ ...doc, elements: [...doc.elements, el], fields: [...doc.fields, ...extraFields] });
  }

  async function onImageFile(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const f = input.files?.[0];
    input.value = "";
    if (!f) return;
    if (replaceTarget) {
      const target = replaceTarget;
      replaceTarget = null;
      try {
        patchEl(target, { src: await readImageFile(f) } as Partial<LabelElement>);
      } catch {
        showToast("That file isn't an image");
      }
      return;
    }
    await addPhoto(f);
  }

  function onIcon(name: string) {
    sheet = null;
    if (iconTarget) patchEl(iconTarget, { icon: name } as Partial<LabelElement>);
    else addIcon(name);
  }

  function addField(key: string) {
    if (!doc) return;
    const k = key.trim().toLowerCase().replace(/[^a-z0-9_.]+/g, "_").replace(/^_+|_+$/g, "");
    if (!k) return;
    sheet = null;
    const el = newElement("text", { x: 0, y: 0 });
    if (el.type === "text") {
      el.text = `{${k}}`;
      el.name = k;
    }
    const exists = doc.fields.some((f) => f.key === k) || k.startsWith("clinic.") || k.startsWith("today");
    addElement(el, exists ? [] : [{ key: k, label: k.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()), type: "text", required: false }]);
  }

  function onPropAction(a: "duplicate" | "delete" | "forward" | "back" | "done" | "pickIcon") {
    endLive();
    if (!doc || !selected) return;
    const els = [...doc.elements];
    const i = els.findIndex((e) => e.id === selected.id);
    if (a === "done") {
      selectedId = null;
      tool = null;
      fc?.discardActiveObject();
      fc?.requestRenderAll();
    } else if (a === "pickIcon") {
      iconTarget = selected.id;
      sheet = "icon";
    } else if (a === "delete") {
      els.splice(i, 1);
      selectedId = null;
      commit({ ...doc, elements: els });
    } else if (a === "duplicate") {
      const copy = { ...structuredClone(selected), id: newElement(selected.type, { x: 0, y: 0 }).id, x: selected.x + 1, y: selected.y + 1, name: `${selected.name} copy` } as LabelElement;
      els.splice(i + 1, 0, copy);
      selectedId = copy.id;
      commit({ ...doc, elements: els });
    } else moveLayer(selected.id, a === "forward" ? 1 : -1);
  }

  function moveLayer(elId: string, dir: 1 | -1) {
    if (!doc) return;
    const els = [...doc.elements];
    const i = els.findIndex((e) => e.id === elId);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= els.length) return;
    [els[i], els[j]] = [els[j], els[i]];
    commit({ ...doc, elements: els });
  }

  function undo() {
    endLive();
    const s = history?.undo();
    if (!s) return;
    doc = s;
    afterHistory();
  }
  function redo() {
    endLive();
    const s = history?.redo();
    if (!s) return;
    doc = s;
    afterHistory();
  }
  function afterHistory() {
    canUndo = !!history?.canUndo();
    canRedo = !!history?.canRedo();
    if (selectedId && !doc?.elements.some((e) => e.id === selectedId)) selectedId = null;
    dirty = true;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => void persist(), 800);
    void rebuild();
  }

  function applySize(s: { widthMm: number; heightMm: number; colorMode: "mono" | "redblack"; twoUp?: { gapMm: number; flip: boolean } }) {
    if (!doc) return;
    sheet = null;
    const elements = s.colorMode === "mono" ? doc.elements.map((e) => (e.color === "red" ? { ...e, color: "black" as const } : e)) : doc.elements;
    commit({ ...doc, ...s, elements });
  }

  function useTemplate(t: LabelDoc) {
    if (!doc) return;
    if (doc.elements.length && !confirm(`Replace this design with "${t.name}"?`)) return;
    const copy = structuredClone(t);
    selectedId = null;
    commit({ ...copy, id: doc.id, name: doc.name === "Untitled label" ? t.name : doc.name, builtin: false });
    tab = "text";
  }

  async function toPrint() {
    await persist();
    go(`/print/${doc!.id}`);
  }
  async function toBatch() {
    await persist();
    go(`/batch/${doc!.id}`);
  }
  async function close() {
    await persist();
    go("/");
  }
</script>

<svelte:window onkeydown={onKey} />

<div class="editor">
  <header class="ebar">
    <button class="icon" aria-label="Close" onclick={close}>✕</button>
    <button class="icon" aria-label="Undo" disabled={!canUndo} onclick={undo}>↶</button>
    <button class="icon" aria-label="Redo" disabled={!canRedo} onclick={redo}>↷</button>
    <span class="spacer"></span>
    <button class="icon" aria-label="Layers" onclick={() => (sheet = "layers")}>☰</button>
    <button class="icon" aria-label="Rename" onclick={() => (sheet = "name")}>✎</button>
  </header>

  {#if notFound}
    <main class="page"><div class="card">Label not found. <button class="btn" onclick={() => go("/")}>Back home</button></div></main>
  {:else if !doc}
    <main class="page"><p class="muted">Loading…</p></main>
  {:else}
    <div class="sub">
      {#if doc}
        <button class="sizechip" onclick={() => (sheet = "size")}>{doc.widthMm} × {doc.heightMm} mm{doc.twoUp ? " · 2-in-1" : ""}{doc.colorMode === "redblack" ? " · Red+Black" : ""} ▾</button>
        <span class="docname">{doc.name}</span>
      {/if}
    </div>

    {#if doc && $detected && fitsRoll(doc, $detected) === "twoUp"}
      <div class="banner">
        Loaded roll is {$detected.widthMm} × {$detected.heightMm} mm: two of this label fit.
        <button class="btn" onclick={() => doc && applySize({ widthMm: doc.widthMm, heightMm: doc.heightMm, colorMode: doc.colorMode, twoUp: { gapMm: Math.max(0, Math.round(($detected!.heightMm - doc.heightMm * 2) * 2) / 2), flip: false } })}>Make it 2-in-1</button>
      </div>
    {:else if doc && $detected && fitsRoll(doc, $detected) === "no"}
      <div class="banner">
        Loaded roll is {$detected.widthMm} × {$detected.heightMm} mm.
        <button class="btn" onclick={() => doc && applySize({ widthMm: $detected!.widthMm, heightMm: $detected!.heightMm, colorMode: doc.colorMode, twoUp: undefined })}>Use it</button>
      </div>
    {/if}

    <div class="stage" bind:this={wrap}>
      <div class="zoom" role="group" aria-label="Zoom">
        <button aria-label="Zoom out" disabled={zoom <= 1} onclick={() => setZoom(zoom - 0.5)}>−</button>
        <span>{Math.round(zoom * 100)}%</span>
        <button aria-label="Zoom in" disabled={zoom >= 4} onclick={() => setZoom(zoom + 0.5)}>+</button>
        <button aria-label="Fit" disabled={zoom === 1} onclick={() => setZoom(1)}>Fit</button>
      </div>
      <div class="paper">
        <canvas bind:this={canvasEl}></canvas>
        {#if doc}
          <svg class="guides" width={doc.widthMm * scale} height={doc.heightMm * scale}>
            {#each guides as g}
              {#if g.axis === "x"}<line x1={g.at * scale} x2={g.at * scale} y1="0" y2={doc.heightMm * scale} />{:else}<line y1={g.at * scale} y2={g.at * scale} x1="0" x2={doc.widthMm * scale} />{/if}
            {/each}
          </svg>
        {/if}
      </div>
      {#if warnings.length}
        <ul class="warns">
          {#each warnings as w}<li class:block={BLOCKING.includes(w.kind)}>{w.message}</li>{/each}
        </ul>
      {/if}
    </div>

    <section class="panel">
      {#if selected && doc}
        <ContextToolbar el={selected} {doc} {fieldKeys} bind:tool onpatch={(p, live) => (live ? livePatch(selected.id, p) : patchEl(selected.id, p))} onliveend={endLive} onaction={onToolAction} />
      {:else if doc}
        <div class="tabs" role="tablist" aria-label="Add to label">
          {#each TABS as t (t.id)}
            <button role="tab" aria-label={t.label} aria-selected={tab === t.id} class:on={tab === t.id} onclick={() => (tab = t.id)}><span class="tg" aria-hidden="true">{t.glyph}</span>{t.label}</button>
          {/each}
        </div>
        {#if tab === "templates"}
          <TemplatesPanel onpick={useTemplate} widthMm={doc.widthMm} heightMm={doc.heightMm} />
        {:else if tab === "text"}
          <TextPanel onadd={(id) => doc && addElements(textPreset(id, doc))} />
        {:else if tab === "elements"}
          <ElementsPanel onadd={(id) => doc && addElements(elementPreset(id, doc))} onicon={addIcon} />
        {:else if tab === "photos"}
          <PhotosPanel onfile={addPhoto} onlogo={addLogo} hasLogo={!!$profile.logo} />
        {:else}
          <div class="addfield card">
            <strong>Add a fill-in field</strong>
            <p class="muted small">Fields are blanks you fill when printing, like a name or a date.</p>
            <div class="chips">
              {#each [...fieldKeys, "clinic.name", "clinic.phone", "today", "today+28"] as k}<button class="chip" onclick={() => addField(k)}>{k}</button>{/each}
            </div>
            <div class="row">
              <label class="field" style="flex:1"><input placeholder="new field name, e.g. patient" aria-label="New field name" bind:value={newFieldKey} /></label>
              <button class="btn primary" onclick={() => addField(newFieldKey)}>Add</button>
            </div>
          </div>
          <FieldsPanel fields={doc.fields} usedKeys={extractFieldKeys(doc)} onchange={(f) => doc && commit({ ...doc, fields: f }, { rebuild: false })} onbatch={toBatch} />
        {/if}
      {/if}
    </section>

    <footer class="actionbar">
      <button class="act" onclick={() => persist(true)}>Save</button>
      <button class="act primary" onclick={toPrint} title={blocking.length ? blocking[0].message : ""}>Print</button>
    </footer>
  {/if}

  <input type="file" accept="image/*" hidden bind:this={fileInput} onchange={onImageFile} />

  {#if sheet === "size" && doc}
    <SizeSheet widthMm={doc.widthMm} heightMm={doc.heightMm} colorMode={doc.colorMode} twoUp={doc.twoUp} maxPrintWidthMm={$settings.maxPrintWidthMm} onapply={applySize} onclose={() => (sheet = null)} />
  {:else if sheet === "layers" && doc}
    <LayersSheet elements={doc.elements} {selectedId} onselect={(i) => ((selectedId = i), (sheet = null), void rebuild())} onmove={moveLayer} ontoggle={(i, k) => { const e = doc?.elements.find((x) => x.id === i); if (e) patchEl(i, { [k]: !e[k] }); }} onclose={() => (sheet = null)} />
  {:else if sheet === "icon"}
    <IconPicker onpick={onIcon} onclose={() => (sheet = null)} />
  {:else if sheet === "more" && selected && doc}
    <Sheet title="All settings" onclose={() => (sheet = null)}>
      <PropertiesPanel el={selected} colorMode={doc.colorMode} {fieldKeys} onchange={(p) => patchEl(selected.id, p)} onaction={(a) => (a === "done" ? (sheet = null) : onToolAction(a === "back" ? "backward" : a))} />
    </Sheet>
  {:else if sheet === "name" && doc}
    <Sheet title="Label name" onclose={() => (sheet = null)}>
      <label class="field">Name<input value={doc.name} onchange={(e) => doc && commit({ ...doc, name: (e.currentTarget as HTMLInputElement).value || "Untitled label" }, { rebuild: false })} /></label>
      <button class="btn primary" style="margin-top:12px" onclick={() => (sheet = null)}>Done</button>
    </Sheet>
  {/if}
</div>

<style>
  .editor { min-height: 100vh; display: flex; flex-direction: column; background: var(--bg); }
  .ebar { display: flex; align-items: center; gap: 4px; padding: calc(env(safe-area-inset-top) + 8px) 8px 8px; background: white; border-bottom: 1px solid var(--line); position: sticky; top: 0; z-index: 5; }
  .icon { border: 0; background: transparent; width: 44px; height: 44px; border-radius: 50%; font-size: 20px; }
  .icon:disabled { opacity: 0.3; }
  .spacer { flex: 1; }
  .sub { display: flex; align-items: center; gap: 10px; padding: 8px 12px; background: white; }
  .sizechip { border: 1px solid var(--line); background: var(--bg); border-radius: 99px; padding: 6px 12px; font-weight: 600; }
  .docname { color: var(--muted); font-size: 14px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .banner { background: #fef3c7; color: #78350f; padding: 8px 12px; display: flex; align-items: center; gap: 8px; font-size: 14px; }
  .stage { padding: 14px 16px 20px; display: grid; gap: 10px; overflow-x: auto; }
  .zoom { justify-self: end; display: flex; align-items: center; gap: 4px; background: white; border-radius: 99px; padding: 3px; box-shadow: var(--shadow); font-size: 12px; color: var(--muted); }
  .zoom button { border: 0; background: var(--bg); border-radius: 99px; min-width: 32px; height: 30px; font-weight: 700; }
  .zoom button:disabled { opacity: 0.35; }
  .paper { margin: 0 auto; position: relative; box-shadow: 0 2px 12px rgba(15, 23, 42, 0.15); border-radius: 6px; overflow: hidden; background: white; }
  .guides { position: absolute; inset: 0; pointer-events: none; }
  .guides line { stroke: #ec4899; stroke-width: 1; stroke-dasharray: 3 3; }
  .warns { margin: 0; padding: 0; list-style: none; font-size: 13px; display: grid; gap: 4px; width: 100%; max-width: 560px; }
  .warns li { background: #fff7ed; color: #9a3412; padding: 6px 10px; border-radius: 8px; }
  .warns li.block { background: #fee2e2; color: #991b1b; font-weight: 600; }
  .panel { flex: 1; background: #f8fafc; border-radius: 20px 20px 0 0; padding: 14px 16px 96px; box-shadow: 0 -2px 10px rgba(15, 23, 42, 0.05); }
  .tabs { display: flex; gap: 2px; margin-bottom: 14px; }
  .tabs button { flex: 1; border: 0; background: transparent; padding: 6px 2px 8px; font-weight: 600; font-size: 12px; color: var(--muted); border-bottom: 3px solid transparent; display: grid; justify-items: center; gap: 2px; }
  .tabs .tg { font-size: 18px; line-height: 22px; }
  .tabs button.on { color: var(--brand); border-bottom-color: var(--brand); }
  .addfield { display: grid; gap: 8px; margin-bottom: 12px; }
  .small { font-size: 13px; margin: 0; }
  .actionbar { position: fixed; left: 0; right: 0; bottom: 0; display: flex; gap: 10px; padding: 10px 16px calc(10px + env(safe-area-inset-bottom)); background: white; border-top: 1px solid var(--line); z-index: 20; }
  .act { flex: 1; border: 0; border-radius: 14px; padding: 14px; font-weight: 700; font-size: 16px; background: var(--bg); }
  .act.primary { background: var(--brand); color: white; }
  .chips { display: flex; gap: 6px; flex-wrap: wrap; }
  .chip { border: 1px dashed var(--brand); color: var(--brand-dark); background: white; border-radius: 99px; padding: 6px 12px; }
</style>
