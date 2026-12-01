import { newElement, type DocCategory, type ElementType, type FieldDef, type LabelDoc, type LabelElement } from "../doc/model";

/** Original clinic templates. Coordinates are mm; 50 mm templates keep content inside the 48 mm the B1 Pro prints. */

type Spec = { type: ElementType } & Record<string, unknown>;

function build(id: string, name: string, category: DocCategory, widthMm: number, heightMm: number, colorMode: "mono" | "redblack", fields: FieldDef[], specs: Spec[]): LabelDoc {
  const elements = specs.map((s, i) => {
    const el = newElement(s.type, { x: 0, y: 0 });
    return { ...el, ...s, id: `${id}_${i + 1}` } as LabelElement;
  });
  return { id, name, category, widthMm, heightMm, colorMode, elements, fields, updatedAt: "2026-12-01T00:00:00.000Z", builtin: true };
}

const T = (text: string, x: number, y: number, w: number, h: number, more: Record<string, unknown> = {}): Spec => ({ type: "text", text, x, y, w, h, name: more.name ?? text.replace(/[{}]/g, ""), ...more });
/** Small info line in the condensed face. */
const S = (text: string, x: number, y: number, w: number, h: number, more: Record<string, unknown> = {}): Spec => T(text, x, y, w, h, { fontFamily: "Roboto Condensed", ...more });
const R = (x: number, y: number, w: number, h: number, more: Record<string, unknown> = {}): Spec => ({ type: "rect", x, y, w, h, ...more });

const F = {
  peptide: { key: "peptide", label: "Peptide", type: "list", listSource: "drugs", required: true } as FieldDef,
  vial_mg: { key: "vial_mg", label: "Amount per vial (e.g. 5 mg)", type: "text", required: true } as FieldDef,
  water_ml: { key: "water_ml", label: "Water added (e.g. 2 mL)", type: "text", required: false } as FieldDef,
  conc: { key: "conc_mcg_ml", label: "Concentration", type: "text", required: false } as FieldDef,
  dose: { key: "dose", label: "Dose", type: "text", required: false } as FieldDef,
  dose_units: { key: "dose_units", label: "Dose in units", type: "text", required: false } as FieldDef,
  batch: { key: "batch", label: "Batch no.", type: "text", required: false } as FieldDef,
  storage: { key: "storage", label: "Storage", type: "text", required: false, default: "Keep 2–8 °C" } as FieldDef,
  mixed: { key: "mixed_date", label: "Date mixed", type: "date", required: true } as FieldDef,
  expiry28: { key: "expiry", label: "Expiry (28 days after mixing)", type: "date", required: false, derive: { from: "mixed_date", addDays: 28 } } as FieldDef,
};

