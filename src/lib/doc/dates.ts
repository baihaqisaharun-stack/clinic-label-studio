/** Date-only helpers. ISO strings are `yyyy-MM-dd`; display is `dd/MM/yyyy`. */

const pad = (n: number) => String(n).padStart(2, "0");

export function todayLocal(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function parseIso(iso: string): [number, number, number] | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

export function isIsoDate(iso: string): boolean {
  const p = parseIso(iso);
  if (!p) return false;
  const d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
  return d.getUTCFullYear() === p[0] && d.getUTCMonth() === p[1] - 1 && d.getUTCDate() === p[2];
}

export function addDays(iso: string, n: number): string {
  const p = parseIso(iso);
  if (!p) throw new Error(`Bad date: ${iso}`);
  const d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + n));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function formatDMY(iso: string): string {
  const p = parseIso(iso);
  if (!p) return iso;
  return `${pad(p[2])}/${pad(p[1])}/${p[0]}`;
}

export function parseDMY(s: string): string | null {
  const m = /^\s*(\d{1,2})\/(\d{1,2})\/(\d{4})\s*$/.exec(s);
  if (!m) return null;
  const iso = `${m[3]}-${pad(Number(m[2]))}-${pad(Number(m[1]))}`;
  return isIsoDate(iso) ? iso : null;
}
