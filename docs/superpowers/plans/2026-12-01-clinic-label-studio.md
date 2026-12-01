# Clinic Label Studio Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an installable web app (PWA) for Android Chrome that lets Dr Baihaqi design clinic labels (vials, peptides, medicines) in a Canva-like editor and print them over Bluetooth to his China-version NIIMBOT B1 Pro, bypassing the region-locked official app.

**Architecture:** A static Svelte 5 + TypeScript SPA. The label document is a plain JSON model in millimetres. A single `elementToFabric()` path turns that model into fabric.js objects. The editor uses it at screen scale and the print renderer uses it at 300 dpi, so the preview and the print cannot drift apart. The rendered canvas is quantized to pure white/black/red and handed to `@mmote/niimbluelib`, which encodes it and drives the printer over Web Bluetooth. All data lives on the phone in IndexedDB.

**Tech Stack:**
- Build and language: Vite 7, Svelte 5, TypeScript
- Editor: fabric 7
- Printer: `@mmote/niimbluelib` (pinned exact, `-E`)
- Storage: Dexie (IndexedDB)
- Codes: `qrcode`, `jsbarcode`
- CSV: `papaparse`
- Icons: `@tabler/icons` (SVG)
- Fonts: `@fontsource/{inter,roboto-condensed,noto-sans,jetbrains-mono}`
- PWA: `vite-plugin-pwa`
- Tests: Vitest, `@testing-library/svelte`, `fake-indexeddb`, `canvas` (node, for fabric/node in tests)

**Spec:** `docs/2026-12-01-clinic-label-studio-design.md`

## Global Constraints

- Target: Android Chrome (Web Bluetooth). No iPhone support. Served over HTTPS (GitHub Pages).
- **No network calls with label data.** There are no analytics, CDNs or third-party fetches at runtime; all assets are bundled and precached.
- Printer: B1 Pro = niimbluelib model `B1_PRO`, 300 dpi, `printDirection: "top"`, density 1–5 (default 3), auto print task `D110M_V4` (fallback option `B1`).
- Print dots per mm = 300 / 25.4. Colours sent to the encoder must be exactly `0xffffff` (white), `0x000000` (black) and `0xff0000` (red); any non-white pixel prints black.
- `MAX_PRINT_WIDTH_MM = 48`, editable in Settings. The model metadata has no printhead width, so the test page is used to verify it. This deviates from spec §5 ("width comes from model data"): the data doesn't exist.
- Red + black is labelled **"beta"** in the UI until Dr Baihaqi confirms it on his unit.
- Calculator does arithmetic only, never suggests a dose, always shows its working. Units are shown to 1 decimal place.
- Dates are displayed as `dd/MM/yyyy` and stored as ISO `yyyy-MM-dd`. Date arithmetic is date-only (no time component).
- The UI is in English. Credit "NiimBlueLib by MultiMote (MIT)" on the About screen, and ship the LICENSE text.
- Templates, icons and fonts must be original or open-licensed. No NIIMBOT assets.

## Review Focus

1. **Text too long for its box even at the minimum font size.** Printing is blocked, and the user is told which element/field doesn't fit. Text is never silently clipped. *(Task 5 test `blocks overflow at min size`, Task 10 test `print disabled on overflow`)*
2. **Design wider than the printable width (e.g. a 50 mm roll), or elements outside the label.** A warning appears and the preview shows exactly what will be clipped. *(Task 5 test `warns out-of-bounds and over-width`)*
3. **Dates across month/year end, and just after midnight in Malaysia.** 31/12/2026 + 28 days = 28/01/2027. "Today" at 00:30 MYT is that local date. *(Task 2 tests `addDays crosses year`, `today uses local date`)*
4. **Printer disconnects or lid opens mid-batch.** Printing stops and reports which row/copy failed. `printEnd()` is still called and the app stays usable. *(Task 6 test `stops and reports failing page`)*
5. **CSV pasted from Excel.** It may have a BOM, semicolons, quoted commas, blank trailing lines, or a required field with no mapped column. *(Task 11 tests)*

## Amendment A (1 Dec, after the NIIMBOT screenshots; spec §10b)

These changes apply to the tasks below and take precedence over them where they conflict.

- **Task 2 (model):**
  - `TextEl` gains `vertical:boolean` and `inverted:boolean` (white text on a black/red box filling the element).
  - `RectEl.fill` becomes `'none'|'solid'|'shade25'|'shade50'`; `EllipseEl.fill` takes the same values.
  - New `DoseTableEl = ElementBase & {type:'dosetable'; rows:{dose:string; units:string}[]; fontSizePt:number}`, added to `LabelElement`.
  - The "Time" button inserts a `TextEl` with `{today}`; `{today+N}` tokens are already supported.
- **Task 3 (calc):**
  - `CalcInput` gains `doseUnit:'mcg'|'mg'` (default `'mcg'`). `doseMcg` is renamed `dose` and converted when the unit is mg.
  - New `doseTable(vialMg:number, waterMl:number, dosesMg:number[]): {dose:string; units:string}[]`.
  - Tests: `doseTable(10,2,[1,1.5,2])` → `[{dose:'1 mg',units:'20.0 units'},{dose:'1.5 mg',units:'30.0 units'},{dose:'2 mg',units:'40.0 units'}]`; `{vialMg:5,waterMl:2,dose:0.25,doseUnit:'mg'}` → 10.0 units.
