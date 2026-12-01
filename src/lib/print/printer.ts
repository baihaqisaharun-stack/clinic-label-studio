import { writable, type Readable } from "svelte/store";
import {
  ImageEncoder,
  NiimbotBluetoothClient,
  PageColorType,
  type CombinedRfidInfo,
  type NiimbotAbstractClient,
  type PrintTaskName,
} from "@mmote/niimbluelib";

export type PrinterStatus = "unsupported" | "disconnected" | "connecting" | "connected" | "printing" | "error";
export interface PrinterState {
  status: PrinterStatus;
  model?: string;
  batteryPct?: number;
  lidClosed?: boolean;
  paperInserted?: boolean;
  densityRange: [number, number];
  densityDefault: number;
  /** Printhead width reported by the printer, in mm. */
  printheadMm?: number;
  error?: string;
}
export interface PrintPage {
  canvas: HTMLCanvasElement;
  copies: number;
  label: string;
}
export interface PrintOptions {
  density: number;
  colorMode: "mono" | "redblack";
  printTask?: PrintTaskName;
}
export interface PrintProgress {
  pageIndex: number;
  pagesTotal: number;
  label: string;
}
export interface DetectedLabel {
  widthMm: number;
  heightMm: number;
  remaining?: number;
}

export class PrintError extends Error {
  constructor(
    message: string,
    public pageIndex: number,
    public label: string,
  ) {
    super(message);
    this.name = "PrintError";
  }
}

const FALLBACK_TASK: PrintTaskName = "D110M_V4";
const headMm = (px: number | undefined, dpi: number) => (px && px > 0 ? Math.round((px / (dpi / 25.4)) * 10) / 10 : undefined);
const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Turn the printer's paper/RFID report into a label size in whole mm, or null if it doesn't look valid. */
export function labelFromRfid(info: CombinedRfidInfo, dpi: number): DetectedLabel | null {
  const p = info?.paperInfo;
  if (!p?.valid) return null;
  const dpm = dpi / 25.4;
  const w = p.paperWidth && p.paperWidth > 0 ? p.paperWidth : p.paperWidthPixel ? p.paperWidthPixel / dpm : 0;
  const h = p.totalHeight && p.totalHeight > 0 ? p.totalHeight : p.totalHeightPixel ? p.totalHeightPixel / dpm : 0;
  const widthMm = Math.round(w);
  const heightMm = Math.round(h);
  if (widthMm < 10 || widthMm > 60 || heightMm < 5 || heightMm > 200) return null;
  const out: DetectedLabel = { widthMm, heightMm };
  const tag = info.labelRfidInfo;
  if (tag?.tagPresent && Number.isFinite(tag.allPaper) && Number.isFinite(tag.usedPaper) && tag.allPaper > 0) {
    out.remaining = Math.max(0, tag.allPaper - tag.usedPaper);
  }
  return out;
}

/** Web Bluetooth is only in Chrome-family browsers on Android/desktop, over HTTPS. */
export function webBluetoothAvailable(): boolean {
  return typeof navigator !== "undefined" && !!(navigator as Navigator & { bluetooth?: unknown }).bluetooth;
}

