import { calculate, doseTable } from "../../src/lib/calc/reconstitution";

test("5 mg + 2 mL, 250 mcg dose", () => {
  const r = calculate({ vialMg: 5, waterMl: 2, dose: 250, doseUnit: "mcg" });
  expect(r.concMcgPerMl).toBe(2500);
  expect(r.doseMl).toBe(0.1);
  expect(r.doseUnits).toBe(10);
  expect(r.dosesPerVial).toBe(20);
  expect(r.warnings).toEqual([]);
  expect(r.working).toContain("5 mg × 1000 ÷ 2 mL = 2500 mcg/mL");
  expect(r.working).toContain("250 mcg ÷ 2500 mcg/mL = 0.100 mL");
  expect(r.working).toContain("0.100 mL × 100 = 10.0 units (U-100)");
  expect(r.fields).toMatchObject({
    vial_mg: "5 mg",
    water_ml: "2 mL",
    conc_mcg_ml: "2500 mcg/mL",
    dose_mcg: "250 mcg",
    dose: "250 mcg",
    dose_ml: "0.100 mL",
    dose_units: "10.0 units",
  });
});

test("dose unit defaults to mcg", () => {
  expect(calculate({ vialMg: 10, waterMl: 1, dose: 2000 }).doseUnits).toBe(20);
});

test("dose entered in mg converts to mcg", () => {
  const r = calculate({ vialMg: 5, waterMl: 2, dose: 0.25, doseUnit: "mg" });
  expect(r.doseUnits).toBe(10);
  expect(r.fields.dose).toBe("0.25 mg");
  expect(r.fields.dose_mcg).toBe("250 mcg");
});

test("awkward fractions round correctly", () => {
  const r = calculate({ vialMg: 2, waterMl: 3, dose: 50, doseUnit: "mcg" });
  expect(r.fields.conc_mcg_ml).toBe("666.67 mcg/mL");
  expect(r.doseUnits).toBe(7.5);
  expect(r.fields.dose_units).toBe("7.5 units");
  expect(r.dosesPerVial).toBe(40);
});

test("warns when dose is under 2 units", () => {
  const r = calculate({ vialMg: 5, waterMl: 2, dose: 20, doseUnit: "mcg" });
  expect(r.doseUnits).toBe(0.8);
  expect(r.warnings).toContain("units-low");
});

test("warns when dose exceeds one U-100 syringe", () => {
  expect(calculate({ vialMg: 5, waterMl: 0.5, dose: 2000, doseUnit: "mcg" }).doseUnits).toBe(20);
  const r = calculate({ vialMg: 5, waterMl: 2, dose: 6000, doseUnit: "mcg" });
  expect(r.doseUnits).toBe(240);
  expect(r.warnings).toContain("units-high");
});

test("invalid input yields NaN and no fields", () => {
  for (const input of [
    { vialMg: 0, waterMl: 2, dose: 250 },
    { vialMg: 5, waterMl: -1, dose: 250 },
    { vialMg: NaN, waterMl: 2, dose: 250 },
    { vialMg: 5, waterMl: 2, dose: 0 },
  ]) {
    const r = calculate(input);
    expect(r.warnings).toEqual(["invalid-input"]);
    expect(Number.isNaN(r.doseUnits)).toBe(true);
    expect(Number.isNaN(r.concMcgPerMl)).toBe(true);
    expect(r.fields).toEqual({});
  }
});

test("doseTable lists units for mg doses", () => {
  expect(doseTable(10, 2, [1, 1.5, 2])).toEqual([
    { dose: "1 mg", units: "20.0 units" },
    { dose: "1.5 mg", units: "30.0 units" },
    { dose: "2 mg", units: "40.0 units" },
  ]);
  expect(doseTable(0, 2, [1])).toEqual([]);
});

test("doseTableText makes one line per dose for a {dose_table} field", async () => {
  const { doseTableText } = await import("../../src/lib/calc/reconstitution");
  expect(doseTableText(10, 2, [1, 1.5, 2])).toBe("1 mg = 20.0 units\n1.5 mg = 30.0 units\n2 mg = 40.0 units");
  expect(doseTableText(10, 2, [])).toBe("");
  expect(doseTableText(0, 2, [1])).toBe("");
});

test("parseDoseList accepts commas, spaces and decimal commas", async () => {
  const { parseDoseList } = await import("../../src/lib/calc/reconstitution");
  expect(parseDoseList("1, 1.5,2")).toEqual([1, 1.5, 2]);
  expect(parseDoseList("0,25; 0,5")).toEqual([0.25, 0.5]);
  expect(parseDoseList(" ")).toEqual([]);
  expect(parseDoseList("abc, 2")).toEqual([2]);
});