- **Task 5 (render):**
  - `shade25`/`shade50` are drawn as a fabric `Pattern` of pure-colour dots (a 2×2 tile: one dot for 25%, a checkerboard for 50%), never as grey.
  - Inverted text: a filled box in the element colour, with white text.
  - Vertical text: rotated 90° with autofit on the swapped box.
  - Tests: a `shade50` rect has a 0.4–0.6 dark ratio inside its box after quantize; inverted text has mostly dark pixels in its box.
- **Task 6 (printer):**
  - Add `detectedLabel: Readable<{widthMm:number; heightMm:number; remaining?:number}|null>`, populated from the client `rfidinfofetched` event.
  - Data sources: `paperInfo.paperWidth`/`totalHeight` (mm) when present, else `paperWidthPixel`/`totalHeightPixel` ÷ (dpi/25.4). `remaining = allPaper − usedPaper` when `tagPresent`.
  - Test with a fake `rfidinfofetched` payload.
- **Task 9 (editor UI):**
  - Layout as spec §10b: top bar (✕, undo, redo, size picker showing "50×30", settings); canvas; bottom sheet with tabs Add | Templates | Data Source; bottom Save | Print bar.
  - Add grid: Text, Time, Image, Icon, Barcode, QR, Shape, Line, Dose table.
  - When `detectedLabel` differs from the doc size, a banner offers "Use 50×30 (loaded roll)".
- **Task 8 (templates):** the peptide templates use the bar + shaded-band + inverted style; storage text is in °C.
- **Task 12 (Home):** a printer card (Connect, model, battery, detected label, remaining) and Template / My templates / Print History, matching NIIMBOT's order.

---

## File Structure

```
clinic-label-studio/
  index.html, vite.config.ts, svelte.config.js, tsconfig.json, package.json
  .github/workflows/deploy.yml
  public/icons/icon-192.png, icon-512.png, LICENSE-niimbluelib.txt
  src/main.ts, src/App.svelte, src/router.ts
  src/lib/label/units.ts           mm↔dots, presets, size validation
  src/lib/doc/model.ts             LabelDoc / Element / FieldDef types, newDoc()
  src/lib/doc/fields.ts            placeholder extract/fill, derived fields
  src/lib/doc/dates.ts             date-only helpers
  src/lib/calc/reconstitution.ts   peptide mixing calculator
  src/lib/print/rasterize.ts       quantize + dither
  src/lib/render/elementToFabric.ts shared model→fabric (editor + print)
  src/lib/render/autofit.ts        text autofit
  src/lib/render/renderLabel.ts    300-dpi render + warnings
  src/lib/print/printer.ts         niimbluelib wrapper + state store
  src/lib/store/db.ts              Dexie schema + repos
  src/lib/store/backup.ts          export/import
  src/lib/templates/builtin.ts     original clinic templates
  src/lib/templates/testPage.ts    calibration page
  src/lib/editor/history.ts        undo/redo
  src/lib/editor/snap.ts           snapping/guides
  src/lib/batch/csv.ts             parse + map
  src/routes/Home.svelte, Editor.svelte, Print.svelte, Batch.svelte, Library.svelte, Settings.svelte, About.svelte
  src/components/…                 toolbar, panels, PrinterChip, FieldForm, CalcPanel, PreviewCanvas
  tests/…                          mirrors src/lib
```

---

### Task 1: Project scaffold, PWA and deploy pipeline

**Files:**
- Create: `package.json`, `vite.config.ts`, `svelte.config.js`, `tsconfig.json`, `index.html`, `src/main.ts`, `src/App.svelte`, `src/router.ts`, `.github/workflows/deploy.yml`, `public/icons/*`
- Test: `tests/app.test.ts`

**Interfaces:**
- Produces: `router.ts` exports a `route` store of `{ name: 'home'|'edit'|'print'|'batch'|'library'|'settings'|'about', params: Record<string,string> }` parsed from the hash (`#/edit/:id`, `#/print/:id`, `#/batch/:id`), plus `go(path: string): void`.

- [ ] **Step 1: Scaffold** with `npm create vite@latest . -- --template svelte-ts`, then add the dependencies listed in Tech Stack (niimbluelib with `npm install -E @mmote/niimbluelib`). Set up Vitest with the `jsdom` environment plus `canvas`.
- [ ] **Step 2: Write failing test** `tests/app.test.ts`:
  - `parses hash routes`: `#/edit/abc` → `{name:'edit', params:{id:'abc'}}`; `''` → `home`; unknown → `home`.
  - `App renders home title`: render `App`, expect the text "Clinic Label Studio".
- [ ] **Step 3: Run** `npx vitest run tests/app.test.ts`. Expected: FAIL.
- [ ] **Step 4: Implement `router.ts` and the `App.svelte` shell** (top bar with the title, route outlet).
  - `vite.config.ts`:
    - `base: '/clinic-label-studio/'`
    - `VitePWA` with `registerType:'autoUpdate'`
    - manifest: name "Clinic Label Studio", short_name "Label Studio", `display:'standalone'`, `theme_color:'#0f766e'`, icons 192/512
    - workbox `globPatterns` include `**/*.{js,css,html,woff2,png,svg}`
  - Icons: an original simple vial glyph PNG.
- [ ] **Step 5: Add `deploy.yml`**: on push to `main`, `npm ci && npm test -- --run && npm run build`, then upload `dist` with `actions/upload-pages-artifact` and `actions/deploy-pages`.
- [ ] **Step 6: Run** `npx vitest run && npm run build`. Expected: tests PASS, `dist/manifest.webmanifest` and `dist/sw.js` exist.
- [ ] **Step 7: Commit** with the message `chore: scaffold app, PWA and Pages deploy`.

