import { newElement, type LabelDoc, type LabelElement, type TextEl } from "../doc/model";

/** Canva-style "Text" and "Elements" presets, sized to the current label. */

export interface Preset {
  id: string;
  label: string;
  hint?: string;
}

export const TEXT_PRESETS: Preset[] = [
  { id: "heading", label: "Add a heading" },
  { id: "subheading", label: "Add a subheading" },
  { id: "body", label: "Add body text" },
  { id: "small", label: "Small print" },
  { id: "combo", label: "Heading + subheading" },
  { id: "tag", label: "White on black tag" },
  { id: "vertical", label: "Vertical tag" },
  { id: "price", label: "Price (RM)" },
  { id: "date", label: "Today's date" },
  { id: "expiry", label: "Expiry date (+30 days)" },
];

export const ELEMENT_PRESETS: Preset[] = [
  { id: "rect", label: "Square" },
  { id: "rounded", label: "Rounded box" },
  { id: "circle", label: "Circle" },
  { id: "line", label: "Line" },
  { id: "thickline", label: "Thick line" },
  { id: "frame", label: "Frame" },
  { id: "doubleframe", label: "Double frame" },
  { id: "sidebar", label: "Side bar" },
  { id: "band", label: "Highlight band" },
  { id: "banner", label: "Banner" },
  { id: "warning", label: "Warning banner" },
  { id: "dots", label: "Dotted block" },
  { id: "qr", label: "QR code" },
  { id: "barcode", label: "Barcode" },
];

const r2 = (n: number) => Math.round(n * 100) / 100;

function text(doc: LabelDoc, props: Partial<TextEl>): TextEl {
  const el = newElement("text", { x: 0, y: 0 }) as TextEl;
  const w = props.w ?? doc.widthMm - 4;
  const h = props.h ?? Math.min(doc.heightMm - 2, 6);
  return { ...el, autoFit: true, ...props, w: r2(w), h: r2(h), x: r2(props.x ?? (doc.widthMm - w) / 2), y: r2(props.y ?? (doc.heightMm - h) / 2) };
}

export function textPreset(id: string, doc: LabelDoc): LabelElement[] {
  const W = doc.widthMm;
  const H = doc.heightMm;
  switch (id) {
    case "heading":
      return [text(doc, { text: "Heading", name: "Heading", bold: true, fontSizePt: 18, h: Math.min(H - 2, 8) })];
    case "subheading":
      return [text(doc, { text: "Subheading", name: "Subheading", bold: true, fontSizePt: 12, h: Math.min(H - 2, 5.5) })];
    case "body":
      return [text(doc, { text: "Your text here", name: "Body text", fontSizePt: 10, h: Math.min(H - 2, 5) })];
    case "small":
      return [text(doc, { text: "Small print", name: "Small print", fontFamily: "Roboto Condensed", fontSizePt: 7, h: Math.min(H - 2, 3.4) })];
    case "combo": {
      const top = Math.max(1, H / 2 - 7);
      return [
        text(doc, { text: "Heading", name: "Heading", bold: true, fontSizePt: 18, h: Math.min(8, H / 2), y: top, align: "center" }),
        text(doc, { text: "Subheading", name: "Subheading", fontSizePt: 10, h: Math.min(5, H / 3), y: top + Math.min(8, H / 2) + 0.5, align: "center", fontFamily: "Roboto Condensed" }),
      ];
    }
    case "tag":
      return [text(doc, { text: "TAG", name: "Tag", bold: true, inverted: true, align: "center", fontSizePt: 10, w: Math.min(20, W - 4), h: Math.min(H - 2, 5) })];
    case "vertical": {
      const h = Math.min(H - 2, 20);
      return [text(doc, { text: "5 mg", name: "Vertical tag", bold: true, inverted: true, vertical: true, align: "center", fontSizePt: 14, w: Math.min(8, W - 2), h, x: W - Math.min(8, W - 2) - 1, y: (H - h) / 2 })];
    }
    case "price":
      return [text(doc, { text: "RM 0.00", name: "Price", bold: true, align: "center", fontSizePt: 26, h: Math.min(H - 2, 10) })];
    case "date":
      return [text(doc, { text: "{today}", name: "Date", fontFamily: "Roboto Condensed", fontSizePt: 9, w: Math.min(22, W - 4), h: Math.min(H - 2, 4) })];
    case "expiry":
      return [text(doc, { text: "Exp {today+30}", name: "Expiry", fontFamily: "Roboto Condensed", bold: true, fontSizePt: 9, w: Math.min(28, W - 4), h: Math.min(H - 2, 4) })];
    default:
      return [];
  }
}

