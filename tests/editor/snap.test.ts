import { snap } from "../../src/lib/editor/snap";

const label = { w: 40, h: 30 };

test("snaps centre to label centre with a guide", () => {
  const r = snap({ x: 19.4, y: 5, w: 1, h: 2 }, [], label);
  expect(r.x).toBeCloseTo(19.5);
  expect(r.guides).toContainEqual({ axis: "x", at: 20 });
});

test("snaps edges to label edges and other elements", () => {
  expect(snap({ x: 0.6, y: 10, w: 5, h: 5 }, [], label).x).toBe(0);
  const r = snap({ x: 10, y: 12.7, w: 5, h: 3 }, [{ x: 2, y: 13, w: 8, h: 8 }], label);
  expect(r.y).toBe(13);
  expect(r.guides).toContainEqual({ axis: "y", at: 13 });
});

test("leaves the position alone outside tolerance", () => {
  expect(snap({ x: 12.3, y: 7.7, w: 3, h: 3 }, [], label, 1)).toEqual({ x: 12.3, y: 7.7, guides: [] });
});
