import * as fabric from "fabric";
import type { LabelDoc } from "../doc/model";
import type { ClinicProfile } from "../doc/fields";
import { DPI, MM_PER_INCH, mmToDots } from "../label/units";
import { quantize } from "../print/rasterize";
import { elementBounds, elementToFabric, type RenderWarning } from "./elementToFabric";
import { ensureFonts } from "./fonts";

export type { RenderWarning } from "./elementToFabric";
const TOL_MM = 0.05;

export interface RenderOptions {
  maxPrintWidthMm: number;
  profile: ClinicProfile;
  dpi?: number;
}

/** Render a label at print resolution and reduce it to exact printer colours. */
export async function renderLabel(doc: LabelDoc, values: Record<string, string>, opts: RenderOptions): Promise<{ canvas: HTMLCanvasElement; warnings: RenderWarning[] }> {
  await ensureFonts();
  const dpi = opts.dpi ?? DPI;
  const scale = dpi / MM_PER_INCH;
  const printableMm = Math.min(doc.widthMm, opts.maxPrintWidthMm);
  const W = mmToDots(printableMm, dpi);
  const H = mmToDots(doc.heightMm, dpi);
  const warnings: RenderWarning[] = [];

  const cut = Math.max(0, (doc.widthMm - opts.maxPrintWidthMm) / 2);

  const el = document.createElement("canvas");
  const canvas = new fabric.StaticCanvas(el, { width: W, height: H, backgroundColor: "#ffffff", enableRetinaScaling: false, renderOnAddRemove: false, imageSmoothingEnabled: false });
  const offsetPx = ((doc.widthMm - printableMm) / 2) * scale;
  canvas.setViewportTransform([1, 0, 0, 1, -offsetPx, 0]);

  for (const e of doc.elements) {
    if (e.hidden) continue;
    const b = elementBounds(e);
    if (b.left < -TOL_MM || b.top < -TOL_MM || b.right > doc.widthMm + TOL_MM || b.bottom > doc.heightMm + TOL_MM) {
      warnings.push({ kind: "out-of-bounds", elementId: e.id, message: `${e.name} goes past the label edge` });
    } else if (cut > 0 && (b.left < cut - TOL_MM || b.right > doc.widthMm - cut + TOL_MM)) {
      warnings.push({ kind: "over-width", elementId: e.id, message: `${e.name} is in the outer ${+cut.toFixed(1)} mm the printer can't reach (prints ${opts.maxPrintWidthMm} mm of ${doc.widthMm} mm)` });
    }
    const built = await elementToFabric(e, scale, values, opts.profile);
    warnings.push(...built.warnings);
    if (built.obj) canvas.add(built.obj);
  }
  canvas.renderAll();

  const src = (canvas.getElement() as HTMLCanvasElement).getContext("2d")!.getImageData(0, 0, W, H);
  const q = quantize(src, doc.colorMode);
  const out = document.createElement("canvas");
  out.width = W;
  out.height = H;
  const g = out.getContext("2d")!;
  const img = g.createImageData(W, H);
  img.data.set(q.data);
  g.putImageData(img, 0, 0);
  canvas.dispose();
  return { canvas: doc.twoUp ? twoUp(out, doc.twoUp, dpi) : out, warnings };
}

/** 2-in-1 sticker: the single design, then a second copy below it (optionally turned 180°). */
function twoUp(single: HTMLCanvasElement, opt: { gapMm: number; flip: boolean }, dpi: number): HTMLCanvasElement {
  const W = single.width;
  const h = single.height;
  const gap = mmToDots(Math.max(0, opt.gapMm), dpi);
  const out = document.createElement("canvas");
  out.width = W;
  out.height = h * 2 + gap;
  const g = out.getContext("2d")!;
  g.imageSmoothingEnabled = false;
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, out.width, out.height);
  g.drawImage(single, 0, 0);
  if (opt.flip) {
    g.save();
    g.translate(W, h * 2 + gap);
    g.rotate(Math.PI);
    g.drawImage(single, 0, 0);
    g.restore();
  } else g.drawImage(single, 0, h + gap);
  return out;
}