### Task 2: Units, document model, fields and dates

**Files:**
- Create: `src/lib/label/units.ts`, `src/lib/doc/model.ts`, `src/lib/doc/fields.ts`, `src/lib/doc/dates.ts`
- Test: `tests/label/units.test.ts`, `tests/doc/fields.test.ts`, `tests/doc/dates.test.ts`

**Interfaces:**
- Produces (`units.ts`):
  - `DPI = 300`
  - `mmToDots(mm: number, dpi = DPI): number` (rounded)
  - `ptToDots(pt: number, dpi = DPI): number`
  - `LABEL_PRESETS: {id:string; widthMm:number; heightMm:number; label:string}[]` = 50×30, 40×30, 40×20, 30×20, 30×15, 25×15, 50×15 (width = across the printhead)
  - `validateSize(widthMm, heightMm, maxPrintWidthMm): {ok:boolean; errors:string[]; printableWidthMm:number}`, with width 10–60 and length 10–200; `printableWidthMm = min(width, maxPrintWidthMm)`
- Produces (`model.ts`):
  ```ts
  type InkColor = 'black' | 'red';
  interface ElementBase { id:string; name:string; x:number; y:number; w:number; h:number; rotation:number; color:InkColor; locked:boolean; hidden:boolean } // mm, degrees
  type TextEl    = ElementBase & { type:'text'; text:string; fontFamily:FontFamily; fontSizePt:number; bold:boolean; italic:boolean; align:'left'|'center'|'right'; autoFit:boolean; lineHeight:number };
  type RectEl    = ElementBase & { type:'rect'; strokeMm:number; fill:boolean; radiusMm:number };
  type EllipseEl = ElementBase & { type:'ellipse'; strokeMm:number; fill:boolean };
  type LineEl    = ElementBase & { type:'line'; strokeMm:number };
  type ImageEl   = ElementBase & { type:'image'; src:string /* dataURL or 'profile:logo' */; dither:'floyd'|'threshold'; invert:boolean };
  type QrEl      = ElementBase & { type:'qr'; data:string; ecc:'L'|'M'|'Q'|'H' };
  type BarcodeEl = ElementBase & { type:'barcode'; data:string; format:'CODE128'|'EAN13'; showText:boolean };
  type IconEl    = ElementBase & { type:'icon'; icon:string /* tabler name */ };
  type LabelElement = TextEl|RectEl|EllipseEl|LineEl|ImageEl|QrEl|BarcodeEl|IconEl;
  type FontFamily = 'Inter'|'Roboto Condensed'|'Noto Sans'|'JetBrains Mono';
  interface FieldDef { key:string; label:string; type:'text'|'number'|'date'|'list'; required:boolean; default?:string; listSource?:'drugs'; derive?:{ from:string; addDays:number } }
  interface LabelDoc { id:string; name:string; category:'peptide'|'medicine'|'vial'|'tube'|'storage'|'custom'; widthMm:number; heightMm:number; colorMode:'mono'|'redblack'; elements:LabelElement[]; fields:FieldDef[]; updatedAt:string; builtin?:boolean }
  newDoc(widthMm:number, heightMm:number, name?:string): LabelDoc
  newElement(type: LabelElement['type'], at:{x:number;y:number}): LabelElement  // sensible defaults: text 10pt Inter black autoFit
  ```
- Produces (`fields.ts`):
  - `extractFieldKeys(doc: LabelDoc): string[]`: unique keys from `{key}` in text/qr/barcode data, excluding `clinic.*` and `today`/`today+N`.
  - `resolveValues(doc, input: Record<string,string>, ctx:{today:string; profile:ClinicProfile}): {values:Record<string,string>; missing:string[]}`
    - applies defaults and `derive`;
    - date fields are formatted `dd/MM/yyyy`;
    - `missing` = required keys that are still empty.
  - `fillText(template:string, values:Record<string,string>): string`: unknown keys become `''`.
  - `ClinicProfile = {name:string; address:string; phone:string; mmc:string; logo?:string}` (exported here); exposed as `clinic.name` and so on.
- Produces (`dates.ts`): `todayLocal(now?: Date): string` (ISO, local timezone), `addDays(iso:string, n:number): string`, `formatDMY(iso:string): string`, `parseDMY(s:string): string|null`.

- [ ] **Step 1: Write failing tests:**
  - `mmToDots(48) === 567`; `mmToDots(25.4) === 300`; `ptToDots(72) === 300`.
  - `validateSize(50,30,48)` → `ok:true`, `printableWidthMm:48`; `validateSize(5,30,48)` → `ok:false`.
  - `addDays crosses year`: `addDays('2026-12-31',28) === '2027-01-28'`; `addDays('2028-02-28',1) === '2028-02-29'`.
  - `today uses local date`: with `TZ=Asia/Kuala_Lumpur`, `todayLocal(new Date('2026-11-30T16:30:00Z')) === '2026-12-01'`.
  - `formatDMY('2027-01-28') === '28/01/2027'`; `parseDMY('28/01/2027') === '2027-01-28'`; `parseDMY('31/02/2027') === null`.
  - `extractFieldKeys` on text `"{drug} {strength}\nExp {expiry} {clinic.name} {today+7}"` → `['drug','strength','expiry']`.
  - `resolveValues` with field `expiry` `{type:'date', derive:{from:'mixed_date', addDays:28}}` and input `mixed_date:'2026-12-01'` → `expiry:'29/12/2026'`, `mixed_date:'01/12/2026'`. A required `patient` left empty → `missing:['patient']`.
  - `fillText('{a}-{b}-{today}', {a:'1', today:'01/12/2026'})` → `'1--01/12/2026'`.
