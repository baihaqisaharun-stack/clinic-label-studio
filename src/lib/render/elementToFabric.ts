import * as fabric from "fabric";
import QRCode from "qrcode";
import JsBarcode from "jsbarcode";
import type { FillStyle, InkColor, LabelElement } from "../doc/model";
import { fillText, type ClinicProfile } from "../doc/fields";
import { ditherToMono } from "../print/rasterize";
import { checkFixed, fitText } from "./autofit";
import iconData from "./iconData.json";

export type RenderWarningKind = "text-overflow" | "out-of-bounds" | "over-width" | "missing-image" | "invalid-code";
export interface RenderWarning {
  kind: RenderWarningKind;
  elementId?: string;
  message: string;
}
/** Warnings that must stop a print. */
export const BLOCKING: RenderWarningKind[] = ["text-overflow", "invalid-code"];

export const ICON_NAMES = Object.keys(iconData as Record<string, unknown>).sort();
export const INK: Record<InkColor, string> = { black: "#000000", red: "#ff0000" };
const INVERT_PAD_MM = 0.6;

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

function shadePattern(fill: FillStyle, color: string): fabric.Pattern | string {
  if (fill === "none") return "transparent";
  if (fill === "solid") return color;
  const tile = makeCanvas(2, 2);
  const g = tile.getContext("2d")!;
  g.fillStyle = color;
  g.fillRect(0, 0, 1, 1);
  if (fill === "shade50") g.fillRect(1, 1, 1, 1);
  return new fabric.Pattern({ source: tile, repeat: "repeat" });
}

const IMAGE_TIMEOUT_MS = 5000;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const timer = setTimeout(() => reject(new Error("image load timed out")), IMAGE_TIMEOUT_MS);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      reject(new Error("image failed to load"));
    };
    img.src = src;
  });
}

/** Paint a black/white buffer in the given ink onto a fresh canvas. */
function inkCanvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, color: string, dither?: "floyd" | "threshold", invert = false): HTMLCanvasElement {
  const c = makeCanvas(w, h);
  const g = c.getContext("2d")!;
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, c.width, c.height);
  draw(g);
  if (dither) {
    const src = g.getImageData(0, 0, c.width, c.height);
    const mono = ditherToMono(src, dither, invert);
    const out = g.createImageData(c.width, c.height);
    const [r, gg, b] = color === INK.red ? [255, 0, 0] : [0, 0, 0];
    for (let i = 0; i < mono.data.length; i += 4) {
      const dark = mono.data[i] === 0;
      out.data[i] = dark ? r : 255;
      out.data[i + 1] = dark ? gg : 255;
      out.data[i + 2] = dark ? b : 255;
      out.data[i + 3] = dark ? 255 : 0;
    }
    g.clearRect(0, 0, c.width, c.height);
    g.putImageData(out, 0, 0);
  }
  return c;
}

interface Built {
  obj: fabric.FabricObject | null;
  warnings: RenderWarning[];
}

/**
 * Turn one model element into a fabric object positioned on a canvas scaled at `scale` px per mm.
 * Objects use centre origin so rotation matches the model (rotation about the box centre).
 */
