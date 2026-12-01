import { FONT_FAMILIES } from "../doc/model";

let loaded: Promise<void> | null = null;

/** Make sure bundled fonts are ready before measuring text. No-op where the Font Loading API is missing. */
export function ensureFonts(): Promise<void> {
  if (loaded) return loaded;
  const fonts = typeof document !== "undefined" ? (document as Document & { fonts?: FontFaceSet }).fonts : undefined;
  if (!fonts?.load) return (loaded = Promise.resolve());
  const jobs: Promise<unknown>[] = [];
  for (const f of FONT_FAMILIES) for (const w of ["400", "700"]) jobs.push(fonts.load(`${w} 16px "${f}"`).catch(() => undefined));
  loaded = Promise.all(jobs).then(() => undefined);
  return loaded;
}
