import { createHistory } from "../../src/lib/editor/history";

test("undo and redo walk the stack", () => {
  const h = createHistory("A");
  h.push("B");
  h.push("C");
  expect(h.undo()).toBe("B");
  expect(h.undo()).toBe("A");
  expect(h.undo()).toBeNull();
  expect(h.canUndo()).toBe(false);
  expect(h.redo()).toBe("B");
  expect(h.current()).toBe("B");
});

test("push after undo drops the redo stack", () => {
  const h = createHistory(1);
  h.push(2);
  h.push(3);
  h.undo();
  h.push(4);
  expect(h.canRedo()).toBe(false);
  expect(h.redo()).toBeNull();
  expect(h.undo()).toBe(2);
});

test("limit keeps the newest states", () => {
  const h = createHistory(0, 3);
  for (let i = 1; i <= 5; i++) h.push(i);
  expect(h.undo()).toBe(4);
  expect(h.undo()).toBe(3);
  expect(h.undo()).toBeNull();
});

test("states are deep-copied", () => {
  const h = createHistory({ a: [1] });
  const s = { a: [1, 2] };
  h.push(s);
  s.a.push(3);
  expect(h.current()).toEqual({ a: [1, 2] });
  expect(h.undo()).toEqual({ a: [1] });
});
