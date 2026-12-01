<script lang="ts">
  import type { LabelElement, FillStyle } from "../../lib/doc/model";
  import { FONT_FAMILIES } from "../../lib/doc/model";
  import { doseTable } from "../../lib/calc/reconstitution";

  type Action = "duplicate" | "delete" | "forward" | "back" | "done" | "pickIcon";
  let {
    el,
    colorMode,
    fieldKeys,
    onchange,
    onaction,
  }: {
    el: LabelElement;
    colorMode: "mono" | "redblack";
    fieldKeys: string[];
    onchange: (patch: Partial<LabelElement>) => void;
    onaction: (a: Action) => void;
  } = $props();

  const num = (e: Event) => Number((e.currentTarget as HTMLInputElement).value);
  const str = (e: Event) => (e.currentTarget as HTMLInputElement).value;
  const fills: { v: FillStyle; label: string }[] = [
    { v: "none", label: "None" },
    { v: "solid", label: "Solid" },
    { v: "shade25", label: "Light dots" },
    { v: "shade50", label: "Dark dots" },
  ];

  let calcMg = $state(10);
  let calcMl = $state(2);
  let calcDoses = $state("1, 1.5, 2");

  function insertField(key: string) {
    if (el.type === "text") onchange({ text: `${el.text}{${key}}` } as Partial<LabelElement>);
    if (el.type === "qr" || el.type === "barcode") onchange({ data: `${el.data}{${key}}` } as Partial<LabelElement>);
  }

  async function pickImage(e: Event) {
    const f = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!f) return;
    const { readImageFile } = await import("../../lib/editor/images");
    onchange({ src: await readImageFile(f) } as Partial<LabelElement>);
  }
</script>

