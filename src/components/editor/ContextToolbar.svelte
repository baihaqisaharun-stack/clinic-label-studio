<script lang="ts">
  import { FONT_FAMILIES, type FillStyle, type LabelDoc, type LabelElement } from "../../lib/doc/model";
  import { alignElement, nudge, type Align } from "../../lib/editor/align";

  export type Tool = "edit" | "font" | "size" | "style" | "effects" | "colour" | "position" | "layer" | "fill" | "border" | "corner" | "content" | "type" | "look";
  export type ToolAction = "duplicate" | "delete" | "front" | "forward" | "backward" | "back" | "done" | "more" | "pickIcon" | "replaceImage" | "useLogo";

  let {
    el,
    doc,
    fieldKeys,
    tool = $bindable<Tool | null>(null),
    onpatch,
    onliveend,
    onaction,
  }: {
    el: LabelElement;
    doc: LabelDoc;
    fieldKeys: string[];
    tool?: Tool | null;
    onpatch: (patch: Partial<LabelElement>, live?: boolean) => void;
    onliveend: () => void;
    onaction: (a: ToolAction) => void;
  } = $props();

  const TYPE_NAME: Record<LabelElement["type"], string> = {
    text: "Text", rect: "Shape", ellipse: "Shape", line: "Line", image: "Image", qr: "QR", barcode: "Barcode", icon: "Icon", dosetable: "Dose table",
  };
  const toolsFor = (t: LabelElement["type"]): { id: Tool | ToolAction; label: string; glyph: string }[] => {
    const own: Record<LabelElement["type"], { id: Tool | ToolAction; label: string; glyph: string }[]> = {
      text: [
        { id: "edit", label: "Edit", glyph: "✎" },
        { id: "font", label: "Font", glyph: "Aa" },
        { id: "size", label: "Size", glyph: "↕" },
        { id: "style", label: "Style", glyph: "B" },
        { id: "effects", label: "Effects", glyph: "◩" },
      ],
      rect: [
        { id: "fill", label: "Fill", glyph: "▨" },
        { id: "border", label: "Border", glyph: "▢" },
        { id: "corner", label: "Corner", glyph: "◜" },
      ],
      ellipse: [
        { id: "fill", label: "Fill", glyph: "▨" },
        { id: "border", label: "Border", glyph: "◯" },
      ],
      line: [{ id: "border", label: "Thickness", glyph: "━" }],
      image: [
        { id: "replaceImage", label: "Replace", glyph: "⇪" },
        { id: "useLogo", label: "Logo", glyph: "◎" },
        { id: "look", label: "Look", glyph: "◐" },
      ],
      qr: [{ id: "content", label: "Content", glyph: "✎" }],
      barcode: [
        { id: "content", label: "Content", glyph: "✎" },
        { id: "type", label: "Type", glyph: "║" },
      ],
      icon: [{ id: "pickIcon", label: "Replace", glyph: "☆" }],
      dosetable: [{ id: "more", label: "Edit rows", glyph: "≡" }],
    };
    return [
      ...own[t],
      { id: "colour", label: "Colour", glyph: "●" },
      { id: "position", label: "Position", glyph: "✥" },
      { id: "layer", label: "Layer", glyph: "❐" },
      { id: "duplicate", label: "Duplicate", glyph: "⧉" },
      { id: "delete", label: "Delete", glyph: "🗑" },
      { id: "more", label: "More", glyph: "⋯" },
    ];
  };
  const ACTIONS = new Set(["duplicate", "delete", "more", "pickIcon", "replaceImage", "useLogo"]);
  const tools = $derived(toolsFor(el.type));

  function tap(id: string) {
    if (ACTIONS.has(id)) {
      onaction(id as ToolAction);
      return;
    }
    tool = tool === id ? null : (id as Tool);
  }

  const num = (e: Event) => Number((e.currentTarget as HTMLInputElement).value);
  const val = (e: Event) => (e.currentTarget as HTMLInputElement).value;
  const align = (how: Align) => onpatch(alignElement(el, doc, how));
  const fills: { v: FillStyle; label: string }[] = [
    { v: "none", label: "None" },
    { v: "solid", label: "Solid" },
    { v: "shade25", label: "Light dots" },
    { v: "shade50", label: "Dark dots" },
  ];
  function insertField(key: string) {
    if (el.type === "text") onpatch({ text: `${el.text}{${key}}` } as Partial<LabelElement>);
    if (el.type === "qr" || el.type === "barcode") onpatch({ data: `${el.data}{${key}}` } as Partial<LabelElement>);
  }
  const step = (d: number) => el.type === "text" && onpatch({ fontSizePt: Math.max(5, Math.min(72, el.fontSizePt + d)) } as Partial<LabelElement>);
