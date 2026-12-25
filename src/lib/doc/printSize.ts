import type { LabelDoc } from "./model";

/** Size of what is actually printed: the design, or two of it for a 2-in-1 sticker. */
export function printSize(doc: Pick<LabelDoc, "widthMm" | "heightMm" | "twoUp">): { widthMm: number; heightMm: number } {
  if (!doc.twoUp) return { widthMm: doc.widthMm, heightMm: doc.heightMm };
  return { widthMm: doc.widthMm, heightMm: Math.round((doc.heightMm * 2 + doc.twoUp.gapMm) * 100) / 100 };
}

const near = (a: number, b: number) => Math.abs(a - b) <= 0.6;

/** Whether a design fits a detected roll as it is, would fit as a 2-in-1 sticker, or doesn't fit. */
export function fitsRoll(
  doc: Pick<LabelDoc, "widthMm" | "heightMm" | "twoUp">,
  roll: { widthMm: number; heightMm: number } | null | undefined,
): "exact" | "twoUp" | "no" {
  if (!roll) return "no";
  const p = printSize(doc);
  if (near(p.widthMm, roll.widthMm) && near(p.heightMm, roll.heightMm)) return "exact";
  if (!doc.twoUp && near(doc.widthMm, roll.widthMm) && doc.heightMm * 2 <= roll.heightMm + 0.6 && doc.heightMm * 2 >= roll.heightMm - 5.6) return "twoUp";
  return "no";
}
