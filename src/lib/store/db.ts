import Dexie, { type Table } from "dexie";
import type { LabelDoc } from "../doc/model";
import type { ClinicProfile } from "../doc/fields";
import { uid } from "../doc/model";

export interface Drug {
  id: string;
  name: string;
  strengths: string[];
  storage: string;
  expiryDays?: number;
}
export interface HistoryEntry {
  id: string;
  printedAt: string;
  docSnapshot: LabelDoc;
  values: Record<string, string>;
  copies: number;
}
export interface RecentRow {
  fieldKey: string;
  values: string[];
}
export interface Settings {
  maxPrintWidthMm: number;
  density: number;
  printTask: "auto" | "D110M_V4" | "B1";
}
interface KvRow {
  key: string;
  value: unknown;
}

export const HISTORY_MAX = 500;
export const RECENT_MAX = 10;
export const DEFAULT_SETTINGS: Settings = { maxPrintWidthMm: 48, density: 3, printTask: "auto" };
export const DEFAULT_PROFILE: ClinicProfile = { name: "", address: "", phone: "", mmc: "" };

class LabelDb extends Dexie {
  templates!: Table<LabelDoc, string>;
  drugs!: Table<Drug, string>;
  history!: Table<HistoryEntry, string>;
  recent!: Table<RecentRow, string>;
  kv!: Table<KvRow, string>;
  constructor() {
    super("cls");
    this.version(1).stores({
      templates: "id, updatedAt",
      drugs: "id, name",
      history: "id, printedAt",
      recent: "fieldKey",
      kv: "key",
    });
  }
}

export const db = new LabelDb();

export async function saveTemplate(doc: LabelDoc): Promise<LabelDoc> {
  const saved = { ...structuredClone(doc), builtin: false, updatedAt: new Date().toISOString() };
  await db.templates.put(saved);
  return saved;
}
export async function getTemplate(id: string): Promise<LabelDoc | undefined> {
  return db.templates.get(id);
}
export async function listTemplates(): Promise<LabelDoc[]> {
  return db.templates.orderBy("updatedAt").reverse().toArray();
}
export async function deleteTemplate(id: string): Promise<void> {
  await db.templates.delete(id);
}

export async function addHistory(entry: Omit<HistoryEntry, "id"> & { id?: string }): Promise<void> {
  await db.transaction("rw", db.history, async () => {
    await db.history.put({ ...entry, id: entry.id ?? uid("h"), docSnapshot: structuredClone(entry.docSnapshot) });
    const n = await db.history.count();
    if (n > HISTORY_MAX) {
      const old = await db.history.orderBy("printedAt").limit(n - HISTORY_MAX).primaryKeys();
      await db.history.bulkDelete(old);
    }
  });
}
export async function listHistory(limit = 50): Promise<HistoryEntry[]> {
  return db.history.orderBy("printedAt").reverse().limit(limit).toArray();
}
export async function getHistory(id: string): Promise<HistoryEntry | undefined> {
  return db.history.get(id);
}

export async function rememberValue(fieldKey: string, value: string): Promise<void> {
  const v = value.trim();
  if (!v) return;
  await db.transaction("rw", db.recent, async () => {
    const row = await db.recent.get(fieldKey);
    const values = [v, ...(row?.values ?? []).filter((x) => x !== v)].slice(0, RECENT_MAX);
    await db.recent.put({ fieldKey, values });
  });
}
export async function recentValues(fieldKey: string): Promise<string[]> {
  return (await db.recent.get(fieldKey))?.values ?? [];
}

async function getKv<T>(key: string, fallback: T): Promise<T> {
  const row = await db.kv.get(key);
  return row ? { ...fallback, ...(row.value as T) } : { ...fallback };
}
export const getProfile = () => getKv<ClinicProfile>("profile", DEFAULT_PROFILE);
export const setProfile = async (p: ClinicProfile) => void (await db.kv.put({ key: "profile", value: p }));
export const getSettings = () => getKv<Settings>("settings", DEFAULT_SETTINGS);
export const setSettings = async (s: Settings) => void (await db.kv.put({ key: "settings", value: s }));

export async function listDrugs(): Promise<Drug[]> {
  return db.drugs.orderBy("name").toArray();
}
export async function saveDrug(d: Drug): Promise<void> {
  await db.drugs.put(d);
}
export async function deleteDrug(id: string): Promise<void> {
  await db.drugs.delete(id);
}
