import { writable } from "svelte/store";

export type RouteName = "home" | "edit" | "print" | "batch" | "library" | "settings" | "about";
export interface Route {
  name: RouteName;
  params: Record<string, string>;
}

const withId: RouteName[] = ["edit", "print", "batch"];
const plain: RouteName[] = ["library", "settings", "about"];

export function parseHash(hash: string): Route {
  const parts = hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  const [head, id] = parts;
  if (head && withId.includes(head as RouteName) && id) {
    return { name: head as RouteName, params: { id: decodeURIComponent(id) } };
  }
  if (head && plain.includes(head as RouteName)) {
    return { name: head as RouteName, params: {} };
  }
  return { name: "home", params: {} };
}

const initial = typeof window !== "undefined" ? parseHash(window.location.hash) : parseHash("");
export const route = writable<Route>(initial);

if (typeof window !== "undefined") {
  window.addEventListener("hashchange", () => route.set(parseHash(window.location.hash)));
}

export function go(path: string): void {
  const hash = path.startsWith("#") ? path : `#${path.startsWith("/") ? path : "/" + path}`;
  if (typeof window !== "undefined") {
    if (window.location.hash === hash) route.set(parseHash(hash));
    else window.location.hash = hash;
  } else {
    route.set(parseHash(hash));
  }
}
