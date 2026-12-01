/** Structural ImageData: real ImageData satisfies this. */
export interface PixelBuffer {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

const lum = (r: number, g: number, b: number) => (299 * r + 587 * g + 114 * b) / 1000;

function set(out: Uint8ClampedArray, i: number, r: number, g: number, b: number) {
  out[i] = r;
  out[i + 1] = g;
  out[i + 2] = b;
  out[i + 3] = 255;
}

/** Map every pixel to exactly white, black or (in redblack) red. */
export function quantize(img: PixelBuffer, mode: "mono" | "redblack", threshold = 128): PixelBuffer {
  const src = img.data;
  const out = new Uint8ClampedArray(src.length);
  for (let i = 0; i < src.length; i += 4) {
    const a = src[i + 3];
    if (a === 0) {
      set(out, i, 255, 255, 255);
      continue;
    }
    // Composite over white so semi-transparent edges behave like on paper.
    const k = a / 255;
    const r = src[i] * k + 255 * (1 - k);
    const g = src[i + 1] * k + 255 * (1 - k);
    const b = src[i + 2] * k + 255 * (1 - k);
    if (mode === "redblack" && r >= 128 && g < 128 && b < 128) set(out, i, 255, 0, 0);
    else if (lum(r, g, b) < threshold) set(out, i, 0, 0, 0);
    else set(out, i, 255, 255, 255);
  }
  return { width: img.width, height: img.height, data: out };
}

/** Convert to black/white only, with Floyd–Steinberg error diffusion or a plain threshold. */
export function ditherToMono(img: PixelBuffer, method: "floyd" | "threshold", invert = false): PixelBuffer {
  const { width: w, height: h, data: src } = img;
  const L = new Float32Array(w * h);
  for (let p = 0; p < w * h; p++) {
    const i = p * 4;
    const k = src[i + 3] / 255;
    let v = lum(src[i] * k + 255 * (1 - k), src[i + 1] * k + 255 * (1 - k), src[i + 2] * k + 255 * (1 - k));
    if (invert) v = 255 - v;
    L[p] = v;
  }
  const out = new Uint8ClampedArray(src.length);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      const old = L[p];
      const nv = old < 128 ? 0 : 255;
      set(out, p * 4, nv, nv, nv);
      if (method !== "floyd") continue;
      const err = old - nv;
      if (x + 1 < w) L[p + 1] += (err * 7) / 16;
      if (y + 1 < h) {
        if (x > 0) L[p + w - 1] += (err * 3) / 16;
        L[p + w] += (err * 5) / 16;
        if (x + 1 < w) L[p + w + 1] += err / 16;
      }
    }
  }
  return { width: w, height: h, data: out };
}
