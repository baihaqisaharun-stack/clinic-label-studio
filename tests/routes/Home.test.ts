import { render, screen, fireEvent, waitFor, within } from "@testing-library/svelte";
import { db, listTemplates, saveTemplate, addHistory } from "../../src/lib/store/db";
import { newDoc } from "../../src/lib/doc/model";

vi.mock("../../src/lib/render/renderLabel", () => ({
  renderLabel: vi.fn(async () => ({ canvas: document.createElement("canvas"), warnings: [] })),
}));
vi.mock("../../src/lib/print/instance", async () => {
  const { writable } = await import("svelte/store");
  return { printer: { state: writable({ status: "unsupported", densityRange: [1, 5], densityDefault: 3 }), detectedLabel: writable(null), connect: vi.fn(), disconnect: vi.fn(), printPages: vi.fn() } };
});
import Home from "../../src/routes/Home.svelte";
import { BUILTIN_TEMPLATES } from "../../src/lib/templates/builtin";
const ALL = BUILTIN_TEMPLATES.length;
const count = (pred: (t: (typeof BUILTIN_TEMPLATES)[number]) => boolean) => BUILTIN_TEMPLATES.filter(pred).length;
import { printer } from "../../src/lib/print/instance";
import type { Writable } from "svelte/store";
const detected = printer.detectedLabel as unknown as Writable<{ widthMm: number; heightMm: number; remaining?: number } | null>;

beforeEach(async () => {
  detected.set(null);
  await Promise.all(db.tables.map((t) => t.clear()));
  window.location.hash = "";
});

test("lists all built-in templates", async () => {
  render(Home);
  const section = await screen.findByRole("region", { name: "Start from a template" });
  await waitFor(() => expect(within(section).getAllByRole("article")).toHaveLength(ALL));
});

test("category chips filter the templates", async () => {
  render(Home);
  const section = await screen.findByRole("region", { name: "Start from a template" });
  await fireEvent.click(within(section).getByRole("button", { name: "Medicine" }));
  await waitFor(() => expect(within(section).getAllByRole("article")).toHaveLength(5));
  await fireEvent.click(within(section).getByRole("button", { name: "Lab" }));
  await waitFor(() => expect(within(section).getAllByRole("article")).toHaveLength(3));
  await fireEvent.click(within(section).getByRole("button", { name: "Kitchen" }));
  await waitFor(() => expect(within(section).getAllByRole("article")).toHaveLength(count((t) => t.category === "kitchen")));
  await fireEvent.click(within(section).getByRole("button", { name: "Clinic" }));
  await waitFor(() => expect(within(section).getAllByRole("article")).toHaveLength(count((t) => ["peptide", "medicine", "vial", "lab", "signs"].includes(t.category))));
  await fireEvent.click(within(section).getByRole("button", { name: "All" }));
  await waitFor(() => expect(within(section).getAllByRole("article")).toHaveLength(ALL));
});

test("with a roll detected, templates that fit it are offered first", async () => {
  detected.set({ widthMm: 40, heightMm: 30, remaining: 180 });
  render(Home);
  const section = await screen.findByRole("region", { name: "Start from a template" });
  const fits = within(section).getByRole("button", { name: /Fits roll 40×30/ });
  expect(fits).toHaveAttribute("aria-pressed", "true");
  await waitFor(() => expect(within(section).getAllByRole("article")).toHaveLength(count((t) => t.widthMm === 40 && t.heightMm === 30)));
  await fireEvent.click(fits);
  await waitFor(() => expect(within(section).getAllByRole("article")).toHaveLength(ALL));
});

test("Edit on a built-in creates a copy and opens it", async () => {
  render(Home);
  const section = await screen.findByRole("region", { name: "Start from a template" });
  const card = (await within(section).findAllByRole("article"))[0];
  await fireEvent.click(within(card).getByRole("button", { name: "Edit" }));
  await waitFor(async () => expect(await listTemplates()).toHaveLength(1));
  const copy = (await listTemplates())[0];
  expect(copy.id).not.toBe("peptide-40x20");
  expect(window.location.hash).toBe(`#/edit/${copy.id}`);
});

test("my labels and recent prints appear; delete asks first", async () => {
  const d = await saveTemplate(newDoc(40, 20, "My vial"));
  await addHistory({ docSnapshot: d, values: { patient: "Ali" }, copies: 2, printedAt: "2026-12-01T10:00:00.000Z" });
  vi.spyOn(window, "confirm").mockReturnValue(true);
  render(Home);
  const mine = await screen.findByRole("region", { name: "My labels" });
  expect(await within(mine).findByText("My vial")).toBeInTheDocument();
  const recent = screen.getByRole("region", { name: "Recent prints" });
  expect(await within(recent).findByText(/Ali/)).toBeInTheDocument();
  await fireEvent.click(within(mine).getByRole("button", { name: "Delete" }));
  await waitFor(async () => expect(await listTemplates()).toHaveLength(0));
});

test("unsupported browser banner", async () => {
  render(Home);
  expect(await screen.findByText(/open this app in Chrome on Android/i)).toBeInTheDocument();
});

test("a 30×30 roll also offers 30×15 templates as 2-in-1", async () => {
  detected.set({ widthMm: 30, heightMm: 30 });
  render(Home);
  const section = await screen.findByRole("region", { name: "Start from a template" });
  await waitFor(() => expect(within(section).getAllByRole("article").length).toBe(count((t) => t.widthMm === 30 && (t.heightMm === 30 || t.heightMm === 15))));
  expect(within(section).getAllByText(/2-in-1/).length).toBeGreaterThan(0);
});
