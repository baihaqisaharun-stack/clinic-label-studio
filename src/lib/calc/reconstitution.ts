/** Peptide reconstitution arithmetic. Never suggests a dose; it only converts. */

export interface CalcInput {
  vialMg: number;
  waterMl: number;
  dose: number;
  doseUnit?: "mcg" | "mg";
}
export type CalcWarning = "invalid-input" | "units-low" | "units-high";
export interface CalcResult {
  concMcgPerMl: number;
  doseMl: number;
  doseUnits: number;
  dosesPerVial: number;
  working: string[];
  warnings: CalcWarning[];
  fields: Record<string, string>;
}

export const UNITS_PER_ML = 100; // U-100 insulin syringe
export const UNITS_LOW = 2;
export const UNITS_HIGH = 100;

export function round(x: number, d: number): number {
  const f = 10 ** d;
  return Math.round((x + Number.EPSILON) * f) / f;
}

/** Plain number: drop trailing zeros (2500, 666.67, 0.25). */
function num(x: number, d: number): string {
  return String(round(x, d));
}

const valid = (n: number) => Number.isFinite(n) && n > 0;

export function calculate(input: CalcInput): CalcResult {
  const unit = input.doseUnit ?? "mcg";
  const { vialMg, waterMl, dose } = input;
  if (![vialMg, waterMl, dose].every(valid)) {
    return { concMcgPerMl: NaN, doseMl: NaN, doseUnits: NaN, dosesPerVial: NaN, working: [], warnings: ["invalid-input"], fields: {} };
  }
  const doseMcg = unit === "mg" ? dose * 1000 : dose;
  const concRaw = (vialMg * 1000) / waterMl;
  const doseMlRaw = doseMcg / concRaw;
  const unitsRaw = doseMlRaw * UNITS_PER_ML;

  const concMcgPerMl = round(concRaw, 2);
  const doseMl = round(doseMlRaw, 3);
  const doseUnits = round(unitsRaw, 1);
  const dosesPerVial = Math.floor(round((vialMg * 1000) / doseMcg, 6));

  const warnings: CalcWarning[] = [];
  if (doseUnits < UNITS_LOW) warnings.push("units-low");
  if (doseUnits > UNITS_HIGH) warnings.push("units-high");

  const concS = num(concRaw, 2);
  const mlS = doseMl.toFixed(3);
  const unitsS = doseUnits.toFixed(1);
  const doseS = `${num(dose, 3)} ${unit}`;
  const doseMcgS = `${num(doseMcg, 2)} mcg`;
  const working = [
    `${num(vialMg, 3)} mg × 1000 ÷ ${num(waterMl, 3)} mL = ${concS} mcg/mL`,
    `${doseMcgS} ÷ ${concS} mcg/mL = ${mlS} mL`,
    `${mlS} mL × ${UNITS_PER_ML} = ${unitsS} units (U-100)`,
    `${num(vialMg, 3)} mg ÷ ${doseMcgS} = ${dosesPerVial} doses per vial`,
  ];
  return {
    concMcgPerMl,
    doseMl,
    doseUnits,
    dosesPerVial,
    working,
    warnings,
    fields: {
      vial_mg: `${num(vialMg, 3)} mg`,
      water_ml: `${num(waterMl, 3)} mL`,
      conc_mcg_ml: `${concS} mcg/mL`,
      dose: doseS,
      dose_mcg: doseMcgS,
      dose_ml: `${mlS} mL`,
      dose_units: `${unitsS} units`,
    },
  };
}

export function doseTable(vialMg: number, waterMl: number, dosesMg: number[]): { dose: string; units: string }[] {
  if (!valid(vialMg) || !valid(waterMl)) return [];
  return dosesMg
    .filter(valid)
    .map((mg) => ({ dose: `${num(mg, 3)} mg`, units: `${round(((mg * 1000) / ((vialMg * 1000) / waterMl)) * UNITS_PER_ML, 1).toFixed(1)} units` }));
}

/** Lines like "1 mg = 20.0 units", for a `{dose_table}` field. */
export function doseTableText(vialMg: number, waterMl: number, dosesMg: number[]): string {
  return doseTable(vialMg, waterMl, dosesMg)
    .map((r) => `${r.dose} = ${r.units}`)
    .join("\n");
}

/** "1, 1.5, 2" → [1, 1.5, 2]. With semicolons, commas are read as decimal commas ("0,25; 0,5"). */
export function parseDoseList(s: string): number[] {
  const parts = s.includes(";") ? s.split(";").map((p) => p.replace(",", ".")) : s.split(/[,\s]+/);
  return parts.map((p) => Number(p.trim())).filter((n) => p_ok(n));
}
const p_ok = (n: number) => Number.isFinite(n) && n > 0;
