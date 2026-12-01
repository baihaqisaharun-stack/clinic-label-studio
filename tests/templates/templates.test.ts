import { BUILTIN_TEMPLATES, SAMPLE_VALUES } from "../../src/lib/templates/builtin";
import { buildTestPage } from "../../src/lib/templates/testPage";
import { renderLabel } from "../../src/lib/render/renderLabel";
import { extractFieldKeys, resolveValues } from "../../src/lib/doc/fields";
import { profile, pixels } from "../render/helpers";

const opts = { maxPrintWidthMm: 48, profile };

test("seven built-in templates with unique ids", () => {
  expect(BUILTIN_TEMPLATES.map((t) => t.id)).toEqual(["peptide-40x20", "peptide-30x15", "peptide-50x30", "medicine-50x30", "vial-40x30", "tube-25x15", "storage-50x30"]);
  for (const t of BUILTIN_TEMPLATES) expect(t.builtin).toBe(true);
  const ids = BUILTIN_TEMPLATES.flatMap((t) => t.elements.map((e) => e.id));
  expect(new Set(ids).size).toBe(ids.length);
});

test("every placeholder is declared as a field", () => {
  for (const t of BUILTIN_TEMPLATES) {
    const declared = t.fields.map((f) => f.key);
    for (const k of extractFieldKeys(t)) expect(declared, `${t.id}: ${k}`).toContain(k);
  }
});

test("required fields match the plan", () => {
  const req = (id: string) => BUILTIN_TEMPLATES.find((t) => t.id === id)!.fields.filter((f) => f.required).map((f) => f.key).sort();
  expect(req("peptide-40x20")).toEqual(["mixed_date", "peptide", "vial_mg"]);
  expect(req("medicine-50x30")).toEqual(["dose", "drug", "patient", "strength"]);
  const pep = BUILTIN_TEMPLATES.find((t) => t.id === "peptide-40x20")!;
  expect(pep.fields.find((f) => f.key === "expiry")?.derive).toEqual({ from: "mixed_date", addDays: 28 });
  expect(JSON.stringify(BUILTIN_TEMPLATES)).not.toMatch(/°F/);
});

test.each(BUILTIN_TEMPLATES.map((t) => [t.id, t] as const))("%s renders with sample values and no warnings", async (_id, t) => {
  const { values, missing } = resolveValues(t, SAMPLE_VALUES, { today: "2026-12-01", profile });
  expect(missing).toEqual([]);
  const r = await renderLabel(t, values, opts);
  expect(r.warnings).toEqual([]);
  expect(pixels(r.canvas).dark + pixels(r.canvas).red).toBeGreaterThan(200);
});

test("storage template uses red and black", async () => {
  const t = BUILTIN_TEMPLATES.find((x) => x.id === "storage-50x30")!;
  expect(t.colorMode).toBe("redblack");
  const { values } = resolveValues(t, SAMPLE_VALUES, { today: "2026-12-01", profile });
  expect(pixels((await renderLabel(t, values, opts)).canvas).red).toBeGreaterThan(100);
});

test("test page renders cleanly for common sizes", async () => {
  for (const [w, h] of [[40, 30], [25, 15]]) {
    const r = await renderLabel(buildTestPage(w, h), {}, opts);
    expect(r.warnings, `${w}x${h}`).toEqual([]);
  }
  // On a 50 mm roll the ruler deliberately runs into the 1 mm margins the printer can't reach.
  const wide = await renderLabel(buildTestPage(50, 30), {}, opts);
  expect(wide.warnings.every((w) => w.kind === "over-width")).toBe(true);
});
