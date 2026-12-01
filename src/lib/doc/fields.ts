import type { LabelDoc } from "./model";
import { addDays, formatDMY, isIsoDate, parseDMY } from "./dates";

export interface ClinicProfile {
  name: string;
  address: string;
  phone: string;
  mmc: string;
  logo?: string;
}

const TOKEN = /\{([^{}]+)\}/g;
const TODAY = /^today(\+\d+)?$/;

function templateStrings(doc: LabelDoc): string[] {
  const out: string[] = [];
  for (const el of doc.elements) {
    if (el.type === "text") out.push(el.text);
    else if (el.type === "qr" || el.type === "barcode") out.push(el.data);
  }
  return out;
}

function isSystemKey(key: string): boolean {
  return key.startsWith("clinic.") || TODAY.test(key);
}

export function extractFieldKeys(doc: LabelDoc): string[] {
  const keys: string[] = [];
  for (const s of templateStrings(doc)) {
    for (const m of s.matchAll(TOKEN)) {
      const k = m[1].trim();
      if (!isSystemKey(k) && !keys.includes(k)) keys.push(k);
    }
  }
  return keys;
}

/** Accept either ISO or dd/MM/yyyy and return ISO, or null. */
function toIso(v: string | undefined): string | null {
  if (!v) return null;
  if (isIsoDate(v)) return v;
  return parseDMY(v);
}

export function resolveValues(
  doc: LabelDoc,
  input: Record<string, string>,
  ctx: { today: string; profile: ClinicProfile },
): { values: Record<string, string>; missing: string[] } {
  const raw: Record<string, string> = {};
  for (const k of extractFieldKeys(doc)) raw[k] = input[k] ?? "";
  for (const f of doc.fields) {
    const v = input[f.key];
    raw[f.key] = v !== undefined && v !== "" ? v : (f.default ?? "");
  }
  for (const [k, v] of Object.entries(input)) if (!(k in raw)) raw[k] = v;

  const values: Record<string, string> = { ...raw };
  for (const f of doc.fields) {
    if (f.type !== "date") continue;
    let iso = toIso(raw[f.key]);
    if (!iso && f.derive) {
      const from = toIso(raw[f.derive.from]);
      if (from) iso = addDays(from, f.derive.addDays);
    }
    values[f.key] = iso ? formatDMY(iso) : raw[f.key];
  }

  values.today = formatDMY(ctx.today);
  for (const s of templateStrings(doc)) {
    for (const m of s.matchAll(TOKEN)) {
      const k = m[1].trim();
      const t = /^today\+(\d+)$/.exec(k);
      if (t) values[k] = formatDMY(addDays(ctx.today, Number(t[1])));
    }
  }
  values["clinic.name"] = ctx.profile.name;
  values["clinic.address"] = ctx.profile.address;
  values["clinic.phone"] = ctx.profile.phone;
  values["clinic.mmc"] = ctx.profile.mmc;

  const missing = doc.fields.filter((f) => f.required && !String(values[f.key] ?? "").trim()).map((f) => f.key);
  return { values, missing };
}

export function fillText(template: string, values: Record<string, string>): string {
  return template.replace(TOKEN, (_, k: string) => values[k.trim()] ?? "");
}