export async function elementToFabric(el: LabelElement, scale: number, values: Record<string, string>, profile: ClinicProfile): Promise<Built> {
  const color = INK[el.color];
  const bw = el.w * scale;
  const bh = el.h * scale;
  const place = { left: (el.x + el.w / 2) * scale, top: (el.y + el.h / 2) * scale, originX: "center" as const, originY: "center" as const, angle: el.rotation };
  const warnings: RenderWarning[] = [];
  const tag = (obj: fabric.FabricObject | null): Built => {
    if (obj) (obj as fabric.FabricObject & { data?: unknown }).set({ data: { id: el.id } } as never);
    return { obj, warnings };
  };

  switch (el.type) {
    case "text": {
      const text = fillText(el.text, values);
      const boxW = el.vertical ? el.h : el.w;
      const boxH = el.vertical ? el.w : el.h;
      const pad = el.inverted ? INVERT_PAD_MM : 0;
      const tb = new fabric.Textbox(text, {
        fontFamily: el.fontFamily,
        fontWeight: el.bold ? "bold" : "normal",
        fontStyle: el.italic ? "italic" : "normal",
        textAlign: el.align,
        lineHeight: el.lineHeight,
        fill: el.inverted ? "#ffffff" : color,
        originX: "center",
        originY: "center",
        left: 0,
        top: 0,
        splitByGrapheme: false,
      });
      const innerW = Math.max(0.5, boxW - 2 * pad);
      const innerH = Math.max(0.5, boxH - 2 * pad);
      const ok = text.trim() === "" ? true : el.autoFit ? !fitText(tb, innerW, innerH, scale, el.fontSizePt).overflow : checkFixed(tb, innerW, innerH, scale, el.fontSizePt);
      if (!ok) warnings.push({ kind: "text-overflow", elementId: el.id, message: `Text doesn't fit: ${el.name}` });
      const frame = new fabric.Rect({ width: boxW * scale, height: boxH * scale, originX: "center", originY: "center", left: 0, top: 0, fill: el.inverted ? color : "transparent", strokeWidth: 0 });
      const group = new fabric.Group([frame, tb], { ...place, angle: el.rotation + (el.vertical ? 90 : 0) });
      return tag(group);
    }
    case "rect": {
      const sw = el.strokeMm * scale;
      return tag(
        new fabric.Rect({ ...place, width: Math.max(1, bw - sw), height: Math.max(1, bh - sw), rx: el.radiusMm * scale, ry: el.radiusMm * scale, stroke: sw > 0 ? color : undefined, strokeWidth: sw, fill: shadePattern(el.fill, color) as never }),
      );
    }
    case "ellipse": {
      const sw = el.strokeMm * scale;
      return tag(new fabric.Ellipse({ ...place, rx: Math.max(0.5, (bw - sw) / 2), ry: Math.max(0.5, (bh - sw) / 2), stroke: sw > 0 ? color : undefined, strokeWidth: sw, fill: shadePattern(el.fill, color) as never }));
    }
    case "line": {
      const sw = Math.max(1, el.strokeMm * scale);
      return tag(new fabric.Line([0, 0, bw, bh], { ...place, stroke: color, strokeWidth: sw, strokeLineCap: "butt" }));
    }
    case "image": {
      const src = el.src === "profile:logo" ? profile.logo : el.src;
      if (!src) {
        warnings.push({ kind: "missing-image", elementId: el.id, message: `No image for ${el.name}` });
        return tag(null);
      }
      try {
        const img = await loadImage(src);
        const k = Math.min(bw / img.width, bh / img.height);
        const dw = img.width * k;
        const dh = img.height * k;
        const c = inkCanvas(bw, bh, (g) => g.drawImage(img, (bw - dw) / 2, (bh - dh) / 2, dw, dh), color, el.dither, el.invert);
        return tag(new fabric.FabricImage(c, { ...place }));
      } catch {
        warnings.push({ kind: "missing-image", elementId: el.id, message: `Image could not be loaded: ${el.name}` });
        return tag(null);
      }
    }
    case "qr": {
      const data = fillText(el.data, values);
      if (!data.trim()) return tag(null);
      let qr: ReturnType<typeof QRCode.create>;
      try {
        qr = QRCode.create(data, { errorCorrectionLevel: el.ecc });
      } catch {
        warnings.push({ kind: "invalid-code", elementId: el.id, message: `QR content too long: ${el.name}` });
        return tag(null);
      }
      const n = qr.modules.size + 2; // 1-module quiet zone each side
      const side = Math.min(bw, bh);
      const m = Math.max(1, Math.floor(side / n));
      const c = inkCanvas(bw, bh, (g) => {
        g.fillStyle = color;
        const ox = Math.floor((bw - m * n) / 2) + m;
        const oy = Math.floor((bh - m * n) / 2) + m;
        for (let r = 0; r < qr.modules.size; r++) for (let col = 0; col < qr.modules.size; col++) if (qr.modules.get(r, col)) g.fillRect(ox + col * m, oy + r * m, m, m);
      }, color);
      if (m * n > side + 0.5) warnings.push({ kind: "invalid-code", elementId: el.id, message: `QR code too small to print clearly: ${el.name}` });
      return tag(new fabric.FabricImage(c, { ...place }));
    }
    case "barcode": {
      const data = fillText(el.data, values);
      if (!data.trim()) return tag(null);
      try {
        const probe = makeCanvas(10, 10);
        JsBarcode(probe, data, { format: el.format, width: 1, height: 10, margin: 0, displayValue: false });
        const modules = probe.width;
        const mw = Math.max(1, Math.floor(bw / modules));
        const textH = el.showText ? Math.min(bh * 0.3, 3 * scale) : 0;
        const bars = makeCanvas(modules * mw, Math.max(1, bh - textH));
        JsBarcode(bars, data, { format: el.format, width: mw, height: Math.max(1, bh - textH), margin: 0, displayValue: el.showText, fontSize: Math.max(8, textH * 0.8), textMargin: 0, lineColor: color, background: "#ffffff" });
        const c = inkCanvas(bw, bh, (g) => g.drawImage(bars, Math.floor((bw - bars.width) / 2), Math.floor((bh - bars.height) / 2)), color);
        if (modules > bw) warnings.push({ kind: "invalid-code", elementId: el.id, message: `Barcode too wide for its box: ${el.name}` });
        return tag(new fabric.FabricImage(c, { ...place }));
      } catch {
        warnings.push({ kind: "invalid-code", elementId: el.id, message: `Invalid ${el.format} barcode: ${el.name}` });
        return tag(null);
      }
    }
    case "icon": {
      const nodes = (iconData as Record<string, [string, Record<string, string>][]>)[el.icon];
      if (!nodes) return tag(null);
      const body = nodes.map(([t, a]) => `<${t} ${Object.entries(a).map(([k, v]) => `${k}="${v}"`).join(" ")}/>`).join("");
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
      const { objects, options } = await fabric.loadSVGFromString(svg);
      const g = fabric.util.groupSVGElements(objects.filter(Boolean) as fabric.FabricObject[], options);
      const k = Math.min(bw / 24, bh / 24);
      g.set({ ...place, scaleX: k, scaleY: k });
      return tag(g);
    }
    case "dosetable": {
      const text = el.rows.map((r) => `${r.dose} = ${r.units}`).join("\n");
      const tb = new fabric.Textbox(text, { fontFamily: "Roboto Condensed", fill: color, textAlign: "left", originX: "center", originY: "center", left: 0, top: 0, lineHeight: 1.05 });
      if (fitText(tb, el.w, el.h, scale, el.fontSizePt).overflow) warnings.push({ kind: "text-overflow", elementId: el.id, message: `Dose table doesn't fit: ${el.name}` });
      const frame = new fabric.Rect({ width: bw, height: bh, originX: "center", originY: "center", left: 0, top: 0, fill: "transparent", strokeWidth: 0 });
      return tag(new fabric.Group([frame, tb], { ...place }));
    }
  }
}

/** Extents of a rotated element box, in mm. */
export function elementBounds(el: { x: number; y: number; w: number; h: number; rotation: number }) {
  const a = (el.rotation * Math.PI) / 180;
  const cx = el.x + el.w / 2;
  const cy = el.y + el.h / 2;
  const hw = Math.abs((el.w / 2) * Math.cos(a)) + Math.abs((el.h / 2) * Math.sin(a));
  const hh = Math.abs((el.w / 2) * Math.sin(a)) + Math.abs((el.h / 2) * Math.cos(a));
  return { left: cx - hw, right: cx + hw, top: cy - hh, bottom: cy + hh };
}