function el<T extends LabelElement>(type: T["type"], props: Partial<T>): T {
  return { ...(newElement(type, { x: 0, y: 0 }) as T), ...props } as T;
}

export function elementPreset(id: string, doc: LabelDoc): LabelElement[] {
  const W = doc.widthMm;
  const H = doc.heightMm;
  const cx = (w: number) => r2((W - w) / 2);
  const cy = (h: number) => r2((H - h) / 2);
  const red = doc.colorMode === "redblack" ? "red" : "black";
  switch (id) {
    case "rect":
      return [el("rect", { name: "Square", w: 10, h: 10, x: cx(10), y: cy(10), strokeMm: 0.4, fill: "none" })];
    case "rounded":
      return [el("rect", { name: "Rounded box", w: Math.min(24, W - 4), h: Math.min(12, H - 4), x: cx(Math.min(24, W - 4)), y: cy(Math.min(12, H - 4)), strokeMm: 0.5, radiusMm: 2, fill: "none" })];
    case "circle":
      return [el("ellipse", { name: "Circle", w: 10, h: 10, x: cx(10), y: cy(10), strokeMm: 0.5, fill: "none" })];
    case "line":
      return [el("line", { name: "Line", w: W - 4, h: 0, x: 2, y: r2(H / 2), strokeMm: 0.3 })];
    case "thickline":
      return [el("line", { name: "Thick line", w: W - 4, h: 0, x: 2, y: r2(H / 2), strokeMm: 1 })];
    case "frame":
      return [el("rect", { name: "Frame", x: 1, y: 1, w: W - 2, h: H - 2, strokeMm: 0.5, radiusMm: 1, fill: "none" })];
    case "doubleframe":
      return [
        el("rect", { name: "Outer frame", x: 1, y: 1, w: W - 2, h: H - 2, strokeMm: 0.3, radiusMm: 2, fill: "none" }),
        el("rect", { name: "Inner frame", x: 2, y: 2, w: W - 4, h: H - 4, strokeMm: 0.6, radiusMm: 1.5, fill: "none" }),
      ];
    case "sidebar":
      return [el("rect", { name: "Side bar", x: 0.5, y: 0.5, w: 2, h: H - 1, strokeMm: 0, fill: "solid" })];
    case "band": {
      const w = Math.min(18, W - 4);
      const h = Math.min(5, H - 2);
      return [
        el("rect", { name: "Highlight band", x: cx(w), y: cy(h), w, h, strokeMm: 0, fill: "shade25" }),
        text(doc, { text: "5 mg", name: "Band text", bold: true, fontSizePt: 12, w: w - 0.8, h, x: cx(w) + 0.4, y: cy(h) }),
      ];
    }
    case "banner":
      return [text(doc, { text: "BANNER", name: "Banner", bold: true, inverted: true, align: "center", fontSizePt: 10, x: 1, y: 1, w: W - 2, h: Math.min(5, H - 2) })];
    case "warning":
      return [text(doc, { text: "WARNING", name: "Warning banner", bold: true, inverted: true, align: "center", fontSizePt: 10, x: 1, y: 1, w: W - 2, h: Math.min(5, H - 2), color: red })];
    case "dots":
      return [el("rect", { name: "Dotted block", w: Math.min(20, W - 4), h: Math.min(8, H - 4), x: cx(Math.min(20, W - 4)), y: cy(Math.min(8, H - 4)), strokeMm: 0, fill: "shade50" })];
    case "qr": {
      const s = Math.min(14, H - 2, W - 2);
      return [el("qr", { name: "QR code", w: s, h: s, x: cx(s), y: cy(s), data: "https://example.com" })];
    }
    case "barcode": {
      const w = Math.min(30, W - 4);
      const h = Math.min(8, H - 2);
      return [el("barcode", { name: "Barcode", w, h, x: cx(w), y: cy(h), data: "123456" })];
    }
    default:
      return [];
  }
}
