import { quantize, ditherToMono, type PixelBuffer } from "../../src/lib/print/rasterize";

function buf(w: number, h: number, fill: (i: number) => [number, number, number, number]): PixelBuffer {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) data.set(fill(i), i * 4);
  return { width: w, height: h, data };
}
function colours(b: PixelBuffer): Set<string> {
  const s = new Set<string>();
  for (let i = 0; i < b.data.length; i += 4) s.add(`${b.data[i]},${b.data[i + 1]},${b.data[i + 2]},${b.data[i + 3]}`);
  return s;
}
const px = (b: PixelBuffer, i = 0) => [b.data[i * 4], b.data[i * 4 + 1], b.data[i * 4 + 2]];
const WHITE = [255, 255, 255], BLACK = [0, 0, 0], RED = [255, 0, 0];

test("quantize outputs only pure printer colours", () => {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) % 256;
  const src = buf(32, 32, () => [rnd(), rnd(), rnd(), rnd()]);
  const allowedRB = new Set(["255,255,255,255", "0,0,0,255", "255,0,0,255"]);
  for (const c of colours(quantize(src, "redblack"))) expect(allowedRB.has(c)).toBe(true);
  const mono = colours(quantize(src, "mono"));
  expect(mono.has("255,0,0,255")).toBe(false);
  for (const c of mono) expect(["255,255,255,255", "0,0,0,255"]).toContain(c);
});

test("red handling depends on colour mode", () => {
  expect(px(quantize(buf(1, 1, () => [255, 0, 0, 255]), "redblack"))).toEqual(RED);
  expect(px(quantize(buf(1, 1, () => [255, 0, 0, 255]), "mono"))).toEqual(BLACK);
  expect(px(quantize(buf(1, 1, () => [0xc0, 0x30, 0x30, 255]), "redblack"))).toEqual(RED);
});

test("luminance threshold and transparency", () => {
  expect(px(quantize(buf(1, 1, () => [127, 127, 127, 255]), "mono"))).toEqual(BLACK);
  expect(px(quantize(buf(1, 1, () => [128, 128, 128, 255]), "mono"))).toEqual(WHITE);
  expect(px(quantize(buf(1, 1, () => [0, 0, 0, 0]), "mono"))).toEqual(WHITE);
});

test("quantize does not mutate its input", () => {
  const src = buf(1, 1, () => [100, 100, 100, 255]);
  quantize(src, "mono");
  expect(px(src)).toEqual([100, 100, 100]);
});

test("ditherToMono keeps mid-grey near 50% and invert flips it", () => {
  const grey = buf(16, 16, () => [128, 128, 128, 255]);
  const ratio = (b: PixelBuffer) => {
    let dark = 0;
    for (let i = 0; i < b.data.length; i += 4) if (b.data[i] === 0) dark++;
    return dark / (b.width * b.height);
  };
  const d = ditherToMono(grey, "floyd");
  expect(ratio(d)).toBeGreaterThanOrEqual(0.4);
  expect(ratio(d)).toBeLessThanOrEqual(0.6);
  const inv = ditherToMono(buf(16, 16, () => [20, 20, 20, 255]), "threshold", true);
  expect(ratio(inv)).toBe(0);
  for (const c of colours(d)) expect(["255,255,255,255", "0,0,0,255"]).toContain(c);
});