- [ ] **Step 2: Run** `npx vitest run tests/label tests/doc`. Expected: FAIL.
- [ ] **Step 3: Implement** the four modules with the signatures above.
  - Dates use `yyyy-MM-dd` string maths via `Date.UTC`, so no local-time drift.
  - `todayLocal` reads local `getFullYear/getMonth/getDate`.
  - `today` and `today+N` are injected by `resolveValues`.
- [ ] **Step 4: Run** the tests. Expected: PASS. Add `"test": "TZ=Asia/Kuala_Lumpur vitest"` to the package scripts.
- [ ] **Step 5: Commit** with the message `feat: label model, field filling and date helpers`.

### Task 3: Peptide reconstitution calculator

**Files:**
- Create: `src/lib/calc/reconstitution.ts`
- Test: `tests/calc/reconstitution.test.ts`

**Interfaces:**
- Produces:
  ```ts
  interface CalcInput { vialMg:number; waterMl:number; doseMcg:number }
  type CalcWarning = 'invalid-input'|'units-low'|'units-high';
  interface CalcResult { concMcgPerMl:number; doseMl:number; doseUnits:number; dosesPerVial:number; working:string[]; warnings:CalcWarning[]; fields:Record<string,string> }
  calculate(input: CalcInput): CalcResult
  ```
  - `fields` keys: `vial_mg` "5 mg", `water_ml` "2 mL", `conc_mcg_ml` "2500 mcg/mL", `dose_mcg` "250 mcg", `dose_ml` "0.100 mL", `dose_units` "10.0 units".

- [ ] **Step 1: Write failing tests:**
  - `{5,2,250}` → conc 2500, doseMl 0.1, doseUnits 10.0, dosesPerVial 20, no warnings. `working` includes `"5 mg × 1000 ÷ 2 mL = 2500 mcg/mL"`, `"250 mcg ÷ 2500 mcg/mL = 0.100 mL"` and `"0.100 mL × 100 = 10.0 units (U-100)"`.
  - `{10,1,2000}` → doseUnits 20.0.
  - `{2,3,50}` → conc ≈ 666.67 (`fields.conc_mcg_ml === '666.67 mcg/mL'`), doseUnits 7.5 exactly (not 7.4), dosesPerVial 40.
  - `{5,2,20}` → doseUnits 0.8 and warnings include `units-low` (under 2).
  - `{5,0.5,2000}` → doseUnits 20; `{5,2,6000}` → doseUnits 240, `units-high`.
  - `{0,2,250}`, `{5,-1,250}` and NaN inputs → `invalid-input`, all numbers `NaN`, `fields` empty.
- [ ] **Step 2: Run** `npx vitest run tests/calc`. Expected: FAIL.
- [ ] **Step 3: Implement `calculate`.**
  - Formulas:
    - conc = vialMg×1000 ÷ waterMl
    - doseMl = doseMcg ÷ conc
    - units = doseMl × 100
    - dosesPerVial = floor(vialMg×1000 ÷ doseMcg)
  - Rounding: `round(x, d) = Math.round((x + Number.EPSILON) * 10**d) / 10**d`, to 1 dp for units, 3 dp for mL and 2 dp for conc. Trailing `.00` is dropped for conc.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit** with the message `feat: reconstitution calculator`.

### Task 4: Rasterize to printer colours

**Files:**
- Create: `src/lib/print/rasterize.ts`
- Test: `tests/print/rasterize.test.ts`

**Interfaces:**
- Produces:
  - `quantize(img: ImageData, mode:'mono'|'redblack', threshold = 128): ImageData`: returns new data containing only the three exact colours.
    - In `redblack`, a pixel is red when `r>=128 && g<128 && b<128`.
    - Otherwise a pixel is black when luminance `0.299r+0.587g+0.114b < threshold`; else white.
    - In `mono`, red-ish pixels go through the luminance rule.
    - Alpha 0 counts as white.
  - `ditherToMono(img: ImageData, method:'floyd'|'threshold', invert=false): ImageData`: Floyd–Steinberg on luminance, output black/white only (used for image elements before they are drawn).

- [ ] **Step 1: Write failing tests:**
  - `only pure colours`: after `quantize` on random pixels, the set of colours ⊆ {white, black, red} (red only in `redblack`).
  - `#ff0000` → red in `redblack`, black in `mono`; `#c03030` → red in `redblack`.
  - Grey `#7f7f7f` → black; `#808080` → white (luminance 128 is not < 128); transparent → white.
  - `ditherToMono` on a flat 50% grey 16×16 gives a black-pixel ratio of 0.4–0.6; `invert` flips it.
