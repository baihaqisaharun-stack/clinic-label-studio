export const DPI = 300;
export const MM_PER_INCH = 25.4;

export function mmToDots(mm: number, dpi = DPI): number {
  return Math.round((mm * dpi) / MM_PER_INCH);
}

export function ptToDots(pt: number, dpi = DPI): number {
  return (pt / 72) * dpi;
}

export interface LabelPreset {
  id: string;
  widthMm: number;
  heightMm: number;
  label: string;
}

/** Width is across the printhead; height is the feed length. */
export const LABEL_PRESETS: LabelPreset[] = [
  [50, 30],
  [40, 30],
  [40, 20],
  [30, 20],
  [30, 15],
  [25, 15],
  [50, 15],
].map(([w, h]) => ({ id: `${w}x${h}`, widthMm: w, heightMm: h, label: `${w} × ${h} mm` }));

export const SIZE_LIMITS = { minW: 10, maxW: 60, minH: 10, maxH: 200 };

export function validateSize(
  widthMm: number,
  heightMm: number,
  maxPrintWidthMm: number,
): { ok: boolean; errors: string[]; printableWidthMm: number } {
  const errors: string[] = [];
  const { minW, maxW, minH, maxH } = SIZE_LIMITS;
  if (!Number.isFinite(widthMm) || widthMm < minW || widthMm > maxW) errors.push(`Width must be ${minW}–${maxW} mm`);
  if (!Number.isFinite(heightMm) || heightMm < minH || heightMm > maxH) errors.push(`Length must be ${minH}–${maxH} mm`);
  return { ok: errors.length === 0, errors, printableWidthMm: Math.min(widthMm, maxPrintWidthMm) };
}
