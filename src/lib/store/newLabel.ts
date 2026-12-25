import { newDoc } from "../doc/model";
import { getBuiltin } from "../templates/builtin";
import { uid } from "../doc/model";
import { saveTemplate } from "./db";

export async function createBlank(widthMm: number, heightMm: number, colorMode: "mono" | "redblack" = "mono", twoUp?: { gapMm: number; flip: boolean }) {
  const d = newDoc(widthMm, heightMm);
  d.colorMode = colorMode;
  if (twoUp) d.twoUp = twoUp;
  return saveTemplate(d);
}

export async function copyBuiltin(id: string) {
  const b = getBuiltin(id);
  if (!b) throw new Error(`Unknown template ${id}`);
  return saveTemplate({ ...b, id: uid("doc"), builtin: false });
}

export async function duplicate(doc: import("../doc/model").LabelDoc) {
  return saveTemplate({ ...structuredClone(doc), id: uid("doc"), name: `${doc.name} copy`, builtin: false });
}