export function createPrinterService(
  factory: () => NiimbotAbstractClient = () => new NiimbotBluetoothClient(),
  isAvailable: () => boolean = webBluetoothAvailable,
) {
  const base: PrinterState = { status: isAvailable() ? "disconnected" : "unsupported", densityRange: [1, 5], densityDefault: 3 };
  const state = writable<PrinterState>(base);
  const detectedLabel = writable<DetectedLabel | null>(null);
  let client: NiimbotAbstractClient | null = null;
  let dpi = 300;

  const patch = (p: Partial<PrinterState>) => state.update((s) => ({ ...s, ...p }));

  function attach(c: NiimbotAbstractClient) {
    c.on("disconnect", () => {
      detectedLabel.set(null);
      state.update((s) => ({ ...s, status: s.status === "unsupported" ? s.status : "disconnected", model: undefined, batteryPct: undefined }));
    });
    c.on("heartbeat", (e) => {
      const d = e.data;
      patch({
        ...(d.batteryPercents !== undefined ? { batteryPct: d.batteryPercents } : {}),
        ...(d.lidClosed !== undefined ? { lidClosed: d.lidClosed } : {}),
        ...(d.paperInserted !== undefined ? { paperInserted: d.paperInserted } : {}),
      });
    });
    c.on("rfidinfofetched", (e) => detectedLabel.set(labelFromRfid(e.info, dpi)));
  }

  async function connect(): Promise<void> {
    if (!isAvailable()) {
      patch({ status: "unsupported" });
      throw new Error("Web Bluetooth is not available. Open this app in Chrome on Android.");
    }
    patch({ status: "connecting", error: undefined });
    try {
      if (client?.isConnected()) await client.disconnect();
      client = factory();
      attach(client);
      await client.connect();
      const meta = client.getModelMetadata();
      const info = client.getPrinterInfo();
      dpi = meta?.dpi ?? 300;
      patch({
        status: "connected",
        model: meta?.model ?? (info.modelId !== undefined ? `Model ${info.modelId}` : "NIIMBOT"),
        batteryPct: info.batteryPercents,
        densityRange: meta ? [meta.densityMin, meta.densityMax] : [1, 5],
        densityDefault: meta?.densityDefault ?? 3,
        printheadMm: headMm((meta as { printheadPixels?: number } | undefined)?.printheadPixels ?? info.printheadWidth, dpi),
      });
    } catch (e) {
      patch({ status: "error", error: errMsg(e) });
      throw e;
    }
  }

  async function disconnect(): Promise<void> {
    await client?.disconnect();
    patch({ status: "disconnected" });
  }

  async function printPages(pages: PrintPage[], opts: PrintOptions, onProgress?: (p: PrintProgress) => void): Promise<void> {
    if (!client || !client.isConnected()) throw new Error("Printer not connected");
    const c = client;
    const meta = c.getModelMetadata();
    let range: [number, number] = [1, 5];
    state.update((s) => ((range = s.densityRange), { ...s, status: "printing", error: undefined }));
    const density = Math.min(range[1], Math.max(range[0], Math.round(opts.density)));
    const pageColor = opts.colorMode === "redblack" ? PageColorType.DoubleColor : PageColorType.SingleColor;
    const totalPages = pages.reduce((n, p) => n + p.copies, 0);
    const task = c.protocol.newPrintTask(opts.printTask ?? c.getPrintTaskType() ?? FALLBACK_TASK, {
      totalPages,
      density,
      pageColor,
      statusPollIntervalMs: 100,
      statusTimeoutMs: 8_000,
    });
    let current = -1;
    try {
      await task.printInit();
      for (let i = 0; i < pages.length; i++) {
        current = i;
        const encoded = ImageEncoder.encodeCanvas(pages[i].canvas, pageColor, meta?.printDirection ?? "top");
        await task.printPage(encoded, pages[i].copies);
        await task.waitForPageFinished();
        onProgress?.({ pageIndex: i, pagesTotal: pages.length, label: pages[i].label });
      }
      await task.waitForFinished();
    } catch (e) {
      const idx = Math.max(0, current);
      throw new PrintError(errMsg(e), idx, pages[idx]?.label ?? "");
    } finally {
      try {
        await task.printEnd();
      } catch {
        /* printer may already be gone */
      }
      patch({ status: c.isConnected() ? "connected" : "disconnected" });
    }
  }

  return {
    state: state as Readable<PrinterState>,
    detectedLabel: detectedLabel as Readable<DetectedLabel | null>,
    connect,
    disconnect,
    printPages,
  };
}

export type PrinterService = ReturnType<typeof createPrinterService>;