- [ ] **Step 2: Run** `npx vitest run tests/print/rasterize.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement both functions.** In jsdom tests, `ImageData` comes from `canvas` (`createImageData`).
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit** with the message `feat: quantize and dither to printer colours`.

### Task 5: Shared renderer (editor and print)

**Files:**
- Create: `src/lib/render/elementToFabric.ts`, `src/lib/render/autofit.ts`, `src/lib/render/renderLabel.ts`, `src/lib/render/fonts.ts`
- Test: `tests/render/renderLabel.test.ts`, `tests/render/autofit.test.ts`

**Interfaces:**
- Consumes: Task 2 model/fields/units, Task 4 `quantize`, `ditherToMono`.
- Produces:
  - `elementToFabric(el: LabelElement, scale: number /* px per mm */, values: Record<string,string>, profile: ClinicProfile): Promise<fabric.FabricObject>`. Every object gets `data:{id: el.id}`. Colour: `#000000` or `#ff0000`. Image `src:'profile:logo'` resolves to `profile.logo` (and the element is skipped if absent). QR codes are drawn as rect modules via `qrcode.create`. Barcodes are drawn as an SVG from `jsbarcode` loaded into fabric. Icons are the Tabler SVG.
  - `fitText(textbox: fabric.Textbox, boxWmm:number, boxHmm:number, scale:number, maxPt:number): {fontSizePt:number; overflow:boolean}`. `MIN_FONT_PT = 5`.
  - `ensureFonts(): Promise<void>` loads the four bundled fonts via `document.fonts.load`.
  - `renderLabel(doc, values, opts:{maxPrintWidthMm:number; profile:ClinicProfile; dpi?:number}): Promise<{canvas: HTMLCanvasElement; warnings: RenderWarning[]}>`
  - `RenderWarning = {kind:'text-overflow'|'out-of-bounds'|'over-width'|'missing-image'; elementId?:string; message:string}`
  - The canvas is `mmToDots(printableWidthMm)` × `mmToDots(doc.heightMm)`, white background, hidden elements skipped, output already passed through `quantize(doc.colorMode)`. When `widthMm > maxPrintWidthMm`, the design is centred and the outer edges are clipped.

- [ ] **Step 1: Write failing tests** (environment `node`, `import * as fabric from 'fabric/node'`):
  - `canvas size`: a 40×30 doc → 472×354 px; a 50×30 doc with max 48 → 567×354 px and one `over-width` warning.
  - `only pure colours`: a doc with black text, a red rect and an image renders with every pixel in the allowed set; with `colorMode:'mono'` no red pixels remain.
  - `fills placeholders`: text `{drug}` with values `{drug:'BPC-157'}` → the rendered canvas is not blank inside that element's box.
  - `fitText shrinks`: a 30-char string in a 20×5 mm box at 14pt → returns a smaller `fontSizePt`, `overflow:false`.
  - `blocks overflow at min size`: a 400-char string in a 10×3 mm box → `warnings` contains `text-overflow` with that `elementId`.
  - `warns out-of-bounds`: an element at x=38 mm, w=10 mm on a 40 mm label → `out-of-bounds` warning.
  - `hidden skipped`: a hidden black full-label rect → the canvas is all white.
- [ ] **Step 2: Run** `npx vitest run tests/render`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - `fitText`: binary search over font size in 0.5pt steps from `maxPt` down to `MIN_FONT_PT`. A size fits when the wrapped `Textbox.height ≤ boxH` and no line is wider than `boxW` (compare against `textbox.calcTextWidth()`/`dynamicMinWidth`). If it doesn't fit at the minimum, set `overflow:true` and leave the size at the minimum.
  - Out-of-bounds check: the element's bounding box (after rotation) must lie within `[0,widthMm]×[0,heightMm]`.
  - Image elements: draw the image to an offscreen canvas at target size → `ditherToMono` → tint red if the element is red → `fabric.FabricImage`.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit** with the message `feat: shared fabric renderer with autofit and warnings`.

### Task 6: Printer service

**Files:**
- Create: `src/lib/print/printer.ts`
- Test: `tests/print/printer.test.ts`

**Interfaces:**
- Consumes: `@mmote/niimbluelib` (`NiimbotBluetoothClient`, `NiimbotAbstractClient`, `ImageEncoder`, `PageColorType`, `PrintTaskName`).
- Produces:
  ```ts
  type PrinterStatus = 'unsupported'|'disconnected'|'connecting'|'connected'|'printing'|'error';
  interface PrinterState { status:PrinterStatus; model?:string; batteryPct?:number; densityRange:[number,number]; error?:string }
  interface PrintPage { canvas: HTMLCanvasElement; copies:number; label:string /* e.g. "Row 3" */ }
  interface PrintOptions { density:number; colorMode:'mono'|'redblack'; printTask?: PrintTaskName }
  interface PrintProgress { pageIndex:number; pagesTotal:number; label:string }
  class PrintError extends Error { pageIndex:number; label:string }
  createPrinterService(factory: () => NiimbotAbstractClient = () => new NiimbotBluetoothClient()): {
    state: Readable<PrinterState>; connect(): Promise<void>; disconnect(): Promise<void>;
    printPages(pages: PrintPage[], opts: PrintOptions, onProgress?: (p: PrintProgress)=>void): Promise<void> }
  ```

- [ ] **Step 1: Write failing tests** with a fake client: a subclass/stub exposing `connect`, `disconnect`, `getModelMetadata()` → B1_PRO meta, `getPrintTaskType()` → `'D110M_V4'`, the `on`/`emit` events, and `protocol.newPrintTask()` returning a spy task.
  - `unsupported when no Web Bluetooth`: when `NiimbotBluetoothClient.isAvailable()` is false, the state is `unsupported`.
  - `connect sets model`: after connect, state is `connected`, model `B1_PRO`, densityRange `[1,5]`.
  - `encodes with DoubleColor`: `printPages([{copies:2}], {colorMode:'redblack', density:3})` → `newPrintTask('D110M_V4', {totalPages:2, pageColor: PageColorType.DoubleColor, density:3, ...})`, and `printPage(encoded, 2)` is called once.
  - `clamps density`: density 9 → 5.
  - `stops and reports failing page`: three pages where the task's `printPage` rejects on the 2nd → `printPages` rejects with `PrintError{pageIndex:1, label:'Row 2'}`. The 3rd page is never sent, `printEnd` is called exactly once, and the state returns to `connected` (or `disconnected` if the client emitted disconnect).
