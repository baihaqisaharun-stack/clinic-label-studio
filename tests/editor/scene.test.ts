import { objectToPatch } from "../../src/lib/editor/scene";
import { elementToFabric } from "../../src/lib/render/elementToFabric";
import { newElement, type LabelElement } from "../../src/lib/doc/model";
import { profile } from "../render/helpers";

const scale = 10; // 10 px per mm

async function built(el: Partial<LabelElement> & { type: LabelElement["type"] }) {
  const e = Object.assign(newElement(el.type, { x: 0, y: 0 }), el) as LabelElement;
  const { obj } = await elementToFabric(e, scale, {}, profile);
  return { e, obj: obj! };
}

test("move updates x/y from the centre", async () => {
  const { e, obj } = await built({ type: "rect", x: 2, y: 3, w: 10, h: 4 });
  obj.set({ left: obj.left! + 50, top: obj.top! + 20 });
  expect(objectToPatch(obj, e, scale)).toEqual({ x: 7, y: 5, w: 10, h: 4, rotation: 0 });
});

test("scale keeps the centre and multiplies the box", async () => {
  const { e, obj } = await built({ type: "text", text: "Hi", x: 2, y: 2, w: 10, h: 4 });
  obj.set({ scaleX: 2, scaleY: 1.5 });
  const p = objectToPatch(obj, e, scale);
  expect(p.w).toBeCloseTo(20);
  expect(p.h).toBeCloseTo(6);
  expect(p.x! + p.w! / 2).toBeCloseTo(7);
  expect(p.y! + p.h! / 2).toBeCloseTo(4);
});

test("vertical text maps scale and angle back to the model", async () => {
  const { e, obj } = await built({ type: "text", text: "100mg", x: 5, y: 5, w: 4, h: 12, vertical: true });
  expect(obj.angle).toBe(90);
  obj.set({ scaleX: 0.5 });
  const p = objectToPatch(obj, e, scale);
  expect(p.rotation).toBe(0);
  expect(p.h).toBeCloseTo(6);
  expect(p.w).toBeCloseTo(4);
});

test("rotation and icon base scale", async () => {
  const { e, obj } = await built({ type: "icon", icon: "pill", x: 0, y: 0, w: 6, h: 6 });
  obj.set({ angle: 30, scaleX: obj.scaleX! * 2, scaleY: obj.scaleY! * 2 });
  const p = objectToPatch(obj, e, scale);
  expect(p.rotation).toBe(30);
  expect(p.w).toBeCloseTo(12);
  expect(p.h).toBeCloseTo(12);
});
