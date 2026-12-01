import { writable } from "svelte/store";
import type { ClinicProfile } from "../doc/fields";
import { DEFAULT_PROFILE, DEFAULT_SETTINGS, getProfile, getSettings, setProfile, setSettings, type Settings } from "./db";

export const profile = writable<ClinicProfile>({ ...DEFAULT_PROFILE });
export const settings = writable<Settings>({ ...DEFAULT_SETTINGS });

export async function loadAppState(): Promise<void> {
  profile.set(await getProfile());
  settings.set(await getSettings());
}
export async function saveProfile(p: ClinicProfile): Promise<void> {
  await setProfile(p);
  profile.set(p);
}
export async function saveSettings(s: Settings): Promise<void> {
  await setSettings(s);
  settings.set(s);
}

export const toast = writable<string | null>(null);
let t: ReturnType<typeof setTimeout> | undefined;
export function showToast(msg: string): void {
  toast.set(msg);
  clearTimeout(t);
  t = setTimeout(() => toast.set(null), 2200);
}