- [ ] **Step 2: Run** `npx vitest run tests/print/printer.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Print sequence: one task with `totalPages = Σcopies`, `statusPollIntervalMs:100`, `statusTimeoutMs:8000`. Then `printInit()`; for each page: `ImageEncoder.encodeCanvas(canvas, pageColor, meta.printDirection ?? 'top')` → `printPage(encoded, copies)` → `waitForPageFinished()`; then `waitForFinished()`. `printEnd()` goes in `finally`.
  - Battery comes from the `heartbeat` event when it is available.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit** with the message `feat: printer service over niimbluelib`.

### Task 7: Storage and backup

**Files:**
- Create: `src/lib/store/db.ts`, `src/lib/store/backup.ts`
- Test: `tests/store/db.test.ts`, `tests/store/backup.test.ts` (with `import 'fake-indexeddb/auto'`)

**Interfaces:**
- Produces (`db.ts`): a Dexie database `'cls'` v1 with these tables:
  - `templates` (LabelDoc, key `id`)
  - `drugs` (`{id, name, strengths:string[], storage:string, expiryDays?:number}`)
  - `history` (`{id, printedAt, docSnapshot:LabelDoc, values, copies}`, index `printedAt`)
  - `recent` (`{fieldKey, values:string[]}`)
  - `kv` (profile under key `'profile'`, settings under key `'settings'`)

  Repo functions:
  - `saveTemplate(doc)`, `listTemplates()`, `deleteTemplate(id)`
  - `addHistory(entry)` (keeps the newest 500), `listHistory(limit=50)`
  - `rememberValue(key, value)` (most-recent-first, de-duplicated, max 10), `recentValues(key)`
  - `getProfile(): Promise<ClinicProfile>`, `setProfile(p)`
  - `getSettings(): Promise<Settings>` with defaults `{maxPrintWidthMm:48, density:3, printTask:'auto'}`, `setSettings(s)`
  - `listDrugs()`, `saveDrug(d)`, `deleteDrug(id)`
- Produces (`backup.ts`): `exportBackup(): Promise<BackupFile>` → `{app:'clinic-label-studio', version:1, exportedAt, data:{templates, drugs, history, recent, profile, settings}}`. `importBackup(json: unknown): Promise<{ok:true}|{ok:false; error:string}>` validates `app` and `version`, then replaces everything in one transaction.

- [ ] **Step 1: Write failing tests:**
  - `rememberValue` keeps the newest 10 with no duplicates; history is trimmed to 500.
  - `settings defaults` match the values above.
  - `backup round-trip`: export → clear → import → the data is equal.
  - `import rejects foreign file`: `{app:'x'}` → `ok:false`, existing data untouched.
- [ ] **Step 2: Run** `npx vitest run tests/store`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit** with the message `feat: local storage and backup`.

### Task 8: Built-in templates and test page

**Files:**
- Create: `src/lib/templates/builtin.ts`, `src/lib/templates/testPage.ts`
- Test: `tests/templates/templates.test.ts`

**Interfaces:**
- Produces: `BUILTIN_TEMPLATES: LabelDoc[]` (`builtin:true`), `SAMPLE_VALUES: Record<string,string>`, `buildTestPage(widthMm:number, heightMm:number): LabelDoc`.
- Templates (original layouts, Inter / Roboto Condensed):

  | id | size (mm) | contents |
  |---|---|---|
  | `peptide-40x20` | 40×20 | `{peptide}` `{vial_mg}`, `+{water_ml} BAC = {conc_mcg_ml}`, `Mixed {mixed_date}  Exp {expiry}`, `{storage}`, small QR `{peptide} {batch}`. Expiry derives from `mixed_date` +28 |
  | `peptide-30x15` | 30×15 | condensed version of the above, no QR |
  | `peptide-50x30` | 50×30 | adds `{dose_mcg} = {dose_units}` and the clinic name |
  | `medicine-50x30` | 50×30 | `{clinic.name}`/`{clinic.phone}` header line, `{patient}`, `{drug} {strength}`, `{dose} — {frequency}`, `Date {today}  Exp {expiry}`, `Batch {batch}`; red "FOR EXTERNAL USE" variant flag off by default |
  | `vial-40x30` | 40×30 | `{contents}`, `{concentration}`, `{storage}`, `Opened {opened_date}` |
  | `tube-25x15` | 25×15 | `{patient}`, `{test}`, `{today}` |
  | `storage-50x30` | 50×30 | big "KEEP 2–8 °C" plus a thermometer icon, red border (`colorMode:'redblack'`) |

  Required fields: peptide → `peptide`, `vial_mg`, `mixed_date`; medicine → `patient`, `drug`, `strength`, `dose`.
- Test page: a border exactly at the label edge; 1 mm ticks along the top and left (2 mm long at 5 mm, 3 mm at 10 mm) with numbers every 10 mm; five density bars; a red patch labelled "RED"; and the text "B1 Pro · 300 dpi · {width}×{height}".

- [ ] **Step 1: Write failing tests:** for every built-in template, `renderLabel(t, SAMPLE_VALUES, {maxPrintWidthMm:48, profile:sampleProfile})` returns **zero warnings**. Every template has a unique id, and all its field keys exist in `fields`. `buildTestPage(40,30)` renders with zero warnings.
- [ ] **Step 2: Run** `npx vitest run tests/templates`. Expected: FAIL.
- [ ] **Step 3: Implement** the templates and the test page.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit** with the message `feat: built-in clinic templates and calibration page`.

### Task 9: Canva-like editor

**Files:**
- Create: `src/lib/editor/history.ts`, `src/lib/editor/snap.ts`, `src/routes/Editor.svelte`, `src/components/editor/{Toolbar,PropertiesSheet,LayersSheet,FieldsSheet,SizeSheet}.svelte`
- Test: `tests/editor/history.test.ts`, `tests/editor/snap.test.ts`, `tests/editor/Editor.test.ts`

**Interfaces:**
- Consumes: `elementToFabric`, `fitText`, `ensureFonts`, `newElement`, `saveTemplate`, `LABEL_PRESETS`.
- Produces:
  - `createHistory<T>(initial:T, limit=100): {current():T; push(s:T):void; undo():T|null; redo():T|null; canUndo():boolean; canRedo():boolean}`
  - `snap(rect:{x,y,w,h}, others:{x,y,w,h}[], label:{w,h}, tolMm=1): {x:number; y:number; guides:{axis:'x'|'y'; at:number}[]}`. It snaps the edges and centres to label edges, the label centre and other elements' edges and centres.

Editor behaviour (from spec goal 2 and §8):
- The canvas fits the label to the screen width and supports pinch-zoom.
- Bottom toolbar: Text · Shapes (rect/ellipse/line) · Image (file picker or clinic logo) · QR · Barcode · Icons (searchable Tabler list) · Fields.
- Tapping an element opens the properties sheet: text and font, size, bold/italic, alignment, auto-fit, a black/red toggle (disabled when the doc is `mono`), rotation, lock, hide, duplicate, delete and bring forward/back.
- The layers sheet lists elements; you can drag to reorder and toggle lock/hide.
- The fields sheet: insert `{key}` at the cursor and define a FieldDef (label, type, required, derive).
- The size sheet: presets or custom, plus a Mono / Red+Black (beta) toggle.
- Undo/redo buttons; autosave to `templates` after 800 ms idle; a red overlay box on any element with a render warning.

- [ ] **Step 1: Write failing tests:**
  - `history`: push A, B, C; undo → B; undo → A; redo → B; a push after undo drops the redo stack; the limit is respected.
  - `snap`: on a 40×30 label, a rect at x=19.4 w=1 snaps its centre to 20 and returns a guide at x=20; outside the tolerance it is unchanged.
  - `Editor.test.ts` (`@testing-library/svelte`, fabric mocked at `elementToFabric`): with a peptide template loaded, tapping "Text" adds an element to the doc. Undo removes it. Toggling red is disabled when `colorMode:'mono'`.
- [ ] **Step 2: Run** `npx vitest run tests/editor`. Expected: FAIL.
- [ ] **Step 3: Implement `history.ts` and `snap.ts`, then the editor.** On fabric `object:modified`, convert px → mm, patch the model, then `history.push`. The model is the single source of truth: the fabric scene is rebuilt from the model after an undo or redo.
- [ ] **Step 4: Run** the tests. Expected: PASS. Manual check with `npm run dev`: add, move, resize and rotate each element type on a 40×20 label in Chrome mobile emulation.
- [ ] **Step 5: Commit** with the message `feat: label editor`.

### Task 10: Print screen

**Files:**
- Create: `src/routes/Print.svelte`, `src/components/{FieldForm,CalcPanel,PreviewCanvas,PrinterChip}.svelte`
- Test: `tests/print/PrintScreen.test.ts`

**Interfaces:**
- Consumes:
  - from Task 2: `resolveValues`, `extractFieldKeys`, `todayLocal`
  - from Task 3: `calculate`
  - from Task 5: `renderLabel`
  - from Task 6: `createPrinterService` (a single app-wide instance exported from `src/lib/print/instance.ts`)
  - from Task 7: `getProfile`, `getSettings`, `rememberValue`, `recentValues`, `listDrugs`, `addHistory`

Behaviour:
- **Field form:**
  - One input per field, in FieldDef order.
  - Date fields use a date picker defaulting to today; derived fields are shown read-only with a ⟳ symbol.
  - List fields (`listSource:'drugs'`) offer the drug list.
  - Text fields offer recent values.
- **Calculator panel:** shown when the doc has any of `vial_mg|water_ml|conc_mcg_ml|dose_units`. Its inputs are mg, mL and dose mcg. It shows `working` lines and warnings in amber, and "Use these values" writes `result.fields` into the form.
- **Preview:** the actual `renderLabel` output, scaled up with `image-rendering:pixelated`, re-rendered 300 ms after the last change. Warnings are listed underneath.
- **Controls:** copies (1–99), density (from the printer range, default from settings), and the PrinterChip (connect/disconnect, model, battery).
- **Print button** disabled when: a required field is missing, any `text-overflow` warning exists, or the printer isn't connected. A short reason is shown next to it.
- **After a successful print:** `addHistory`, and `rememberValue` for each text field.
- **Errors:** an error dialog shows `PrintError.label` and the message.

- [ ] **Step 1: Write failing tests** (render and printer mocked):
  - `print disabled on missing required` shows the reason "Fill in: Patient".
  - `print disabled on overflow` (mock `renderLabel` returns `text-overflow`) shows "Text doesn't fit: <element name>".
  - `calc fills form`: entering 5, 2, 250 and tapping "Use these values" → the `dose_units` field shows "10.0 units".
  - `prints and records history`: connected mock and Print with copies 3 → `printPages` is called with one page, `copies:3`, and `addHistory` is called once.
- [ ] **Step 2: Run** `npx vitest run tests/print/PrintScreen.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit** with the message `feat: print screen with calculator and live preview`.

