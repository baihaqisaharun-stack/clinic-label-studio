import { renderLabel } from "../../src/lib/render/renderLabel";
import { doc, pixels, profile, boxMm, tinyPngDataUrl, dots } from "./helpers";

const opts = { maxPrintWidthMm: 48, profile };

test("canvas size follows printable width at 300 dpi", async () => {
  const a = await renderLabel(doc(40, 30, []), {}, opts);
  expect([a.canvas.width, a.canvas.height]).toEqual([472, 354]);
  expect(a.warnings).toEqual([]);
  const b = await renderLabel(doc(50, 30, []), {}, opts);
  expect([b.canvas.width, b.canvas.height]).toEqual([567, 354]);
  expect(b.warnings).toEqual([]);
});

test("warns over-width only when content sits in the cut-off margin", async () => {
  const inside = await renderLabel(doc(50, 30, [{ type: "rect", x: 1.2, y: 2, w: 47.6, h: 5 }]), {}, opts);
  expect(inside.warnings).toEqual([]);
  const d = doc(50, 30, [{ type: "rect", x: 0.3, y: 2, w: 10, h: 5 }]);
  const edge = await renderLabel(d, {}, opts);
  const w = edge.warnings.filter((x) => x.kind === "over-width");
  expect(w).toHaveLength(1);
  expect(w[0].elementId).toBe(d.elements[0].id);
});

test("output contains only pure printer colours", async () => {
  const els = [
    { type: "text" as const, text: "BPC-157 5mg", x: 1, y: 1, w: 30, h: 8 },
    { type: "rect" as const, x: 2, y: 12, w: 20, h: 10, color: "red" as const, fill: "solid" as const },
    { type: "image" as const, src: tinyPngDataUrl(), x: 25, y: 12, w: 10, h: 10 },
    { type: "qr" as const, data: "hello", x: 28, y: 1, w: 10, h: 10 },
    { type: "icon" as const, icon: "pill", x: 2, y: 23, w: 6, h: 6 },
  ];
  const rbRes = await renderLabel(doc(40, 30, els, "redblack"), {}, opts);
  expect(rbRes.warnings).toEqual([]);
  const rb = pixels(rbRes.canvas);
  expect(rb.other).toBe(0);
  expect(rb.red).toBeGreaterThan(0);
  expect(rb.dark).toBeGreaterThan(0);
  const mono = pixels((await renderLabel(doc(40, 30, els, "mono"), {}, opts)).canvas);
  expect(mono.other).toBe(0);
  expect(mono.red).toBe(0);
});

test("fills placeholders before drawing", async () => {
  const d = doc(40, 20, [{ type: "text", text: "{drug}", x: 1, y: 1, w: 38, h: 10, autoFit: false, fontSizePt: 14 }]);
  const filled = pixels((await renderLabel(d, { drug: "BPC-157" }, opts)).canvas, boxMm(1, 1, 38, 10));
  const empty = pixels((await renderLabel(d, {}, opts)).canvas, boxMm(1, 1, 38, 10));
  expect(filled.dark).toBeGreaterThan(50);
  expect(empty.dark).toBe(0);
});

test("blocks overflow at min size with the element id", async () => {
  const long = "Lorem ipsum dolor sit amet ".repeat(16);
  const d = doc(40, 20, [{ type: "text", text: long, x: 1, y: 1, w: 10, h: 3 }]);
  const r = await renderLabel(d, {}, opts);
  const w = r.warnings.find((x) => x.kind === "text-overflow");
  expect(w?.elementId).toBe(d.elements[0].id);
});

test("fixed-size text that does not fit is also flagged", async () => {
  const d = doc(40, 20, [{ type: "text", text: "A long line that cannot fit", x: 1, y: 1, w: 10, h: 3, autoFit: false, fontSizePt: 20 }]);
  expect((await renderLabel(d, {}, opts)).warnings.map((w) => w.kind)).toContain("text-overflow");
});

test("warns out-of-bounds", async () => {
  const d = doc(40, 20, [{ type: "rect", x: 38, y: 2, w: 10, h: 5 }]);
  const r = await renderLabel(d, {}, opts);
  expect(r.warnings.find((w) => w.kind === "out-of-bounds")?.elementId).toBe(d.elements[0].id);
});

test("hidden elements are skipped", async () => {
  const d = doc(40, 20, [{ type: "rect", x: 0, y: 0, w: 40, h: 20, fill: "solid", hidden: true }]);
  expect(pixels((await renderLabel(d, {}, opts)).canvas).dark).toBe(0);
});

