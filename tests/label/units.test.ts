import { mmToDots, ptToDots, validateSize, LABEL_PRESETS } from "../../src/lib/label/units";

test("mm and pt convert to 300-dpi dots", () => {
  expect(mmToDots(48)).toBe(567);
  expect(mmToDots(25.4)).toBe(300);
  expect(mmToDots(40)).toBe(472);
  expect(ptToDots(72)).toBe(300);
});

test("validateSize clamps printable width and rejects tiny labels", () => {
  expect(validateSize(50, 30, 48)).toEqual({ ok: true, errors: [], printableWidthMm: 48 });
  expect(validateSize(40, 30, 48).printableWidthMm).toBe(40);
  const bad = validateSize(5, 30, 48);
  expect(bad.ok).toBe(false);
  expect(bad.errors.length).toBeGreaterThan(0);
  expect(validateSize(40, 250, 48).ok).toBe(false);
});

test("presets include the common B1 rolls", () => {
  const ids = LABEL_PRESETS.map((p) => `${p.widthMm}x${p.heightMm}`);
  expect(ids).toEqual(["50x30", "40x30", "40x20", "30x20", "30x15", "25x15", "50x15"]);
});
