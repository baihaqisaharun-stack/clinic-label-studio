import type * as fabric from "fabric";
import type { LabelElement } from "../doc/model";

const r2 = (n: number) => Math.round(n * 100) / 100;
const norm = (a: number) => r2(((a % 360) + 360) % 360);

/** Read a moved/scaled/rotated fabric object back into model coordinates (mm). */
export function objectToPatch(obj: fabric.FabricObject, el: LabelElement, scale: number): Pick<LabelElement, "x" | "y" | "w" | "h" | "rotation"> {
  const base = ((obj as unknown as { data?: { sx?: number; sy?: number } }).data ?? {}) as { sx?: number; sy?: number };
  const fx = (obj.scaleX ?? 1) / (base.sx ?? 1);
  const fy = (obj.scaleY ?? 1) / (base.sy ?? 1);
  const vertical = el.type === "text" && el.vertical;
  const w = vertical ? el.w * fy : el.w * fx;
  const h = vertical ? el.h * fx : el.h * fy;
  const cx = (obj.left ?? 0) / scale;
  const cy = (obj.top ?? 0) / scale;
  return { x: r2(cx - w / 2), y: r2(cy - h / 2), w: r2(w), h: r2(h), rotation: norm((obj.angle ?? 0) - (vertical ? 90 : 0)) };
}
