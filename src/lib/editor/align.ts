import type { LabelDoc, LabelElement } from "../doc/model";
import { elementBounds } from "../render/elementToFabric";

export type Align = "left" | "centerH" | "right" | "top" | "middle" | "bottom" | "center";
const r2 = (n: number) => Math.round(n * 100) / 100;

/** Position patch that puts the element's (rotated) footprint against an edge or in the centre of the label. */
export function alignElement(el: LabelElement, doc: Pick<LabelDoc, "widthMm" | "heightMm">, how: Align): Partial<LabelElement> {
  const b = elementBounds(el);
  const fw = b.right - b.left;
  const fh = b.bottom - b.top;
  const offX = el.x - b.left; // shift from footprint left to element x
  const offY = el.y - b.top;
  const x = (left: number) => r2(left + offX);
  const y = (top: number) => r2(top + offY);
  switch (how) {
    case "left":
      return { x: x(0) };
    case "right":
      return { x: x(doc.widthMm - fw) };
    case "centerH":
      return { x: x((doc.widthMm - fw) / 2) };
    case "top":
      return { y: y(0) };
    case "bottom":
      return { y: y(doc.heightMm - fh) };
    case "middle":
      return { y: y((doc.heightMm - fh) / 2) };
    case "center":
      return { x: x((doc.widthMm - fw) / 2), y: y((doc.heightMm - fh) / 2) };
  }
}

export function nudge(el: LabelElement, dir: "left" | "right" | "up" | "down", stepMm = 0.5): Partial<LabelElement> {
  if (dir === "left") return { x: r2(el.x - stepMm) };
  if (dir === "right") return { x: r2(el.x + stepMm) };
  if (dir === "up") return { y: r2(el.y - stepMm) };
  return { y: r2(el.y + stepMm) };
}
