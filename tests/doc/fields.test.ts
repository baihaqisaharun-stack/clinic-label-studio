import { extractFieldKeys, resolveValues, fillText } from "../../src/lib/doc/fields";
import { newDoc, newElement, type TextEl, type FieldDef } from "../../src/lib/doc/model";

const profile = { name: "Klinik Rakiaa", address: "Putra Heights", phone: "03-0000", mmc: "78977" };

function docWithText(text: string, fields: FieldDef[] = []) {
  const d = newDoc(40, 20, "t");
  const t = newElement("text", { x: 1, y: 1 }) as TextEl;
  t.text = text;
  d.elements.push(t);
  d.fields = fields;
  return d;
}

test("newElement text has sensible defaults including amendment flags", () => {
  const t = newElement("text", { x: 2, y: 3 }) as TextEl;
  expect(t).toMatchObject({ type: "text", x: 2, y: 3, color: "black", fontFamily: "Inter", fontSizePt: 10, autoFit: true, vertical: false, inverted: false });
  expect(t.id).toBeTruthy();
});

test("extractFieldKeys finds placeholders, skipping clinic.* and today tokens", () => {
  const d = docWithText("{drug} {strength}\nExp {expiry} {clinic.name} {today+7} {today}");
  const qr = newElement("qr", { x: 0, y: 0 });
  (qr as { data: string }).data = "{batch} {drug}";
  d.elements.push(qr);
  expect(extractFieldKeys(d)).toEqual(["drug", "strength", "expiry", "batch"]);
});

test("resolveValues derives dates, formats them and reports missing required", () => {
  const d = docWithText("{patient} {mixed_date} {expiry}", [
    { key: "patient", label: "Patient", type: "text", required: true },
    { key: "mixed_date", label: "Mixed", type: "date", required: true },
    { key: "expiry", label: "Expiry", type: "date", required: false, derive: { from: "mixed_date", addDays: 28 } },
  ]);
  const r = resolveValues(d, { mixed_date: "2026-12-01" }, { today: "2026-12-01", profile });
  expect(r.values.expiry).toBe("29/12/2026");
  expect(r.values.mixed_date).toBe("01/12/2026");
  expect(r.values["clinic.name"]).toBe("Klinik Rakiaa");
  expect(r.values.today).toBe("01/12/2026");
  expect(r.missing).toEqual(["patient"]);
});

test("resolveValues applies defaults and today+N", () => {
  const d = docWithText("{storage} {today+28}", [{ key: "storage", label: "Storage", type: "text", required: false, default: "Keep 2–8 °C" }]);
  const r = resolveValues(d, {}, { today: "2026-12-01", profile });
  expect(r.values.storage).toBe("Keep 2–8 °C");
  expect(r.values["today+28"]).toBe("29/12/2026");
});

test("fillText replaces known keys and blanks unknown ones", () => {
  expect(fillText("{a}-{b}-{today}", { a: "1", today: "01/12/2026" })).toBe("1--01/12/2026");
  expect(fillText("no tokens", {})).toBe("no tokens");
  expect(fillText("{clinic.name}", { "clinic.name": "X" })).toBe("X");
});
