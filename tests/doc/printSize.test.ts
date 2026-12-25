import { newDoc } from "../../src/lib/doc/model";
import { printSize, fitsRoll } from "../../src/lib/doc/printSize";

test("print size is the design size, doubled for 2-in-1", () => {
  const d = newDoc(30, 15);
  expect(printSize(d)).toEqual({ widthMm: 30, heightMm: 15 });
  expect(printSize({ ...d, twoUp: { gapMm: 0, flip: false } })).toEqual({ widthMm: 30, heightMm: 30 });
  expect(printSize({ ...d, twoUp: { gapMm: 2, flip: true } })).toEqual({ widthMm: 30, heightMm: 32 });
});

test("fitsRoll says whether a design fits a detected roll, as is or as 2-in-1", () => {
  const roll = { widthMm: 30, heightMm: 30 };
  expect(fitsRoll(newDoc(30, 30), roll)).toBe("exact");
  expect(fitsRoll(newDoc(30, 15), roll)).toBe("twoUp");
  expect(fitsRoll({ ...newDoc(30, 15), twoUp: { gapMm: 0, flip: false } }, roll)).toBe("exact");
  expect(fitsRoll(newDoc(40, 15), roll)).toBe("no");
  expect(fitsRoll(newDoc(30, 15), null)).toBe("no");
});
