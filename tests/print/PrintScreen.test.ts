import { render, screen, fireEvent, waitFor } from "@testing-library/svelte";
import { writable } from "svelte/store";
import { db, saveTemplate, listHistory } from "../../src/lib/store/db";
import { getBuiltin } from "../../src/lib/templates/builtin";

const mock = vi.hoisted(() => ({ warnings: [] as { kind: string; elementId?: string; message: string }[] }));

vi.mock("../../src/lib/render/renderLabel", () => ({
  renderLabel: vi.fn(async () => {
    const c = document.createElement("canvas");
    c.width = 10;
    c.height = 10;
    return { canvas: c, warnings: mock.warnings };
  }),
}));

const printPages = vi.fn(async () => {});
vi.mock("../../src/lib/print/instance", async () => {
  const { writable } = await import("svelte/store");
  return {
    printer: {
      state: writable({ status: "connected", model: "B1_PRO", densityRange: [1, 5], densityDefault: 3, batteryPct: 90 }),
      detectedLabel: writable(null),
      connect: vi.fn(),
      disconnect: vi.fn(),
      printPages: (...a: unknown[]) => printPages(...(a as [])),
    },
  };
});

import Print from "../../src/routes/Print.svelte";

beforeEach(async () => {
  mock.warnings = [];
  printPages.mockClear();
  await Promise.all(db.tables.map((t) => t.clear()));
  await saveTemplate({ ...getBuiltin("medicine-50x30")!, id: "m1", builtin: false });
  await saveTemplate({ ...getBuiltin("peptide-50x30")!, id: "p1", builtin: false });
  await saveTemplate({ ...getBuiltin("peptide-40x30-table")!, id: "pt", builtin: false });
  await saveTemplate({ ...getBuiltin("peptide-30x15")!, id: "p30", builtin: false });
});

const printBtn = () => screen.getByRole("button", { name: /^Print/ });

test("print disabled on missing required", async () => {
  render(Print, { props: { id: "m1" } });
  expect(await screen.findByText(/Fill in:.*Patient/)).toBeInTheDocument();
  expect(printBtn()).toBeDisabled();
});

test("print disabled on overflow", async () => {
  mock.warnings = [{ kind: "text-overflow", elementId: "x", message: "Text doesn't fit: Drug and strength" }];
  render(Print, { props: { id: "m1" } });
  expect(await screen.findByText("Text doesn't fit: Drug and strength")).toBeInTheDocument();
  expect(printBtn()).toBeDisabled();
});

