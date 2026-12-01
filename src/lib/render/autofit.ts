import type * as fabric from "fabric";

export const MIN_FONT_PT = 5;
const STEP = 0.5;

/** pt → px at `scale` px per mm. */
export const ptToPx = (pt: number, scale: number) => ((pt * 25.4) / 72) * scale;

function fitsAt(tb: fabric.Textbox, pt: number, wPx: number, hPx: number, scale: number): boolean {
  tb.set({ fontSize: ptToPx(pt, scale), width: wPx });
  tb.initDimensions();
  // Textbox grows its width when a single word is wider than the box.
  return tb.height <= hPx + 0.5 && tb.width <= wPx + 0.5;
}

/**
 * Largest size on a 0.5 pt grid between MIN_FONT_PT and maxPt that fits the box.
 * Leaves the textbox at the chosen size.
 */
export function fitText(
  tb: fabric.Textbox,
  boxWmm: number,
  boxHmm: number,
  scale: number,
  maxPt: number,
): { fontSizePt: number; overflow: boolean } {
  const wPx = boxWmm * scale;
  const hPx = boxHmm * scale;
  const top = Math.max(MIN_FONT_PT, maxPt);
  if (fitsAt(tb, top, wPx, hPx, scale)) return { fontSizePt: top, overflow: false };
  let lo = 0; // index on grid from MIN upward
  let hi = Math.round((top - MIN_FONT_PT) / STEP);
  if (!fitsAt(tb, MIN_FONT_PT, wPx, hPx, scale)) return { fontSizePt: MIN_FONT_PT, overflow: true };
  // invariant: lo fits, hi does not
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (fitsAt(tb, MIN_FONT_PT + mid * STEP, wPx, hPx, scale)) lo = mid;
    else hi = mid;
  }
  const pt = MIN_FONT_PT + lo * STEP;
  fitsAt(tb, pt, wPx, hPx, scale);
  return { fontSizePt: pt, overflow: false };
}

/** Check a fixed font size; leaves the textbox at that size. */
export function checkFixed(tb: fabric.Textbox, boxWmm: number, boxHmm: number, scale: number, pt: number): boolean {
  return fitsAt(tb, pt, boxWmm * scale, boxHmm * scale, scale);
}
