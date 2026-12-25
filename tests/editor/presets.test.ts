import { textPreset, elementPreset, TEXT_PRESETS, ELEMENT_PRESETS } from "../../src/lib/editor/presets";
import { alignElement, nudge } from "../../src/lib/editor/align";
import { newDoc, newElement, type TextEl, type RectEl } from "../../src/lib/doc/model";

const doc = newDoc(40, 30);
const redDoc = { ...newDoc(40, 30), colorMode: "redblack" as const };

test("text presets are full-width, auto-fit and styled", () => {
  const h = textPreset("heading", doc)[0] as TextEl;
  expect(h).toMatchObject({ type: "text", bold: true, fontSizePt: 18, autoFit: true, x: 2, w: 36 });
  expect((textPreset("tag", doc)[0] as TextEl).inverted).toBe(true);
  expect((textPreset("vertical", doc)[0] as TextEl).vertical).toBe(true);
  expect((textPreset("date", doc)[0] as TextEl).text).toBe("{today}");
  expect((textPreset("expiry", doc)[0] as TextEl).text).toBe("Exp {today+30}");
  expect((textPreset("price", doc)[0] as TextEl).text).toBe("RM 0.00");
  for (const p of TEXT_PRESETS) {
    for (const el of textPreset(p.id, doc)) {
      expect(el.x + el.w, p.id).toBeLessThanOrEqual(40);
      expect(el.y + el.h, p.id).toBeLessThanOrEqual(30);
    }
  }
});

test("heading + subheading combo adds two elements", () => {
  const els = textPreset("combo", doc);
  expect(els).toHaveLength(2);
  expect(new Set(els.map((e) => e.id)).size).toBe(2);
});

test("element presets fit the label", () => {
  const frame = elementPreset("frame", doc)[0] as RectEl;
  expect(frame).toMatchObject({ type: "rect", x: 1, y: 1, w: 38, h: 28, fill: "none" });
  expect(elementPreset("sidebar", doc)[0]).toMatchObject({ type: "rect", fill: "solid", h: 29 });
  const band = elementPreset("band", doc);
  expect(band.map((e) => e.type)).toEqual(["rect", "text"]);
  expect((band[0] as RectEl).fill).toBe("shade25");
  expect((elementPreset("banner", doc)[0] as TextEl).inverted).toBe(true);
  for (const p of ELEMENT_PRESETS) for (const el of elementPreset(p.id, doc)) {
    expect(el.x + el.w, p.id).toBeLessThanOrEqual(40.001);
    expect(el.y + el.h, p.id).toBeLessThanOrEqual(30.001);
  }
});

test("red warning preset is red only on red+black labels", () => {
  expect(elementPreset("warning", doc)[0].color).toBe("black");
  expect(elementPreset("warning", redDoc)[0].color).toBe("red");
});

test("align to label edges and centre", () => {
  const el = { ...newElement("rect", { x: 5, y: 5 }), w: 10, h: 6 };
  expect(alignElement(el, doc, "left")).toEqual({ x: 0 });
  expect(alignElement(el, doc, "right")).toEqual({ x: 30 });
  expect(alignElement(el, doc, "centerH")).toEqual({ x: 15 });
  expect(alignElement(el, doc, "top")).toEqual({ y: 0 });
  expect(alignElement(el, doc, "bottom")).toEqual({ y: 24 });
  expect(alignElement(el, doc, "middle")).toEqual({ y: 12 });
  expect(alignElement(el, doc, "center")).toEqual({ x: 15, y: 12 });
});

test("align uses the rotated footprint", () => {
  const el = { ...newElement("rect", { x: 5, y: 5 }), w: 10, h: 4, rotation: 90 };
  // rotated 90°: footprint is 4 wide, centred on x+5 → left edge flush means x = -3
  expect(alignElement(el, doc, "left")).toEqual({ x: -3 });
});

test("nudge moves by 0.5 mm steps", () => {
  const el = newElement("rect", { x: 5, y: 5 });
  expect(nudge(el, "left")).toEqual({ x: 4.5 });
  expect(nudge(el, "down")).toEqual({ y: 5.5 });
  expect(nudge(el, "right", 2)).toEqual({ x: 7 });
});