<div class="props">
  <div class="title row">
    <strong>{el.name}</strong>
    <span class="spacer"></span>
    <button class="btn" onclick={() => onaction("done")}>Done</button>
  </div>

  {#if el.type === "text"}
    <label class="field">Text <textarea rows="2" value={el.text} onchange={(e) => onchange({ text: str(e) } as Partial<LabelElement>)}></textarea></label>
    {#if fieldKeys.length}
      <div class="chips"><span class="muted">Insert field:</span>{#each fieldKeys as k}<button class="chip" onclick={() => insertField(k)}>{k}</button>{/each}</div>
    {/if}
    <div class="row wrap">
      <label class="field grow">Font
        <select value={el.fontFamily} onchange={(e) => onchange({ fontFamily: str(e) } as Partial<LabelElement>)}>
          {#each FONT_FAMILIES as f}<option value={f}>{f}</option>{/each}
        </select>
      </label>
      <label class="field small">{el.autoFit ? "Max pt" : "Size pt"}<input type="number" min="5" max="72" step="0.5" value={el.fontSizePt} onchange={(e) => onchange({ fontSizePt: num(e) } as Partial<LabelElement>)} /></label>
    </div>
    <div class="toggles">
      <button class:on={el.bold} aria-pressed={el.bold} onclick={() => onchange({ bold: !el.bold } as Partial<LabelElement>)}><b>B</b></button>
      <button class:on={el.italic} aria-pressed={el.italic} onclick={() => onchange({ italic: !el.italic } as Partial<LabelElement>)}><i>I</i></button>
      {#each ["left", "center", "right"] as a}
        <button class:on={el.align === a} aria-label={`Align ${a}`} onclick={() => onchange({ align: a } as Partial<LabelElement>)}>{a === "left" ? "⇤" : a === "center" ? "↔" : "⇥"}</button>
      {/each}
    </div>
    <div class="toggles">
      <button class:on={el.autoFit} aria-pressed={el.autoFit} onclick={() => onchange({ autoFit: !el.autoFit } as Partial<LabelElement>)}>Auto-fit</button>
      <button class:on={el.inverted} aria-pressed={el.inverted} onclick={() => onchange({ inverted: !el.inverted } as Partial<LabelElement>)}>White on black</button>
      <button class:on={el.vertical} aria-pressed={el.vertical} onclick={() => onchange({ vertical: !el.vertical } as Partial<LabelElement>)}>Vertical</button>
    </div>
  {:else if el.type === "rect" || el.type === "ellipse"}
    <div class="toggles">{#each fills as f}<button class:on={el.fill === f.v} onclick={() => onchange({ fill: f.v } as Partial<LabelElement>)}>{f.label}</button>{/each}</div>
    <div class="row">
      <label class="field grow">Border (mm)<input type="number" min="0" max="3" step="0.1" value={el.strokeMm} onchange={(e) => onchange({ strokeMm: num(e) } as Partial<LabelElement>)} /></label>
      {#if el.type === "rect"}<label class="field grow">Corner (mm)<input type="number" min="0" max="10" step="0.5" value={el.radiusMm} onchange={(e) => onchange({ radiusMm: num(e) } as Partial<LabelElement>)} /></label>{/if}
    </div>
  {:else if el.type === "line"}
    <label class="field">Thickness (mm)<input type="number" min="0.1" max="3" step="0.1" value={el.strokeMm} onchange={(e) => onchange({ strokeMm: num(e) } as Partial<LabelElement>)} /></label>
  {:else if el.type === "image"}
    <div class="row wrap">
      <label class="btn filebtn">Choose photo<input type="file" accept="image/*" onchange={pickImage} hidden /></label>
      <button class="btn" onclick={() => onchange({ src: "profile:logo" } as Partial<LabelElement>)}>Use clinic logo</button>
    </div>
    <div class="toggles">
      <button class:on={el.dither === "floyd"} onclick={() => onchange({ dither: "floyd" } as Partial<LabelElement>)}>Photo (dots)</button>
      <button class:on={el.dither === "threshold"} onclick={() => onchange({ dither: "threshold" } as Partial<LabelElement>)}>Logo (sharp)</button>
      <button class:on={el.invert} onclick={() => onchange({ invert: !el.invert } as Partial<LabelElement>)}>Invert</button>
    </div>
  {:else if el.type === "qr" || el.type === "barcode"}
    <label class="field">Content <input value={el.data} onchange={(e) => onchange({ data: str(e) } as Partial<LabelElement>)} /></label>
    {#if fieldKeys.length}
      <div class="chips"><span class="muted">Insert field:</span>{#each fieldKeys as k}<button class="chip" onclick={() => insertField(k)}>{k}</button>{/each}</div>
    {/if}
    {#if el.type === "barcode"}
      <div class="toggles">
        <button class:on={el.format === "CODE128"} onclick={() => onchange({ format: "CODE128" } as Partial<LabelElement>)}>Code 128</button>
        <button class:on={el.format === "EAN13"} onclick={() => onchange({ format: "EAN13" } as Partial<LabelElement>)}>EAN-13</button>
        <button class:on={el.showText} onclick={() => onchange({ showText: !el.showText } as Partial<LabelElement>)}>Show digits</button>
      </div>
    {/if}
  {:else if el.type === "icon"}
    <button class="btn" onclick={() => onaction("pickIcon")}>Change icon ({el.icon})</button>
  {:else if el.type === "dosetable"}
    {#each el.rows as r, i}
      <div class="row">
        <input class="cell" value={r.dose} aria-label={`Dose ${i + 1}`} onchange={(e) => onchange({ rows: el.rows.map((x, j) => (j === i ? { ...x, dose: str(e) } : x)) } as Partial<LabelElement>)} />
        <span>=</span>
        <input class="cell" value={r.units} aria-label={`Units ${i + 1}`} onchange={(e) => onchange({ rows: el.rows.map((x, j) => (j === i ? { ...x, units: str(e) } : x)) } as Partial<LabelElement>)} />
        <button class="btn" aria-label={`Remove row ${i + 1}`} onclick={() => onchange({ rows: el.rows.filter((_, j) => j !== i) } as Partial<LabelElement>)}>✕</button>
      </div>
    {/each}
    <button class="btn" onclick={() => onchange({ rows: [...el.rows, { dose: "", units: "" }] } as Partial<LabelElement>)}>+ Row</button>
    <div class="calc">
      <strong>Fill from calculator</strong>
      <div class="row">
        <label class="field grow">Vial (mg)<input type="number" step="any" bind:value={calcMg} /></label>
        <label class="field grow">Water (mL)<input type="number" step="any" bind:value={calcMl} /></label>
      </div>
      <label class="field">Doses in mg (comma separated)<input bind:value={calcDoses} /></label>
      <button class="btn primary" onclick={() => onchange({ rows: doseTable(+calcMg, +calcMl, calcDoses.split(",").map((s) => Number(s.trim()))) } as Partial<LabelElement>)}>Fill table</button>
    </div>
  {/if}

  <div class="toggles ink">
    <button class:on={el.color === "black"} aria-label="Black ink" onclick={() => onchange({ color: "black" })}>■ Black</button>
    <button class:on={el.color === "red"} aria-label="Red ink" disabled={colorMode !== "redblack"} onclick={() => onchange({ color: "red" })}><span style="color:#dc2626">■</span> Red</button>
  </div>

  <details>
    <summary>Position &amp; size (mm)</summary>
    <div class="row wrap">
      <label class="field small">X<input type="number" step="0.1" value={el.x} onchange={(e) => onchange({ x: num(e) })} /></label>
      <label class="field small">Y<input type="number" step="0.1" value={el.y} onchange={(e) => onchange({ y: num(e) })} /></label>
      <label class="field small">W<input type="number" step="0.1" min="0" value={el.w} onchange={(e) => onchange({ w: num(e) })} /></label>
      <label class="field small">H<input type="number" step="0.1" min="0" value={el.h} onchange={(e) => onchange({ h: num(e) })} /></label>
      <label class="field small">Rotate°<input type="number" step="1" value={el.rotation} onchange={(e) => onchange({ rotation: num(e) })} /></label>
    </div>
    <label class="field">Name<input value={el.name} onchange={(e) => onchange({ name: str(e) })} /></label>
  </details>

  <div class="actions">
    <button class="btn" onclick={() => onaction("duplicate")}>Duplicate</button>
    <button class="btn" aria-label="Bring forward" onclick={() => onaction("forward")}>↑</button>
    <button class="btn" aria-label="Send back" onclick={() => onaction("back")}>↓</button>
    <button class="btn" aria-pressed={el.locked} onclick={() => onchange({ locked: !el.locked })}>{el.locked ? "Unlock" : "Lock"}</button>
    <button class="btn danger" onclick={() => onaction("delete")}>Delete</button>
  </div>
</div>

<style>
  .props { display: grid; gap: 10px; }
  .title { gap: 8px; }
  .spacer { flex: 1; }
  .wrap { flex-wrap: wrap; }
  .grow { flex: 1; min-width: 120px; }
  .small { width: 76px; }
  .toggles { display: flex; gap: 6px; flex-wrap: wrap; }
  .toggles button { border: 1px solid var(--line); background: white; border-radius: 10px; padding: 8px 12px; min-width: 44px; }
  .toggles button.on { border-color: var(--brand); background: var(--brand-soft); color: var(--brand-dark); }
  .toggles button:disabled { opacity: 0.4; }
  .chips { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; font-size: 13px; }
  .chip { border: 1px dashed var(--brand); color: var(--brand-dark); background: white; border-radius: 99px; padding: 4px 10px; font-size: 13px; }
  .cell { flex: 1; min-width: 0; padding: 8px; border: 1px solid var(--line); border-radius: 8px; }
  .calc { display: grid; gap: 8px; background: var(--bg); border-radius: 12px; padding: 10px; }
  .actions { display: flex; gap: 6px; flex-wrap: wrap; }
  .filebtn { display: inline-flex; align-items: center; }
  details summary { cursor: pointer; color: var(--muted); padding: 4px 0; }
</style>
