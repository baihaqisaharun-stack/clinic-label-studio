import Papa from "papaparse";

/** Parse pasted text or a CSV file. First row is headers. Handles BOM, , ; or tab, quotes and blank lines. */
export function parseTable(text: string): { headers: string[]; rows: string[][] } {
  const clean = text.replace(/^﻿/, "");
  if (!clean.trim()) return { headers: [], rows: [] };
  const firstLine = clean.split(/\r?\n/).find((l) => l.trim()) ?? "";
  const counts = [",", ";", "\t"].map((d) => [d, firstLine.split(d).length - 1] as const);
  const best = counts.reduce((a, b) => (b[1] > a[1] ? b : a));
  const res = Papa.parse<string[]>(clean, { delimiter: best[1] > 0 ? best[0] : ",", skipEmptyLines: "greedy" });
  const all = res.data.map((r) => r.map((c) => String(c ?? "").trim()));
  const [headers = [], ...rows] = all;
  return { headers, rows: rows.filter((r) => r.some((c) => c !== "")) };
}

const norm = (s: string) => s.toLowerCase().replace(/[\s_\-.]+/g, "");

export function autoMap(fieldKeys: string[], headers: string[]): Record<string, string | null> {
  const out: Record<string, string | null> = {};
  for (const k of fieldKeys) out[k] = headers.find((h) => norm(h) === norm(k)) ?? null;
  return out;
}

/** Same as autoMap, but also matches a field's human label (e.g. "Patient" ↔ "patient name"). */
export function autoMapWithLabels(fields: { key: string; label: string }[], headers: string[]): Record<string, string | null> {
  const out: Record<string, string | null> = {};
  for (const f of fields) out[f.key] = headers.find((h) => norm(h) === norm(f.key) || norm(h) === norm(f.label)) ?? null;
  return out;
}

export function buildRows(
  rows: string[][],
  headers: string[],
  mapping: Record<string, string | null>,
  fixed: Record<string, string>,
): { values: Record<string, string>; rowNumber: number }[] {
  return rows.map((r, i) => {
    const values: Record<string, string> = {};
    for (const [key, header] of Object.entries(mapping)) {
      if (header) {
        const col = headers.indexOf(header);
        values[key] = col >= 0 ? (r[col] ?? "") : "";
      } else if (fixed[key] !== undefined) values[key] = fixed[key];
    }
    for (const [k, v] of Object.entries(fixed)) if (!(k in values)) values[k] = v;
    return { rowNumber: i + 1, values };
  });
}
