import "fake-indexeddb/auto";
import { db, saveTemplate, listTemplates, deleteTemplate, addHistory, listHistory, rememberValue, recentValues, getProfile, setProfile, getSettings, setSettings, listDrugs, saveDrug, deleteDrug, HISTORY_MAX } from "../../src/lib/store/db";
import { newDoc } from "../../src/lib/doc/model";

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

test("templates save, list newest first, delete", async () => {
  const a = newDoc(40, 20, "A");
  const b = newDoc(40, 20, "B");
  await saveTemplate(a);
  await new Promise((r) => setTimeout(r, 5));
  await saveTemplate(b);
  expect((await listTemplates()).map((t) => t.name)).toEqual(["B", "A"]);
  await deleteTemplate(a.id);
  expect((await listTemplates()).map((t) => t.name)).toEqual(["B"]);
});

test("rememberValue keeps newest 10 without duplicates", async () => {
  for (let i = 0; i < 12; i++) await rememberValue("drug", `D${i}`);
  await rememberValue("drug", "D5");
  const v = await recentValues("drug");
  expect(v).toHaveLength(10);
  expect(v[0]).toBe("D5");
  expect(v.filter((x) => x === "D5")).toHaveLength(1);
  expect(await rememberValue("drug", "  ")).toBeUndefined();
  expect(await recentValues("unknown")).toEqual([]);
});

test("history keeps the newest entries up to the cap", async () => {
  const d = newDoc(40, 20, "H");
  for (let i = 0; i < HISTORY_MAX + 3; i++) await addHistory({ docSnapshot: d, values: { n: String(i) }, copies: 1, printedAt: new Date(2026, 0, 1, 0, 0, i).toISOString() });
  expect(await db.history.count()).toBe(HISTORY_MAX);
  const recent = await listHistory(2);
  expect(recent.map((h) => h.values.n)).toEqual([String(HISTORY_MAX + 2), String(HISTORY_MAX + 1)]);
});

test("settings and profile have defaults and persist", async () => {
  expect(await getSettings()).toEqual({ maxPrintWidthMm: 48, density: 3, printTask: "auto" });
  await setSettings({ maxPrintWidthMm: 46, density: 4, printTask: "B1" });
  expect((await getSettings()).maxPrintWidthMm).toBe(46);
  expect(await getProfile()).toEqual({ name: "", address: "", phone: "", mmc: "" });
  await setProfile({ name: "Klinik Rakiaa", address: "Putra Heights", phone: "03", mmc: "78977" });
  expect((await getProfile()).name).toBe("Klinik Rakiaa");
});

test("drug list CRUD sorted by name", async () => {
  await saveDrug({ id: "b", name: "BPC-157", strengths: ["5 mg"], storage: "Keep 2–8 °C", expiryDays: 28 });
  await saveDrug({ id: "a", name: "Amoxicillin", strengths: ["250 mg", "500 mg"], storage: "Room temp" });
  expect((await listDrugs()).map((d) => d.name)).toEqual(["Amoxicillin", "BPC-157"]);
  await deleteDrug("a");
  expect((await listDrugs()).map((d) => d.id)).toEqual(["b"]);
});