### Task 11: Batch printing

**Files:**
- Create: `src/lib/batch/csv.ts`, `src/routes/Batch.svelte`
- Test: `tests/batch/csv.test.ts`, `tests/batch/Batch.test.ts`

**Interfaces:**
- Produces:
  - `parseTable(text:string): {headers:string[]; rows:string[][]}`. Uses papaparse with delimiter auto-detection among `, ; \t`. It strips the BOM, skips empty lines and trims cells.
  - `autoMap(fieldKeys:string[], headers:string[]): Record<string,string|null>` matches case-insensitively, ignoring spaces and `_`.
  - `buildRows(rows, headers, mapping, fixed:Record<string,string>): {values:Record<string,string>; rowNumber:number}[]`

Behaviour:
- Paste text or pick a CSV, then map columns (dropdown per field, auto-mapped first).
- Fixed values cover unmapped fields (e.g. today's date).
- A table preview shows a ✓/⚠ per row; rows with missing required fields or overflow are excluded and listed.
- Copies are per row. Print uses `printPages` with `label:'Row N'`.
- On a `PrintError` it shows "Stopped at Row N — rows 1…N-1 printed" and a "Resume from Row N" button.

- [ ] **Step 1: Write failing tests:**
  - BOM + `;`-delimited `"﻿Patient;Drug\nAli;Paracetamol\n\n"` → headers `['Patient','Drug']`, one row.
  - The quoted comma in `"Name,Dose\n\"Tan, A\",5mg"` survives as `Tan, A`.
  - `autoMap(['patient','drug_name'],['Patient','Drug Name'])` maps both.
  - `Batch.test.ts`: a row missing required `patient` is excluded with "Row 2: missing Patient". A mock `PrintError` at Row 3 shows "Resume from Row 3", and resuming calls `printPages` with rows 3+ only.
- [ ] **Step 2: Run** `npx vitest run tests/batch`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit** with the message `feat: batch printing from pasted list or CSV`.

### Task 12: Home, library, settings, about

**Files:**
- Create: `src/routes/{Home,Library,Settings,About}.svelte`, `src/components/TemplateCard.svelte`
- Test: `tests/routes/Home.test.ts`, `tests/routes/Settings.test.ts`

Behaviour:
- **Home:**
  - PrinterChip at the top.
  - Sections: "Start from a template" (built-in cards with thumbnails rendered by `renderLabel` with `SAMPLE_VALUES`), "My labels" (saved templates), "Recent prints" (history; tap → Print screen prefilled).
  - Big "+ New label" button (size sheet → editor).
  - Each card: Print · Edit · Duplicate · Delete (no delete on built-ins; editing a built-in saves a copy).
- **Library:** the drug/peptide list, with CRUD for name, strengths, storage text and default expiry days.
- **Settings:**
  - Clinic profile: name, address, phone, MMC no. and logo upload.
  - Max print width mm (with a note "check with Test page").
  - Default density and print task (Auto / D110M_V4 / B1).
  - "Print test page", plus Export backup (downloads `clinic-label-studio-backup-YYYY-MM-DD.json`) and Import backup (with a confirm dialog).
- **About:** version, NiimBlueLib MIT credit and licence text, open-font/icon credits, and the note "Not affiliated with NIIMBOT."
- If `printer.state` is `unsupported`, a banner explains it: "Open this app in Chrome on Android".

- [ ] **Step 1: Write failing tests:**
  - Home lists 7 built-in cards; "Edit" on a built-in navigates to the editor with a new id (a copy).
  - Settings saving a max width of 46 → `getSettings().maxPrintWidthMm === 46`.
  - The unsupported banner shows when the state is `unsupported`.
- [ ] **Step 2: Run** `npx vitest run tests/routes`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx vitest run && npm run build`. Expected: all PASS, build OK.
- [ ] **Step 5: Commit** with the message `feat: home, library, settings and about screens`.

### Task 13: Publish to GitHub Pages and the hand-test checklist

**Files:**
- Create: `README.md` (how to install on Android, plus the hand-test checklist below)

- [ ] **Step 1: Ask Dr Baihaqi for his GitHub username and access.** Then create the repo `clinic-label-studio` (public — required for free Pages; it contains no patient data), push `main`, and enable Pages with source "GitHub Actions".
- [ ] **Step 2: Verify** the Actions run is green and `https://<user>.github.io/clinic-label-studio/` loads. In Chrome DevTools, check that the manifest is valid and the service worker is active.
- [ ] **Step 3: Send him the hand-test checklist** (in the README):
  1. Open the link in Chrome on Android → ⋮ → "Add to Home screen".
  2. Settings → "Print test page" on a 40×30 roll. Check that the border meets the label edge and that 10 mm ticks measure 10 mm. If not, adjust the max width or report.
  3. Print the peptide 40×20 template with real values; check that it is readable at density 3.
  4. Batch-print 3 rows.
  5. (Red/black roll only) Print the storage template; report whether red prints. Once confirmed, remove "beta".
- [ ] **Step 4: Commit** with the message `docs: install guide and hand-test checklist`.
