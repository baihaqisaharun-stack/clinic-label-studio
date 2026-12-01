import { render, screen, fireEvent, waitFor } from "@testing-library/svelte";
import { db, saveTemplate } from "../../src/lib/store/db";
import { getBuiltin } from "../../src/lib/templates/builtin";
import { PrintError } from "../../src/lib/print/printer";

vi.mock("../../src/lib/render/renderLabel", () => ({
  renderLabel: vi.fn(async () => ({ canvas: document.createElement("canvas"), warnings: [] })),
}));
const printPages = vi.fn();
vi.mock("../../src/lib/print/instance", async () => {
  const { writable } = await import("svelte/store");
  return {
    printer: {
      state: writable({ status: "connected", model: "B1_PRO", densityRange: [1, 5], densityDefault: 3 }),
      detectedLabel: writable(null),
      connect: vi.fn(),
      disconnect: vi.fn(),
      printPages: (...a: unknown[]) => printPages(...a),
    },
  };
});
import Batch from "../../src/routes/Batch.svelte";

beforeEach(async () => {
  printPages.mockReset();
  await Promise.all(db.tables.map((t) => t.clear()));
  await saveTemplate({ ...getBuiltin("tube-25x15")!, id: "t1", builtin: false });
});

const CSV = "Patient,Test\nAli,FBC\n,HbA1c\nSiti,Lipid\nRaj,LFT";

async function load() {
  render(Batch, { props: { id: "t1" } });
  await fireEvent.input(await screen.findByLabelText("Paste a list"), { target: { value: CSV } });
  await fireEvent.click(screen.getByRole("button", { name: "Read list" }));
}

test("row missing a required field is excluded and named", async () => {
  await load();
  expect(await screen.findByText("Row 2: missing Patient")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /Print 3 labels/ })).toBeEnabled();
});

test("stops at a failing row and resumes from it", async () => {
  printPages.mockImplementationOnce(async (pages: { label: string }[]) => {
    expect(pages.map((p) => p.label)).toEqual(["Row 1", "Row 3", "Row 4"]);
    throw new PrintError("Lid open", 1, "Row 3");
  });
  printPages.mockImplementationOnce(async () => {});
  await load();
  await fireEvent.click(await screen.findByRole("button", { name: /Print 3 labels/ }));
  expect(await screen.findByText(/Stopped at Row 3/)).toBeInTheDocument();
  expect(screen.getByText(/Row 1 printed/)).toBeInTheDocument();
  await fireEvent.click(screen.getByRole("button", { name: "Resume from Row 3" }));
  await waitFor(() => expect(printPages).toHaveBeenCalledTimes(2));
  expect((printPages.mock.calls[1][0] as { label: string }[]).map((p) => p.label)).toEqual(["Row 3", "Row 4"]);
});

test("copies per row multiply the label count", async () => {
  printPages.mockImplementation(async () => {});
  await load();
  await fireEvent.input(await screen.findByLabelText("Copies per row"), { target: { value: "2" } });
  await fireEvent.click(await screen.findByRole("button", { name: /Print 6 labels/ }));
  await waitFor(() => expect(printPages).toHaveBeenCalledTimes(1));
  expect((printPages.mock.calls[0][0] as { copies: number }[]).every((p) => p.copies === 2)).toBe(true);
});
