import { newElement, type DocCategory, type ElementType, type FieldDef, type LabelDoc, type LabelElement } from "../doc/model";

/** Helpers for writing built-in templates. Coordinates are mm; keep content inside the 48 mm the B1 Pro prints. */

export type Spec = { type: ElementType } & Record<string, unknown>;

export function build(id: string, name: string, category: DocCategory, widthMm: number, heightMm: number, colorMode: "mono" | "redblack", fields: FieldDef[], specs: Spec[]): LabelDoc {
  const elements = specs.map((s, i) => {
    const el = newElement(s.type, { x: 0, y: 0 });
    return { ...el, ...s, id: `${id}_${i + 1}` } as LabelElement;
  });
  return { id, name, category, widthMm, heightMm, colorMode, elements, fields, updatedAt: "2026-12-01T00:00:00.000Z", builtin: true };
}

export const T = (text: string, x: number, y: number, w: number, h: number, more: Record<string, unknown> = {}): Spec => ({ type: "text", text, x, y, w, h, name: more.name ?? text.replace(/[{}]/g, ""), ...more });
/** Small info line in the condensed face. */
export const S = (text: string, x: number, y: number, w: number, h: number, more: Record<string, unknown> = {}): Spec => T(text, x, y, w, h, { fontFamily: "Roboto Condensed", ...more });
export const R = (x: number, y: number, w: number, h: number, more: Record<string, unknown> = {}): Spec => ({ type: "rect", x, y, w, h, ...more });

/** Field shorthand. */
export const fld = (key: string, label: string, more: Partial<FieldDef> = {}): FieldDef => ({ key, label, type: "text", required: false, ...more });
export const L = (x: number, y: number, w: number, strokeMm = 0.3, more: Record<string, unknown> = {}): Spec => ({ type: "line", x, y, w, h: 0, strokeMm, name: "Line", ...more });
export const I = (icon: string, x: number, y: number, size: number, more: Record<string, unknown> = {}): Spec => ({ type: "icon", icon, x, y, w: size, h: size, name: `${icon} icon`, ...more });
