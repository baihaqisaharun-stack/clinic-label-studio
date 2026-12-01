import { createPrinterService } from "./printer";

/** The single app-wide printer connection. */
export const printer = createPrinterService();
