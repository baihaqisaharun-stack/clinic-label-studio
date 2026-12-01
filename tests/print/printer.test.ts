import { get } from "svelte/store";
import { PageColorType } from "@mmote/niimbluelib";
import { createPrinterService, PrintError, labelFromRfid } from "../../src/lib/print/printer";

type Handler = (e: unknown) => void;

function fakeClient(opts: { failOnPage?: number } = {}) {
  const handlers: Record<string, Handler[]> = {};
  let connected = false;
  let pageCalls = 0;
  const task = {
    printInit: vi.fn(async () => {}),
    printPage: vi.fn(async (_img: unknown, _copies: number) => {
      pageCalls++;
      if (opts.failOnPage === pageCalls) throw new Error("Lid open");
    }),
    waitForPageFinished: vi.fn(async () => {}),
    waitForFinished: vi.fn(async () => {}),
    printEnd: vi.fn(async () => true),
  };
  const client = {
    on: (ev: string, h: Handler) => ((handlers[ev] ??= []).push(h), client),
    off: () => client,
    emit: (ev: string, e: unknown) => handlers[ev]?.forEach((h) => h(e)),
    connect: vi.fn(async () => {
      connected = true;
      client.emit("connect", { info: {} });
      return {};
    }),
    disconnect: vi.fn(async () => {
      connected = false;
      client.emit("disconnect", {});
    }),
    isConnected: () => connected,
    getModelMetadata: () => ({ model: "B1_PRO", id: [4097], dpi: 300, printDirection: "top", paperTypes: [1], densityMin: 1, densityMax: 5, densityDefault: 3 }),
    getPrintTaskType: () => "D110M_V4",
    getPrinterInfo: () => ({ batteryPercents: 80, printheadWidth: 576, settings: {} }),
    protocol: { newPrintTask: vi.fn(() => task) },
  };
  return { client, task };
}

function canvas(w = 40, h = 20) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, w, h);
  g.fillStyle = "#000";
  g.fillRect(2, 2, 10, 10);
  return c;
}

test("unsupported when no Web Bluetooth", () => {
  const svc = createPrinterService(() => fakeClient().client as never, () => false);
  expect(get(svc.state).status).toBe("unsupported");
});

test("connect sets model, battery, density range and printhead width", async () => {
  const { client } = fakeClient();
  const svc = createPrinterService(() => client as never, () => true);
  await svc.connect();
  expect(get(svc.state)).toMatchObject({ status: "connected", model: "B1_PRO", batteryPct: 80, densityRange: [1, 5], densityDefault: 3 });
  expect(get(svc.state).printheadMm).toBeCloseTo(48.8, 1);
  client.emit("heartbeat", { data: { batteryPercents: 55, lidClosed: false } });
  expect(get(svc.state)).toMatchObject({ batteryPct: 55, lidClosed: false });
  await svc.disconnect();
  expect(get(svc.state).status).toBe("disconnected");
});

test("encodes with DoubleColor and the detected print task", async () => {
  const { client, task } = fakeClient();
  const svc = createPrinterService(() => client as never, () => true);
  await svc.connect();
  const progress: number[] = [];
  await svc.printPages([{ canvas: canvas(), copies: 2, label: "Label" }], { colorMode: "redblack", density: 3 }, (p) => progress.push(p.pageIndex));
  expect(client.protocol.newPrintTask).toHaveBeenCalledWith("D110M_V4", expect.objectContaining({ totalPages: 2, pageColor: PageColorType.DoubleColor, density: 3 }));
  expect(task.printPage).toHaveBeenCalledTimes(1);
  expect(task.printPage.mock.calls[0][1]).toBe(2);
  expect(task.printEnd).toHaveBeenCalledTimes(1);
  expect(progress).toEqual([0]);
  expect(get(svc.state).status).toBe("connected");
});

test("clamps density and honours a print task override", async () => {
  const { client } = fakeClient();
  const svc = createPrinterService(() => client as never, () => true);
  await svc.connect();
  await svc.printPages([{ canvas: canvas(), copies: 1, label: "x" }], { colorMode: "mono", density: 9, printTask: "B1" });
  expect(client.protocol.newPrintTask).toHaveBeenCalledWith("B1", expect.objectContaining({ density: 5, pageColor: PageColorType.SingleColor }));
});

test("stops and reports failing page", async () => {
  const { client, task } = fakeClient({ failOnPage: 2 });
  const svc = createPrinterService(() => client as never, () => true);
  await svc.connect();
  const pages = [1, 2, 3].map((n) => ({ canvas: canvas(), copies: 1, label: `Row ${n}` }));
  const err = await svc.printPages(pages, { colorMode: "mono", density: 3 }).catch((e) => e);
  expect(err).toBeInstanceOf(PrintError);
  expect(err).toMatchObject({ pageIndex: 1, label: "Row 2" });
  expect(err.message).toContain("Lid open");
  expect(task.printPage).toHaveBeenCalledTimes(2);
  expect(task.printEnd).toHaveBeenCalledTimes(1);
  expect(get(svc.state).status).toBe("connected");
});

test("refuses to print when not connected", async () => {
  const svc = createPrinterService(() => fakeClient().client as never, () => true);
  await expect(svc.printPages([{ canvas: canvas(), copies: 1, label: "x" }], { colorMode: "mono", density: 3 })).rejects.toThrow(/not connected/i);
});

test("detects the loaded label from RFID info", async () => {
  const { client } = fakeClient();
  const svc = createPrinterService(() => client as never, () => true);
  await svc.connect();
  client.emit("rfidinfofetched", { info: { paperInfo: { valid: true, paperWidth: 50, totalHeight: 30 }, labelRfidInfo: { tagPresent: true, allPaper: 230, usedPaper: 30 } } });
  expect(get(svc.detectedLabel)).toEqual({ widthMm: 50, heightMm: 30, remaining: 200 });
});

test("labelFromRfid falls back to pixels and rejects nonsense", () => {
  expect(labelFromRfid({ paperInfo: { valid: true, paperWidthPixel: 472, totalHeightPixel: 236 } } as never, 300)).toEqual({ widthMm: 40, heightMm: 20 });
  expect(labelFromRfid({ paperInfo: { valid: false } } as never, 300)).toBeNull();
  expect(labelFromRfid({ paperInfo: { valid: true, paperWidth: 0, totalHeight: 0 } } as never, 300)).toBeNull();
  expect(labelFromRfid({} as never, 300)).toBeNull();
});

test("prefers the model's printhead pixels for width", async () => {
  const { client } = fakeClient();
  const meta = client.getModelMetadata();
  client.getModelMetadata = () => ({ ...meta, printheadPixels: 567 }) as never;
  const svc = createPrinterService(() => client as never, () => true);
  await svc.connect();
  expect(get(svc.state).printheadMm).toBe(48);
});

test("default availability check looks for Web Bluetooth", async () => {
  const { webBluetoothAvailable } = await import("../../src/lib/print/printer");
  expect(webBluetoothAvailable()).toBe(false);
  Object.defineProperty(navigator, "bluetooth", { value: {}, configurable: true });
  expect(webBluetoothAvailable()).toBe(true);
  delete (navigator as unknown as { bluetooth?: unknown }).bluetooth;
});
