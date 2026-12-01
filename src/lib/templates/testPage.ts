import { newElement, type LabelDoc, type LabelElement } from "../doc/model";

/** Calibration page: edge border, mm ruler, line-weight bars, red patch. */
export function buildTestPage(widthMm: number, heightMm: number): LabelDoc {
  const els: LabelElement[] = [];
  let n = 0;
  const add = (type: LabelElement["type"], props: Record<string, unknown>) => {
    els.push({ ...newElement(type, { x: 0, y: 0 }), ...props, id: `test_${++n}` } as LabelElement);
  };
  add("rect", { x: 0, y: 0, w: widthMm, h: heightMm, strokeMm: 0.25, name: "Edge border" });
  const len = (i: number) => (i % 10 === 0 ? 3 : i % 5 === 0 ? 2 : 1);
  for (let i = 1; i < widthMm; i++) add("line", { x: i, y: 0, w: 0, h: len(i), strokeMm: 0.15, name: `Top tick ${i}` });
  for (let i = 1; i < heightMm; i++) add("line", { x: 0, y: i, w: len(i), h: 0, strokeMm: 0.15, name: `Left tick ${i}` });
  for (let i = 10; i < widthMm - 2; i += 10) add("text", { text: String(i), x: i - 2, y: 3.2, w: 4, h: 2.4, fontSizePt: 5, align: "center", autoFit: true, name: `Mark ${i}` });
  const weights = [0.1, 0.2, 0.3, 0.5, 1];
  const barTop = Math.min(heightMm - 4, 6.5);
  weights.forEach((wt, i) => add("line", { x: 4 + i * 2.5, y: barTop, w: 0, h: Math.min(6, heightMm - barTop - 1), strokeMm: wt, name: `Weight ${wt} mm` }));
  if (widthMm >= 30 && heightMm >= 20) {
    add("rect", { x: widthMm - 12, y: 6.5, w: 9, h: 6, fill: "solid", strokeMm: 0, color: "red", name: "Red patch" });
    add("text", { text: "RED", x: widthMm - 12, y: 13, w: 9, h: 3, fontSizePt: 7, align: "center", color: "red", name: "Red label" });
  }
  add("text", { text: `${widthMm}×${heightMm} mm · 300 dpi`, x: 4, y: heightMm - 4.5, w: widthMm - 6, h: 3.2, fontSizePt: 7, fontFamily: "Roboto Condensed", name: "Caption" });
  return {
    id: `testpage-${widthMm}x${heightMm}`,
    name: `Test page ${widthMm}×${heightMm}`,
    category: "custom",
    widthMm,
    heightMm,
    colorMode: widthMm >= 30 && heightMm >= 20 ? "redblack" : "mono",
    elements: els,
    fields: [],
    updatedAt: new Date().toISOString(),
    builtin: true,
  };
}