test("calc fills form", async () => {
  render(Print, { props: { id: "p1" } });
  await fireEvent.input(await screen.findByLabelText("Vial (mg)"), { target: { value: "5" } });
  await fireEvent.input(screen.getByLabelText("Water added (mL)"), { target: { value: "2" } });
  await fireEvent.input(screen.getByLabelText(/^Dose \(/), { target: { value: "250" } });
  expect(await screen.findByText("0.100 mL × 100 = 10.0 units (U-100)")).toBeInTheDocument();
  await fireEvent.click(screen.getByRole("button", { name: "Use these values" }));
  await waitFor(() => expect(screen.getByLabelText(/^Dose in units/)).toHaveValue("10.0 units"));
  expect(screen.getByLabelText(/^Concentration/)).toHaveValue("2500 mcg/mL");
});

test("prints and records history", async () => {
  render(Print, { props: { id: "m1" } });
  await fireEvent.input(await screen.findByLabelText(/^Patient/), { target: { value: "Ahmad" } });
  await fireEvent.input(screen.getByLabelText(/^Drug/), { target: { value: "Amoxicillin" } });
  await fireEvent.input(screen.getByLabelText(/^Strength/), { target: { value: "500 mg" } });
  await fireEvent.input(screen.getByLabelText(/^Dose \(e\.g/), { target: { value: "1 capsule" } });
  await fireEvent.input(screen.getByLabelText("Copies"), { target: { value: "3" } });
  await waitFor(() => expect(printBtn()).toBeEnabled());
  await fireEvent.click(printBtn());
  await waitFor(() => expect(printPages).toHaveBeenCalledTimes(1));
  const [pages, opts] = printPages.mock.calls[0] as unknown as [{ copies: number }[], { colorMode: string; density: number }];
  expect(pages).toHaveLength(1);
  expect(pages[0].copies).toBe(3);
  expect(opts).toMatchObject({ colorMode: "mono", density: 3 });
  await waitFor(async () => expect(await listHistory()).toHaveLength(1));
  expect((await listHistory())[0].values.patient).toBe("Ahmad");
});

test("calculator fills a multi-line dose table without a single dose", async () => {
  render(Print, { props: { id: "pt" } });
  await fireEvent.input(await screen.findByLabelText("Vial (mg)"), { target: { value: "10" } });
  await fireEvent.input(screen.getByLabelText("Water added (mL)"), { target: { value: "2" } });
  await fireEvent.input(screen.getByLabelText(/^Dose table doses/), { target: { value: "1, 1.5, 2" } });
  await fireEvent.click(await screen.findByRole("button", { name: "Use these values" }));
  const box = screen.getByLabelText(/^Dose table \(use the calculator\)/);
  expect(box.tagName).toBe("TEXTAREA");
  await waitFor(() => expect(box).toHaveValue("1 mg = 20.0 units\n1.5 mg = 30.0 units\n2 mg = 40.0 units"));
  expect(screen.getByLabelText(/^Amount per vial/)).toHaveValue("10 mg");
});

test("warns when the loaded roll doesn't match the label", async () => {
  const { printer } = await import("../../src/lib/print/instance");
  (printer.detectedLabel as unknown as import("svelte/store").Writable<unknown>).set({ widthMm: 40, heightMm: 30 });
  render(Print, { props: { id: "m1" } });
  expect(await screen.findByText(/Loaded roll is 40 × 30 mm but this label prints 50 × 30 mm/)).toBeInTheDocument();
  (printer.detectedLabel as unknown as import("svelte/store").Writable<unknown>).set(null);
});

test("a 30×15 label on a 30×30 roll prints as 2-in-1 by default", async () => {
  const { printer } = await import("../../src/lib/print/instance");
  const { renderLabel } = await import("../../src/lib/render/renderLabel");
  const det = printer.detectedLabel as unknown as import("svelte/store").Writable<unknown>;
  det.set({ widthMm: 30, heightMm: 30 });
  render(Print, { props: { id: "p30" } });
  const box = await screen.findByRole("checkbox", { name: /2-in-1/ });
  expect(box).toBeChecked();
  expect(await screen.findByText(/2-in-1 · prints 30×30 mm/)).toBeInTheDocument();
  await waitFor(() => expect((vi.mocked(renderLabel).mock.calls.at(-1)![0] as { twoUp?: unknown }).twoUp).toEqual({ gapMm: 0, flip: false }));
  expect(screen.queryByText(/Loaded roll is/)).not.toBeInTheDocument();
  await fireEvent.click(box);
  expect(await screen.findByText(/Loaded roll is 30 × 30 mm but this label prints 30 × 15 mm/)).toBeInTheDocument();
  det.set(null);
});

test("history keeps the 2-in-1 setting for reprints", async () => {
  const { printer } = await import("../../src/lib/print/instance");
  const det = printer.detectedLabel as unknown as import("svelte/store").Writable<unknown>;
  det.set({ widthMm: 30, heightMm: 30 });
  render(Print, { props: { id: "p30" } });
  await fireEvent.input(await screen.findByLabelText(/^Peptide/), { target: { value: "BPC-157" } });
  await fireEvent.input(screen.getByLabelText(/^Amount per vial/), { target: { value: "5 mg" } });
  await waitFor(() => expect(printBtn()).toBeEnabled());
  await fireEvent.click(printBtn());
  await waitFor(async () => expect(await listHistory()).toHaveLength(1));
  expect((await listHistory())[0].docSnapshot.twoUp).toEqual({ gapMm: 0, flip: false });
  det.set(null);
});
