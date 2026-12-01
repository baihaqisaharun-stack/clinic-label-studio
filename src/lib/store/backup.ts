import { db, type Drug, type HistoryEntry, type RecentRow } from "./db";
import type { LabelDoc } from "../doc/model";

export const BACKUP_APP = "clinic-label-studio";
export const BACKUP_VERSION = 1;

export interface BackupFile {
  app: typeof BACKUP_APP;
  version: number;
  exportedAt: string;
  data: {
    templates: LabelDoc[];
    drugs: Drug[];
    history: HistoryEntry[];
    recent: RecentRow[];
    kv: { key: string; value: unknown }[];
  };
}

export async function exportBackup(): Promise<BackupFile> {
  const [templates, drugs, history, recent, kv] = await Promise.all([
    db.templates.toArray(),
    db.drugs.toArray(),
    db.history.toArray(),
    db.recent.toArray(),
    db.kv.toArray(),
  ]);
  return { app: BACKUP_APP, version: BACKUP_VERSION, exportedAt: new Date().toISOString(), data: { templates, drugs, history, recent, kv } };
}

const isArr = (x: unknown): x is unknown[] => Array.isArray(x);

export async function importBackup(json: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  const f = json as Partial<BackupFile> | null;
  if (!f || typeof f !== "object" || f.app !== BACKUP_APP) return { ok: false, error: "This is not a Clinic Label Studio backup file." };
  if (f.version !== BACKUP_VERSION) return { ok: false, error: `Unsupported backup version ${String(f.version)}.` };
  const d = f.data;
  if (!d || !isArr(d.templates) || !isArr(d.drugs) || !isArr(d.history) || !isArr(d.recent) || !isArr(d.kv)) {
    return { ok: false, error: "Backup file is incomplete or damaged." };
  }
  try {
    await db.transaction("rw", [db.templates, db.drugs, db.history, db.recent, db.kv], async () => {
      await Promise.all([db.templates.clear(), db.drugs.clear(), db.history.clear(), db.recent.clear(), db.kv.clear()]);
      await db.templates.bulkPut(d.templates);
      await db.drugs.bulkPut(d.drugs);
      await db.history.bulkPut(d.history);
      await db.recent.bulkPut(d.recent);
      await db.kv.bulkPut(d.kv);
    });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: `Restore failed: ${e instanceof Error ? e.message : String(e)}` };
  }
}