test("shade50 renders as a dot pattern near 50%", async () => {
  const d = doc(40, 20, [{ type: "rect", x: 5, y: 5, w: 20, h: 10, fill: "shade50", strokeMm: 0 }]);
  const p = pixels((await renderLabel(d, {}, opts)).canvas, boxMm(6, 6, 18, 8));
  expect(p.dark / p.total).toBeGreaterThanOrEqual(0.4);
  expect(p.dark / p.total).toBeLessThanOrEqual(0.6);
});

test("inverted text paints a filled box", async () => {
  const d = doc(40, 20, [{ type: "text", text: "100mg", x: 2, y: 2, w: 20, h: 8, inverted: true }]);
  const p = pixels((await renderLabel(d, {}, opts)).canvas, boxMm(2.5, 2.5, 19, 7));
  expect(p.dark / p.total).toBeGreaterThan(0.5);
  expect(p.dark / p.total).toBeLessThan(1);
});

test("dose table and barcode render; invalid barcode is flagged", async () => {
  const d = doc(50, 30, [
    { type: "dosetable", x: 1, y: 1, w: 25, h: 12, rows: [{ dose: "1 mg", units: "20.0 units" }, { dose: "2 mg", units: "40.0 units" }] },
    { type: "barcode", x: 1, y: 16, w: 40, h: 10, data: "ABC-123" },
  ]);
  const r = await renderLabel(d, {}, opts);
  expect(pixels(r.canvas, boxMm(1, 1, 25, 12)).dark).toBeGreaterThan(30);
  expect(pixels(r.canvas, boxMm(1, 16, 40, 10)).dark).toBeGreaterThan(100);
  const bad = doc(40, 20, [{ type: "barcode", x: 1, y: 1, w: 30, h: 10, data: "notdigits", format: "EAN13" }]);
  expect((await renderLabel(bad, {}, opts)).warnings.map((w) => w.kind)).toContain("invalid-code");
});

test("shading stays crisp at fractional positions (peptide band)", async () => {
  for (const [x, y] of [[3, 9.8], [2.8, 5.8], [4, 12]]) {
    const d = doc(40, 20, [{ type: "rect", x, y, w: 15, h: 4, fill: "shade25", strokeMm: 0 }]);
    const p = pixels((await renderLabel(d, {}, opts)).canvas, boxMm(x + 0.5, y + 0.5, 14, 3));
    expect(p.dark / p.total, `${x},${y}`).toBeGreaterThan(0.18);
    expect(p.dark / p.total, `${x},${y}`).toBeLessThan(0.32);
  }
});

describe("2-in-1 stickers", () => {
  const mark = () => doc(30, 15, [{ type: "rect", x: 1, y: 1, w: 5, h: 3, fill: "solid", strokeMm: 0 }]);
  const at = (c: HTMLCanvasElement, xMm: number, yMm: number) => Array.from(c.getContext("2d")!.getImageData(dots(xMm), dots(yMm), 1, 1).data).slice(0, 3);

  test("copy prints the design twice, one below the other", async () => {
    const r = await renderLabel({ ...mark(), twoUp: { gapMm: 0, flip: false } }, {}, opts);
    expect([r.canvas.width, r.canvas.height]).toEqual([354, 354]);
    expect(at(r.canvas, 2, 2)).toEqual([0, 0, 0]);
    expect(at(r.canvas, 2, 17)).toEqual([0, 0, 0]);
    expect(at(r.canvas, 28, 28)).toEqual([255, 255, 255]);
  });

  test("flip turns the second copy upside down", async () => {
    const r = await renderLabel({ ...mark(), twoUp: { gapMm: 0, flip: true } }, {}, opts);
    expect(at(r.canvas, 2, 2)).toEqual([0, 0, 0]);
    expect(at(r.canvas, 2, 17)).toEqual([255, 255, 255]);
    expect(at(r.canvas, 28, 28)).toEqual([0, 0, 0]);
  });

  test("gap adds blank space between the copies", async () => {
    const r = await renderLabel({ ...mark(), twoUp: { gapMm: 2, flip: false } }, {}, opts);
    expect(r.canvas.height).toBe(dots(32));
    expect(at(r.canvas, 2, 16)).toEqual([255, 255, 255]);
    expect(at(r.canvas, 2, 19)).toEqual([0, 0, 0]);
  });
});
