export type InkColor = "black" | "red";
export type FontFamily = "Inter" | "Roboto Condensed" | "Noto Sans" | "JetBrains Mono";
export type FillStyle = "none" | "solid" | "shade25" | "shade50";

export const FONT_FAMILIES: FontFamily[] = ["Inter", "Roboto Condensed", "Noto Sans", "JetBrains Mono"];

/** Positions and sizes are in millimetres; rotation in degrees. */
export interface ElementBase {
  id: string;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
  color: InkColor;
  locked: boolean;
  hidden: boolean;
}

export type TextEl = ElementBase & {
  type: "text";
  text: string;
  fontFamily: FontFamily;
  fontSizePt: number;
  bold: boolean;
  italic: boolean;
  align: "left" | "center" | "right";
  autoFit: boolean;
  lineHeight: number;
  vertical: boolean;
  inverted: boolean;
};
export type RectEl = ElementBase & { type: "rect"; strokeMm: number; fill: FillStyle; radiusMm: number };
export type EllipseEl = ElementBase & { type: "ellipse"; strokeMm: number; fill: FillStyle };
export type LineEl = ElementBase & { type: "line"; strokeMm: number };
export type ImageEl = ElementBase & { type: "image"; src: string; dither: "floyd" | "threshold"; invert: boolean };
export type QrEl = ElementBase & { type: "qr"; data: string; ecc: "L" | "M" | "Q" | "H" };
export type BarcodeEl = ElementBase & { type: "barcode"; data: string; format: "CODE128" | "EAN13"; showText: boolean };
export type IconEl = ElementBase & { type: "icon"; icon: string };
export type DoseTableEl = ElementBase & { type: "dosetable"; rows: { dose: string; units: string }[]; fontSizePt: number };

export type LabelElement = TextEl | RectEl | EllipseEl | LineEl | ImageEl | QrEl | BarcodeEl | IconEl | DoseTableEl;
export type ElementType = LabelElement["type"];

export interface FieldDef {
  key: string;
  label: string;
  type: "text" | "number" | "date" | "list";
  required: boolean;
  default?: string;
  listSource?: "drugs";
  derive?: { from: string; addDays: number };
  /** Several lines of text (e.g. a dose table). */
  multiline?: boolean;
}

export type DocCategory =
  | "peptide" | "medicine" | "vial" | "lab" | "signs"
  | "kitchen" | "organise" | "office" | "shipping" | "retail" | "events" | "kids" | "tech" | "qr"
  | "custom";

export interface LabelDoc {
  id: string;
  name: string;
  category: DocCategory;
  widthMm: number;
  heightMm: number;
  colorMode: "mono" | "redblack";
  elements: LabelElement[];
  fields: FieldDef[];
  updatedAt: string;
  builtin?: boolean;
  /** 2-in-1 sticker: the design is printed twice, one below the other. */
  twoUp?: { gapMm: number; flip: boolean };
}

export function uid(prefix = "e"): string {
  const rnd = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID().slice(0, 8) : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${rnd}`;
}

export function newDoc(widthMm: number, heightMm: number, name = "Untitled label"): LabelDoc {
  return {
    id: uid("doc"),
    name,
    category: "custom",
    widthMm,
    heightMm,
    colorMode: "mono",
    elements: [],
    fields: [],
    updatedAt: new Date().toISOString(),
  };
}

const NAMES: Record<ElementType, string> = {
  text: "Text",
  rect: "Rectangle",
  ellipse: "Ellipse",
  line: "Line",
  image: "Image",
  qr: "QR code",
  barcode: "Barcode",
  icon: "Icon",
  dosetable: "Dose table",
};

export function newElement(type: ElementType, at: { x: number; y: number }): LabelElement {
  const base: ElementBase = {
    id: uid(),
    name: NAMES[type],
    x: at.x,
    y: at.y,
    w: 20,
    h: 6,
    rotation: 0,
    color: "black",
    locked: false,
    hidden: false,
  };
  switch (type) {
    case "text":
      return { ...base, type, text: "Text", fontFamily: "Inter", fontSizePt: 10, bold: false, italic: false, align: "left", autoFit: true, lineHeight: 1.1, vertical: false, inverted: false };
    case "rect":
      return { ...base, type, w: 20, h: 10, strokeMm: 0.4, fill: "none", radiusMm: 0 };
    case "ellipse":
      return { ...base, type, w: 10, h: 10, strokeMm: 0.4, fill: "none" };
    case "line":
      return { ...base, type, w: 20, h: 0, strokeMm: 0.4 };
    case "image":
      return { ...base, type, w: 10, h: 10, src: "", dither: "floyd", invert: false };
    case "qr":
      return { ...base, type, w: 10, h: 10, data: "https://", ecc: "M" };
    case "barcode":
      return { ...base, type, w: 24, h: 8, data: "123456", format: "CODE128", showText: false };
    case "icon":
      return { ...base, type, w: 6, h: 6, icon: "pill" };
    case "dosetable":
      return { ...base, type, w: 20, h: 10, fontSizePt: 7, rows: [{ dose: "1 mg", units: "10 units" }] };
  }
}
