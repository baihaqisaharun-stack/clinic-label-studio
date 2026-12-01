<script lang="ts">
  export type AddKind = "text" | "time" | "image" | "icon" | "barcode" | "qr" | "rect" | "ellipse" | "line" | "dosetable" | "field";
  let { onadd }: { onadd: (k: AddKind) => void } = $props();
  const items: { k: AddKind; label: string; glyph: string }[] = [
    { k: "text", label: "Text", glyph: "T" },
    { k: "time", label: "Time", glyph: "◷" },
    { k: "field", label: "Field", glyph: "{ }" },
    { k: "image", label: "Image", glyph: "▣" },
    { k: "icon", label: "Icon", glyph: "☺" },
    { k: "qr", label: "QR Code", glyph: "▦" },
    { k: "barcode", label: "Barcode", glyph: "║║" },
    { k: "rect", label: "Shape", glyph: "▭" },
    { k: "ellipse", label: "Circle", glyph: "◯" },
    { k: "line", label: "Line", glyph: "—" },
    { k: "dosetable", label: "Dose table", glyph: "≡" },
  ];
</script>

<div class="grid">
  {#each items as it (it.k)}
    <button class="tile" aria-label={it.label} onclick={() => onadd(it.k)}>
      <span class="g">{it.glyph}</span>
      <span class="l">{it.label}</span>
    </button>
  {/each}
</div>

<style>
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
  .tile { border: 0; background: transparent; display: grid; justify-items: center; gap: 6px; padding: 4px 0; color: var(--text); }
  .g { width: 56px; height: 56px; border-radius: 16px; background: white; box-shadow: var(--shadow); display: grid; place-items: center; font-size: 22px; font-weight: 700; }
  .l { font-size: 12px; color: var(--muted); }
</style>
