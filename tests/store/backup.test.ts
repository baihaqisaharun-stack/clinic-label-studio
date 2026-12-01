import "fake-indexeddb/auto";
import { db, saveTemplate, saveDrug, setProfile, setSettings, rememberValue, listTemplates, getProfile } from "../../src/lib/store/db";
import { exportBackup, importBackup } from "../../src/lib/store/backup";
import { newDoc } from "../../src/lib/doc/model";

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

test("backup round-trip restores everything", async () => {
  await saveTemplate(newDoc(40, 20, "Peptide"));
  await saveDrug({ id: "x", name: "BPC-157", strengths: ["5 mg"], storage: "2–8 °C" });
  await setProfile({ name: "Klinik Rakiaa", address: "", phone: "", mmc: "78977" });
  await setSettings({ maxPrintWidthMm: 47, density: 3, printTask: "auto" });
  await rememberValue("patient", "Ali");
  const file = await exportBackup();
  expect(file).toMatchObject({ app: "clinic-label-studio", version: 1 });
  const json = JSON.parse(JSON.stringify(file));
  await Promise.all(db.tables.map((t) => t.clear()));
  expect(await importBackup(json)).toEqual({ ok: true });
  expect((await listTemplates()).map((t) => t.name)).toEqual(["Peptide"]);
  expect((await getProfile()).name).toBe("Klinik Rakiaa");
  expect(await exportBackup().then((f) => f.data)).toEqual(file.data);
});

test("import rejects a foreign file and leaves data untouched", async () => {
  await saveTemplate(newDoc(40, 20, "Keep me"));
  expect(await importBackup({ app: "x" })).toMatchObject({ ok: false });
  expect(await importBackup(null)).toMatchObject({ ok: false });
  expect(await importBackup({ app: "clinic-label-studio", version: 99, data: {} })).toMatchObject({ ok: false });
  expect((await listTemplates()).map((t) => t.name)).toEqual(["Keep me"]);
});
