import "@testing-library/jest-dom/vitest";
import "fake-indexeddb/auto";
import { GlobalFonts } from "@napi-rs/canvas";

// Load the app's bundled fonts so text measurements in tests match the real app.
const fonts: [string, string][] = [
  ["inter", "Inter"],
  ["roboto-condensed", "Roboto Condensed"],
  ["noto-sans", "Noto Sans"],
  ["jetbrains-mono", "JetBrains Mono"],
];
for (const [pkg, family] of fonts) {
  for (const w of ["400", "700"]) {
    for (const style of ["normal"]) {
      try {
        GlobalFonts.registerFromPath(`node_modules/@fontsource/${pkg}/files/${pkg}-latin-${w}-${style}.woff2`, family);
      } catch {
        /* some weights/styles don't exist */
      }
    }
  }
}