</script>

<div class="ctx">
  <div class="bar" role="toolbar" aria-label={`${TYPE_NAME[el.type]} tools`}>
    <button class="done" aria-label="Done" onclick={() => onaction("done")}>✓</button>
    {#each tools as t (t.id)}
      <button class="tb" class:on={tool === t.id} class:danger={t.id === "delete"} aria-label={t.label} aria-pressed={tool === t.id} onclick={() => tap(t.id)}>
        <span class="g">{t.glyph}</span><span class="l">{t.label}</span>
      </button>
    {/each}
    <button class="tb" aria-label={el.locked ? "Unlock" : "Lock"} onclick={() => onpatch({ locked: !el.locked })}><span class="g">{el.locked ? "🔒" : "🔓"}</span><span class="l">{el.locked ? "Unlock" : "Lock"}</span></button>
  </div>

  {#if tool}
    <div class="pane">
      {#if tool === "edit" && el.type === "text"}
        <label class="field">Label text
          <textarea rows="2" value={el.text} oninput={(e) => onpatch({ text: val(e) } as Partial<LabelElement>, true)} onblur={onliveend}></textarea>
        </label>
        {#if fieldKeys.length}
          <div class="chips"><span class="muted">Insert field:</span>{#each fieldKeys as k}<button class="chip" onclick={() => insertField(k)}>{k}</button>{/each}</div>
        {/if}
      {:else if tool === "font" && el.type === "text"}
        <div class="list">
          {#each FONT_FAMILIES as f}
            <button class="opt" class:on={el.fontFamily === f} style={`font-family:'${f}'`} onclick={() => onpatch({ fontFamily: f } as Partial<LabelElement>)}>{f}</button>
          {/each}
        </div>
      {:else if tool === "size" && el.type === "text"}
        <div class="row">
          <button class="sq" aria-label="Smaller text" onclick={() => step(-1)}>−</button>
          <input class="sizein" type="number" min="5" max="72" step="0.5" aria-label="Text size (pt)" value={el.fontSizePt} onchange={(e) => onpatch({ fontSizePt: num(e) } as Partial<LabelElement>)} />
          <button class="sq" aria-label="Bigger text" onclick={() => step(1)}>+</button>
          <button class="opt" class:on={el.autoFit} aria-pressed={el.autoFit} onclick={() => onpatch({ autoFit: !el.autoFit } as Partial<LabelElement>)}>Shrink to fit</button>
        </div>
        <p class="hint">{el.autoFit ? "Size is the largest allowed; long text shrinks to fit the box." : "Fixed size. If it doesn't fit, printing is blocked."}</p>
      {:else if tool === "style" && el.type === "text"}
        <div class="row wrap">
          <button class="sq" class:on={el.bold} aria-label="Bold" aria-pressed={el.bold} onclick={() => onpatch({ bold: !el.bold } as Partial<LabelElement>)}><b>B</b></button>
          <button class="sq" class:on={el.italic} aria-label="Italic" aria-pressed={el.italic} onclick={() => onpatch({ italic: !el.italic } as Partial<LabelElement>)}><i>I</i></button>
          {#each [["left", "⇤", "Text left"], ["center", "↔", "Text centre"], ["right", "⇥", "Text right"]] as [a, g, lab]}
            <button class="sq" class:on={el.align === a} aria-label={lab} onclick={() => onpatch({ align: a } as Partial<LabelElement>)}>{g}</button>
          {/each}
        </div>
      {:else if tool === "effects" && el.type === "text"}
        <div class="row wrap">
          <button class="opt" class:on={!el.inverted && !el.vertical} onclick={() => onpatch({ inverted: false, vertical: false } as Partial<LabelElement>)}>Normal</button>
          <button class="opt" class:on={el.inverted} aria-pressed={el.inverted} onclick={() => onpatch({ inverted: !el.inverted } as Partial<LabelElement>)}><span class="inv">White on black</span></button>
          <button class="opt" class:on={el.vertical} aria-pressed={el.vertical} onclick={() => onpatch({ vertical: !el.vertical } as Partial<LabelElement>)}>Vertical</button>
        </div>
      {:else if tool === "colour"}
        <div class="row">
          <button class="opt" class:on={el.color === "black"} aria-label="Black ink" onclick={() => onpatch({ color: "black" })}>■ Black</button>
          <button class="opt" class:on={el.color === "red"} aria-label="Red ink" disabled={doc.colorMode !== "redblack"} onclick={() => onpatch({ color: "red" })}><span style="color:#dc2626">■</span> Red</button>
        </div>
        {#if doc.colorMode !== "redblack"}<p class="hint">Red needs a two-colour roll: tap the size chip at the top and choose Red + Black.</p>{/if}
      {:else if tool === "position"}
        <div class="grid3">
          <button class="opt" aria-label="Align left" onclick={() => align("left")}>⇤ Left</button>
          <button class="opt" aria-label="Align centre" onclick={() => align("centerH")}>↔ Centre</button>
          <button class="opt" aria-label="Align right" onclick={() => align("right")}>Right ⇥</button>
          <button class="opt" aria-label="Align top" onclick={() => align("top")}>⤒ Top</button>
          <button class="opt" aria-label="Align middle" onclick={() => align("middle")}>↕ Middle</button>
          <button class="opt" aria-label="Align bottom" onclick={() => align("bottom")}>⤓ Bottom</button>
        </div>
        <div class="row wrap">
          <button class="opt" aria-label="Centre on label" onclick={() => align("center")}>⊕ Centre on label</button>
          <button class="opt" aria-label="Rotate 90°" onclick={() => onpatch({ rotation: (el.rotation + 90) % 360 })}>⟳ 90°</button>
        </div>
        <div class="pad">
          <button class="sq" aria-label="Nudge up" onclick={() => onpatch(nudge(el, "up"))}>↑</button>
          <div class="row">
            <button class="sq" aria-label="Nudge left" onclick={() => onpatch(nudge(el, "left"))}>←</button>
            <span class="muted small">0.5 mm</span>
            <button class="sq" aria-label="Nudge right" onclick={() => onpatch(nudge(el, "right"))}>→</button>
          </div>
          <button class="sq" aria-label="Nudge down" onclick={() => onpatch(nudge(el, "down"))}>↓</button>
        </div>
        <div class="row wrap nums">
          {#each [["x", "X"], ["y", "Y"], ["w", "W"], ["h", "H"], ["rotation", "°"]] as [k, lab]}
            <label class="field n">{lab}<input type="number" step="0.1" value={el[k as "x"]} onchange={(e) => onpatch({ [k]: num(e) })} /></label>
          {/each}
        </div>
      {:else if tool === "layer"}
        <div class="row wrap">
          <button class="opt" onclick={() => onaction("front")}>Bring to front</button>
          <button class="opt" onclick={() => onaction("forward")}>Forward</button>
          <button class="opt" onclick={() => onaction("backward")}>Backward</button>
          <button class="opt" onclick={() => onaction("back")}>Send to back</button>
        </div>
      {:else if tool === "fill" && (el.type === "rect" || el.type === "ellipse")}
        <div class="row wrap">{#each fills as f}<button class="opt" class:on={el.fill === f.v} onclick={() => onpatch({ fill: f.v } as Partial<LabelElement>)}>{f.label}</button>{/each}</div>
      {:else if tool === "border" && (el.type === "rect" || el.type === "ellipse" || el.type === "line")}
        <label class="field">Thickness: {el.strokeMm} mm
          <input type="range" min={el.type === "line" ? 0.1 : 0} max="2" step="0.1" value={el.strokeMm} oninput={(e) => onpatch({ strokeMm: num(e) } as Partial<LabelElement>, true)} onchange={onliveend} />
        </label>
      {:else if tool === "corner" && el.type === "rect"}
        <label class="field">Corner: {el.radiusMm} mm
          <input type="range" min="0" max="8" step="0.5" value={el.radiusMm} oninput={(e) => onpatch({ radiusMm: num(e) } as Partial<LabelElement>, true)} onchange={onliveend} />
        </label>
      {:else if tool === "look" && el.type === "image"}
        <div class="row wrap">
          <button class="opt" class:on={el.dither === "floyd"} onclick={() => onpatch({ dither: "floyd" } as Partial<LabelElement>)}>Photo (dots)</button>
          <button class="opt" class:on={el.dither === "threshold"} onclick={() => onpatch({ dither: "threshold" } as Partial<LabelElement>)}>Logo (sharp)</button>
          <button class="opt" class:on={el.invert} onclick={() => onpatch({ invert: !el.invert } as Partial<LabelElement>)}>Invert</button>
        </div>
      {:else if tool === "content" && (el.type === "qr" || el.type === "barcode")}
        <label class="field">{el.type === "qr" ? "Link or text in the QR code" : "Barcode number"}
          <input value={el.data} oninput={(e) => onpatch({ data: val(e) } as Partial<LabelElement>, true)} onblur={onliveend} />
        </label>
        {#if fieldKeys.length}
          <div class="chips"><span class="muted">Insert field:</span>{#each fieldKeys as k}<button class="chip" onclick={() => insertField(k)}>{k}</button>{/each}</div>
        {/if}
      {:else if tool === "type" && el.type === "barcode"}
        <div class="row wrap">
          <button class="opt" class:on={el.format === "CODE128"} onclick={() => onpatch({ format: "CODE128" } as Partial<LabelElement>)}>Code 128</button>
          <button class="opt" class:on={el.format === "EAN13"} onclick={() => onpatch({ format: "EAN13" } as Partial<LabelElement>)}>EAN-13</button>
          <button class="opt" class:on={el.showText} onclick={() => onpatch({ showText: !el.showText } as Partial<LabelElement>)}>Show digits</button>
        </div>
      {/if}
    </div>
  {:else}
    <p class="hint">Drag on the label to move · corners to resize · double-tap text to edit</p>
  {/if}
</div>

<style>
  .ctx { display: grid; gap: 10px; }
  .bar { display: flex; gap: 4px; overflow-x: auto; padding-bottom: 4px; -webkit-overflow-scrolling: touch; scrollbar-width: none; }
  .bar::-webkit-scrollbar { display: none; }
  .tb, .done { flex: none; border: 0; background: transparent; display: grid; justify-items: center; gap: 2px; min-width: 58px; padding: 6px 4px; border-radius: 12px; color: var(--text); }
  .tb .g { font-size: 18px; line-height: 22px; font-weight: 700; }
  .tb .l { font-size: 11px; color: var(--muted); }
  .tb.on { background: var(--brand-soft); }
  .tb.on .l { color: var(--brand-dark); font-weight: 700; }
  .tb.danger .l { color: var(--red); }
  .done { min-width: 44px; background: var(--brand); color: white; font-size: 20px; align-content: center; }
  .pane { background: white; border-radius: 14px; padding: 12px; display: grid; gap: 10px; box-shadow: var(--shadow); }
  .row { display: flex; align-items: center; gap: 6px; }
  .wrap { flex-wrap: wrap; }
  .opt { border: 1px solid var(--line); background: white; border-radius: 10px; padding: 9px 12px; color: var(--text); }
  .opt.on, .sq.on { border-color: var(--brand); background: var(--brand-soft); color: var(--brand-dark); font-weight: 700; }
  .opt:disabled { opacity: 0.4; }
  .sq { width: 44px; height: 44px; border: 1px solid var(--line); background: white; border-radius: 10px; font-size: 18px; }
  .sizein { width: 70px; padding: 10px; border: 1px solid var(--line); border-radius: 10px; font-size: 16px; text-align: center; }
  .list { display: grid; gap: 6px; }
  .list .opt { text-align: left; font-size: 17px; }
  .grid3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
  .pad { display: grid; justify-items: center; gap: 4px; }
  .nums .n { width: 64px; }
  .chips { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; font-size: 13px; }
  .chip { border: 1px dashed var(--brand); color: var(--brand-dark); background: white; border-radius: 99px; padding: 5px 10px; font-size: 13px; }
  .inv { background: #0f172a; color: white; padding: 1px 6px; border-radius: 4px; }
  .hint { margin: 0; font-size: 12px; color: var(--muted); }
  .small { font-size: 12px; }
  input[type="range"] { accent-color: var(--brand); padding: 0; border: 0; }
</style>
