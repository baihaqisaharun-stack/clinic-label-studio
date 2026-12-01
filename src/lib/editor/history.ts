export interface History<T> {
  current(): T;
  push(s: T): void;
  undo(): T | null;
  redo(): T | null;
  canUndo(): boolean;
  canRedo(): boolean;
}

/** Linear undo/redo of deep-copied snapshots. */
export function createHistory<T>(initial: T, limit = 100): History<T> {
  const copy = (v: T): T => structuredClone(v);
  let past: T[] = [];
  let present = copy(initial);
  let future: T[] = [];
  return {
    current: () => copy(present),
    push(s) {
      past.push(present);
      if (past.length > limit - 1) past = past.slice(past.length - (limit - 1));
      present = copy(s);
      future = [];
    },
    undo() {
      const prev = past.pop();
      if (prev === undefined) return null;
      future.push(present);
      present = prev;
      return copy(present);
    },
    redo() {
      const next = future.pop();
      if (next === undefined) return null;
      past.push(present);
      present = next;
      return copy(present);
    },
    canUndo: () => past.length > 0,
    canRedo: () => future.length > 0,
  };
}
