import * as fabric from "fabric";
import { fitText, MIN_FONT_PT } from "../../src/lib/render/autofit";

const scale = 300 / 25.4;

test("fitText shrinks long text to fit", () => {
  const tb = new fabric.Textbox("A thirty character string here", { width: 20 * scale, fontFamily: "Inter" });
  const r = fitText(tb, 20, 5, scale, 14);
  expect(r.fontSizePt).toBeLessThan(14);
  expect(r.fontSizePt).toBeGreaterThanOrEqual(MIN_FONT_PT);
  expect(r.overflow).toBe(false);
  expect(tb.height).toBeLessThanOrEqual(5 * scale + 0.5);
});

test("fitText keeps max size when it already fits", () => {
  const tb = new fabric.Textbox("Hi", { width: 30 * scale, fontFamily: "Inter" });
  expect(fitText(tb, 30, 10, scale, 12)).toEqual({ fontSizePt: 12, overflow: false });
});

test("fitText reports overflow at the minimum size", () => {
  const tb = new fabric.Textbox("word ".repeat(200), { width: 10 * scale, fontFamily: "Inter" });
  expect(fitText(tb, 10, 3, scale, 12)).toEqual({ fontSizePt: MIN_FONT_PT, overflow: true });
});
