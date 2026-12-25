import { BUILTIN_TEMPLATES, SAMPLE_VALUES, sampleValuesFor } from "../../src/lib/templates/builtin";
import { CATEGORIES } from "../../src/lib/templates/categories";
import { buildTestPage } from "../../src/lib/templates/testPage";
import { renderLabel } from "../../src/lib/render/renderLabel";
import { extractFieldKeys, resolveValues } from "../../src/lib/doc/fields";
import { profile, pixels } from "../render/helpers";

const opts = { maxPrintWidthMm: 48, profile };

const GENERAL_IDS = [
  "spice-jar-30x15", "pantry-jar-40x30", "meal-prep-40x20", "homemade-50x30",
  "storage-box-50x30", "drawer-strip-50x15", "moving-box-50x30", "icon-label-40x20",
  "file-spine-50x15", "tray-label-40x20", "asset-tag-40x20", "name-badge-50x30",
  "address-50x30", "return-address-40x20", "fragile-50x30", "parcel-order-50x30",
  "price-tag-40x30", "sale-price-40x30", "product-label-50x30", "shelf-edge-50x15",
  "gift-tag-40x30", "door-gift-40x30", "raya-50x30", "thank-you-40x20",
  "school-name-40x20", "bottle-strip-50x15", "reward-sticker-40x30", "book-owner-50x30",
  "cable-flag-50x15", "device-owner-25x15", "power-switch-40x20",
  "wifi-qr-50x30", "contact-qr-50x30", "link-qr-40x30", "follow-us-50x30", "menu-qr-40x30",
];

test("library covers clinic and everyday categories, ids unique", () => {
  const ids = BUILTIN_TEMPLATES.map((t) => t.id);
  expect(new Set(ids).size).toBe(ids.length);
  for (const id of ["peptide-40x20", "medicine-50x30", "storage-50x30", "quarantine-40x20", ...GENERAL_IDS]) expect(ids, id).toContain(id);
  for (const t of BUILTIN_TEMPLATES) expect(t.builtin).toBe(true);
  const els = BUILTIN_TEMPLATES.flatMap((t) => t.elements.map((e) => e.id));
  expect(new Set(els).size).toBe(els.length);
});

test("every category is known and has at least three templates", () => {
  const known = CATEGORIES.map((c) => c.id);
  const counts: Record<string, number> = {};
  for (const t of BUILTIN_TEMPLATES) {
    expect(known, t.id).toContain(t.category);
    counts[t.category] = (counts[t.category] ?? 0) + 1;
  }
  for (const c of CATEGORIES) expect(counts[c.id] ?? 0, c.id).toBeGreaterThanOrEqual(3);
});

test("Wi-Fi and contact QR codes are built from fields", () => {
  const wifi = BUILTIN_TEMPLATES.find((t) => t.id === "wifi-qr-50x30")!;
  const qr = wifi.elements.find((e) => e.type === "qr") as { data: string };
  expect(qr.data).toBe("WIFI:T:WPA;S:{ssid};P:{password};;");
  const contact = BUILTIN_TEMPLATES.find((t) => t.id === "contact-qr-50x30")!;
  expect((contact.elements.find((e) => e.type === "qr") as { data: string }).data).toMatch(/^MECARD:N:\{contact_name\};TEL:\{contact_phone\};/);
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
  const { values, missing } = resolveValues(t, sampleValuesFor(t.id), { today: "2026-12-01", profile });
  expect(missing).toEqual([]);
  const r = await renderLabel(t, values, opts);
  expect(r.warnings).toEqual([]);
  expect(pixels(r.canvas).dark + pixels(r.canvas).red).toBeGreaterThan(200);
});

test("red templates are red+black and show red", async () => {
  for (const id of ["external-50x30", "quarantine-40x20", "fragile-50x30", "sale-price-40x30"]) {
    const t = BUILTIN_TEMPLATES.find((x) => x.id === id)!;
    expect(t.colorMode).toBe("redblack");
    const { values } = resolveValues(t, SAMPLE_VALUES, { today: "2026-12-01", profile });
    expect(pixels((await renderLabel(t, values, opts)).canvas).red, id).toBeGreaterThan(100);
  }
});

test("derived dates in new templates", () => {
  const pen = BUILTIN_TEMPLATES.find((t) => t.id === "glp1-pen-40x30")!;
  const { values } = resolveValues(pen, SAMPLE_VALUES, { today: "2026-12-01", profile });
  expect(values.stepup_date).toBe("29/12/2026");
  const mdv = BUILTIN_TEMPLATES.find((t) => t.id === "mdv-30x15")!;
  expect(resolveValues(mdv, SAMPLE_VALUES, { today: "2026-12-01", profile }).values.discard_date).toBe("29/12/2026");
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

test("per-template samples are realistic", () => {
  expect(sampleValuesFor("glp1-pen-40x30")).toMatchObject({ drug: "Semaglutide", dose: "0.25 mg" });
  expect(sampleValuesFor("syrup-50x30").drug).toBe("Paracetamol");
  expect(sampleValuesFor("peptide-40x20")).toEqual(SAMPLE_VALUES);
});
