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
