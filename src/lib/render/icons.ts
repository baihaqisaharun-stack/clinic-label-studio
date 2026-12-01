import iconData from "./iconData.json";

export type IconNode = [tag: string, attrs: Record<string, string>];
/** Curated Tabler outline icons (MIT). */
export const ICONS = iconData as unknown as Record<string, IconNode[]>;
export const ICON_NAMES = Object.keys(ICONS).sort();

export function iconMarkup(name: string): string {
  return (ICONS[name] ?? []).map(([t, a]) => `<${t} ${Object.entries(a).map(([k, v]) => `${k}="${v}"`).join(" ")}/>`).join("");
}
