export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Guide {
  axis: "x" | "y";
  at: number;
}

function best(starts: number[], size: number, targets: number[], tol: number): { pos: number; at: number } | null {
  let found: { pos: number; at: number; d: number } | null = null;
  for (const start of starts) {
    for (const [off] of [[0], [size / 2], [size]]) {
      for (const t of targets) {
        const d = Math.abs(start + off - t);
        if (d <= tol && (!found || d < found.d)) found = { pos: t - off, at: t, d };
      }
    }
  }
  return found ? { pos: found.pos, at: found.at } : null;
}

/** Snap a box's edges/centre to the label's edges/centre and to other boxes (all in mm). */
export function snap(rect: Box, others: Box[], label: { w: number; h: number }, tolMm = 1): { x: number; y: number; guides: Guide[] } {
  const xs = [0, label.w / 2, label.w, ...others.flatMap((o) => [o.x, o.x + o.w / 2, o.x + o.w])];
  const ys = [0, label.h / 2, label.h, ...others.flatMap((o) => [o.y, o.y + o.h / 2, o.y + o.h])];
  const bx = best([rect.x], rect.w, xs, tolMm);
  const by = best([rect.y], rect.h, ys, tolMm);
  const guides: Guide[] = [];
  if (bx) guides.push({ axis: "x", at: bx.at });
  if (by) guides.push({ axis: "y", at: by.at });
  return { x: bx ? bx.pos : rect.x, y: by ? by.pos : rect.y, guides };
}
