import { render, screen, fireEvent, waitFor } from "@testing-library/svelte";
import { db, getSettings, getProfile } from "../../src/lib/store/db";
vi.mock("../../src/lib/print/instance", async () => {
  const { writable } = await import("svelte/store");
  return { printer: { state: writable({ status: "connected", printheadMm: 48, densityRange: [1, 5], densityDefault: 3 }), detectedLabel: writable({ widthMm: 40, heightMm: 30 }), connect: vi.fn(), disconnect: vi.fn(), printPages: vi.fn() } };
});
import Settings from "../../src/routes/Settings.svelte";
import { loadAppState } from "../../src/lib/store/app";

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
  await loadAppState();
});

test("saving max print width persists", async () => {
  render(Settings);
  const input = await screen.findByLabelText("Max print width (mm)");
  await fireEvent.input(input, { target: { value: "46" } });
  await fireEvent.click(screen.getByRole("button", { name: "Save settings" }));
  await waitFor(async () => expect((await getSettings()).maxPrintWidthMm).toBe(46));
  expect(screen.getByText(/Printer reports 48 mm/)).toBeInTheDocument();
});

test("clinic profile saves", async () => {
  render(Settings);
  await fireEvent.input(await screen.findByLabelText("Clinic name"), { target: { value: "Klinik Rakiaa" } });
  await fireEvent.click(screen.getByRole("button", { name: "Save clinic details" }));
  await waitFor(async () => expect((await getProfile()).name).toBe("Klinik Rakiaa"));
});

test("test page uses the loaded roll size", async () => {
  render(Settings);
  await fireEvent.click(await screen.findByRole("button", { name: /Print test page/ }));
  expect(window.location.hash).toBe("#/print/testpage-40x30");
});
