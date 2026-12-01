import { newDoc, newElement, type LabelDoc, type LabelElement } from "../../src/lib/doc/model";
export const profile = { name: "Klinik Rakiaa", address: "Putra Heights", phone: "03-1234 5678", mmc: "78977" };

export function doc(w: number, h: number, els: Partial<LabelElement>[] & { type: LabelElement["type"] }[], mode: "mono" | "redblack" = "mono"): LabelDoc {
  const d = newDoc(w, h, "test");
  d.colorMode = mode;
  for (const e of els) d.elements.push(Object.assign(newElement(e.type, { x: 0, y: 0 }), e) as LabelElement);
  return d;
}

export function pixels(c: HTMLCanvasElement, box?: { x: number; y: number; w: number; h: number }) {
  const ctx = c.getContext("2d")!;
  const b = box ?? { x: 0, y: 0, w: c.width, h: c.height };
  const data = ctx.getImageData(b.x, b.y, b.w, b.h).data;
  let dark = 0, red = 0, other = 0;
  const seen = new Set<string>();
  for (let i = 0; i < data.length; i += 4) {
    const k = `${data[i]},${data[i + 1]},${data[i + 2]}`;
    seen.add(k);
    if (k === "0,0,0") dark++;
    else if (k === "255,0,0") red++;
    else if (k !== "255,255,255") other++;
  }
  return { dark, red, other, total: data.length / 4, seen };
}

/** mm box → dot box at 300 dpi */
export const dots = (mm: number) => Math.round((mm * 300) / 25.4);
export const boxMm = (x: number, y: number, w: number, h: number) => ({ x: dots(x), y: dots(y), w: dots(w), h: dots(h) });

export function tinyPngDataUrl(): string {
  const c = document.createElement("canvas");
  c.width = 8; c.height = 8;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff"; g.fillRect(0, 0, 8, 8);
  g.fillStyle = "#555"; g.fillRect(0, 0, 4, 8);
  return c.toDataURL("image/png");
}