export const BUILTIN_TEMPLATES: LabelDoc[] = [
  build("peptide-40x20", "Peptide vial", "peptide", 40, 20, "mono",
    [F.peptide, F.vial_mg, F.water_ml, F.conc, F.batch, F.storage, F.mixed, F.expiry28],
    [
      R(0.5, 0.5, 1.8, 19, { fill: "solid", strokeMm: 0, name: "Side bar" }),
      S("Batch {batch}", 3, 0.7, 14, 2.8, { fontSizePt: 6, name: "Batch" }),
      S("{storage}", 17.5, 0.7, 22, 2.8, { fontSizePt: 6, align: "right" }),
      T("{peptide}", 3, 3.7, 27, 5.8, { fontSizePt: 16, bold: true, fontFamily: "Roboto Condensed" }),
      R(3, 9.8, 15, 4, { fill: "shade25", strokeMm: 0, name: "Strength band" }),
      T("{vial_mg}", 3.4, 9.8, 14.2, 4, { fontSizePt: 11, bold: true }),
      S("+{water_ml} BAC = {conc_mcg_ml}", 3, 14, 36.5, 2.8, { fontSizePt: 6.5, name: "Reconstitution" }),
      S("Mixed {mixed_date} · Exp {expiry}", 3, 16.8, 36.5, 2.8, { fontSizePt: 6.5, name: "Dates" }),
      { type: "qr", data: "{peptide} {vial_mg} {batch}", x: 30.5, y: 4.5, w: 9, h: 9, name: "QR code" },
    ]),
  build("peptide-30x15", "Peptide vial (small)", "peptide", 30, 15, "mono",
    [F.peptide, F.vial_mg, F.conc, F.storage, F.mixed, F.expiry28],
    [
      R(0.5, 0.5, 1.5, 14, { fill: "solid", strokeMm: 0, name: "Side bar" }),
      T("{peptide}", 2.8, 0.6, 26.5, 5, { fontSizePt: 14, bold: true, fontFamily: "Roboto Condensed" }),
      R(2.8, 5.8, 12, 3.4, { fill: "shade25", strokeMm: 0, name: "Strength band" }),
      T("{vial_mg}", 3.1, 5.8, 11.4, 3.4, { fontSizePt: 10, bold: true }),
      S("{conc_mcg_ml}", 15.4, 5.8, 13.9, 3.4, { fontSizePt: 6.5, name: "Concentration" }),
      S("Mix {mixed_date} Exp {expiry}", 2.8, 9.4, 26.7, 2.6, { fontSizePt: 6, name: "Dates" }),
      S("{storage}", 2.8, 12, 26.7, 2.6, { fontSizePt: 6 }),
    ]),
  build("peptide-50x30", "Peptide vial with dose", "peptide", 50, 30, "mono",
    [F.peptide, F.vial_mg, F.water_ml, F.conc, F.dose, F.dose_units, F.batch, F.storage, F.mixed, F.expiry28],
    [
      R(1.2, 1, 2, 28, { fill: "solid", strokeMm: 0, name: "Side bar" }),
      S("Batch {batch}", 4, 1.2, 18, 3, { fontSizePt: 7, name: "Batch" }),
      S("{storage}", 23, 1.2, 25.5, 3, { fontSizePt: 7, align: "right" }),
      T("{peptide}", 4, 4.5, 32, 7, { fontSizePt: 20, bold: true, fontFamily: "Roboto Condensed" }),
      R(4, 12, 18, 5, { fill: "shade25", strokeMm: 0, name: "Strength band" }),
      T("{vial_mg}", 4.5, 12, 17, 5, { fontSizePt: 13, bold: true }),
      T("+{water_ml} BAC", 23, 12, 13, 5, { fontSizePt: 8, bold: true, inverted: true, align: "center", name: "Water (inverted)" }),
      T("{dose} = {dose_units}", 4, 18, 32, 3.4, { fontSizePt: 8, bold: true, name: "Dose" }),
      S("{conc_mcg_ml}", 4, 21.6, 32, 3, { fontSizePt: 7, name: "Concentration" }),
      S("Mixed {mixed_date} · Exp {expiry}", 4, 25, 32, 3, { fontSizePt: 7, name: "Dates" }),
      { type: "qr", data: "{peptide} {vial_mg} {batch}", x: 37.5, y: 4.5, w: 11, h: 11, name: "QR code" },
      T("{clinic.name}", 37, 17, 11.5, 11, { fontSizePt: 6, align: "center", name: "Clinic name" }),
    ]),
  build("medicine-50x30", "Medicine / dispensing", "medicine", 50, 30, "mono",
    [
      { key: "patient", label: "Patient", type: "text", required: true },
      { key: "drug", label: "Drug", type: "list", listSource: "drugs", required: true },
      { key: "strength", label: "Strength", type: "text", required: true },
      { key: "dose", label: "Dose (e.g. 1 tablet)", type: "text", required: true },
      { key: "frequency", label: "How often", type: "text", required: false, default: "3 times daily" },
      { key: "expiry", label: "Expiry", type: "date", required: false },
      { key: "batch", label: "Batch no.", type: "text", required: false },
      { key: "instructions", label: "Instructions", type: "text", required: false, default: "Take after food" },
    ],
    [
      T("{clinic.name} · {clinic.phone}", 1.2, 1, 47.6, 4.2, { fontSizePt: 8, bold: true, inverted: true, align: "center", name: "Clinic header" }),
      T("{patient}", 1.5, 5.8, 47, 4, { fontSizePt: 11, bold: true }),
      T("{drug} {strength}", 1.5, 10.2, 47, 5, { fontSizePt: 14, bold: true, fontFamily: "Roboto Condensed", name: "Drug and strength" }),
      T("{dose} — {frequency}", 1.5, 15.4, 47, 4.2, { fontSizePt: 10, name: "Dose and frequency" }),
      { type: "line", x: 1.5, y: 19.9, w: 47, h: 0, strokeMm: 0.3, name: "Divider" },
      S("Date {today}   Exp {expiry}", 1.5, 20.4, 40, 3, { fontSizePt: 7.5, name: "Dates" }),
      S("Batch {batch}", 1.5, 23.5, 40, 3, { fontSizePt: 7.5, name: "Batch" }),
      S("{instructions}", 1.5, 26.5, 40, 2.8, { fontSizePt: 7 }),
      { type: "icon", icon: "pill", x: 43, y: 21, w: 5, h: 5, name: "Pill icon" },
    ]),
  build("vial-40x30", "General vial", "vial", 40, 30, "mono",
    [
      { key: "contents", label: "Contents", type: "text", required: true },
      { key: "concentration", label: "Concentration", type: "text", required: false },
      { ...F.storage },
      { key: "opened_date", label: "Date opened", type: "date", required: false },
      { key: "discard_date", label: "Discard by (28 days after opening)", type: "date", required: false, derive: { from: "opened_date", addDays: 28 } },
    ],
    [
      R(0.6, 0.6, 38.8, 28.8, { strokeMm: 0.4, radiusMm: 1.5, name: "Border" }),
      T("{contents}", 2, 2, 36, 7, { fontSizePt: 16, bold: true, fontFamily: "Roboto Condensed" }),
      R(2, 10, 36, 5, { fill: "shade25", strokeMm: 0, name: "Concentration band" }),
      T("{concentration}", 2.5, 10, 35, 5, { fontSizePt: 11, bold: true }),
      { type: "icon", icon: "snowflake", x: 2, y: 16.3, w: 4, h: 4, name: "Cold icon" },
      T("{storage}", 7, 16.3, 31, 4, { fontSizePt: 8 }),
      S("Opened {opened_date}", 2, 21.4, 36, 3, { fontSizePt: 7.5, name: "Opened" }),
      S("Discard {discard_date}", 2, 24.8, 36, 3, { fontSizePt: 7.5, bold: true, name: "Discard" }),
    ]),
  build("tube-25x15", "Tube / syringe", "tube", 25, 15, "mono",
    [
      { key: "patient", label: "Patient", type: "text", required: true },
      { key: "test", label: "Test / contents", type: "text", required: true },
    ],
    [
      T("{patient}", 1, 0.8, 23, 5, { fontSizePt: 12, bold: true }),
      T("{test}", 1, 6, 23, 4.4, { fontSizePt: 10 }),
      T("{today}", 1, 10.8, 14, 3.4, { fontSizePt: 7, name: "Date" }),
    ]),
  build("storage-50x30", "Fridge / storage sign", "storage", 50, 30, "redblack",
    [{ key: "note", label: "Note", type: "text", required: false, default: "Refrigerate. Do not freeze." }],
    [
      R(1.2, 1, 47.6, 28, { strokeMm: 0.8, radiusMm: 2, color: "red", name: "Red border" }),
      { type: "icon", icon: "temperature-snow", x: 4, y: 5, w: 12, h: 12, name: "Thermometer" },
      T("KEEP", 18, 3.5, 28, 7, { fontSizePt: 18, bold: true, align: "center" }),
      T("2–8 °C", 18, 10.5, 28, 9, { fontSizePt: 26, bold: true, align: "center", color: "red", name: "Temperature" }),
      T("{note}", 4, 21, 42, 5, { fontSizePt: 9, align: "center" }),
    ]),
];

export const SAMPLE_VALUES: Record<string, string> = {
  peptide: "BPC-157",
  vial_mg: "5 mg",
  water_ml: "2 mL",
  conc_mcg_ml: "2500 mcg/mL",
  dose: "250 mcg",
  dose_units: "10.0 units",
  batch: "B2612-01",
  mixed_date: "2026-12-01",
  patient: "Ahmad bin Ali",
  drug: "Amoxicillin",
  strength: "500 mg",
  frequency: "3 times daily",
  contents: "Lidocaine 2%",
  concentration: "20 mg/mL",
  opened_date: "2026-12-01",
  test: "FBC / HbA1c",
};

export function getBuiltin(id: string): LabelDoc | undefined {
  const t = BUILTIN_TEMPLATES.find((x) => x.id === id);
  return t ? structuredClone(t) : undefined;
}
