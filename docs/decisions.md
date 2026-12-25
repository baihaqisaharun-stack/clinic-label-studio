# Build decisions (1 Dec 2026)

Calls made during the build on Dr Baihaqi's behalf, each with what it costs if wrong.

## Rulings
- - T3→T10: CalcResult.fields — Amendment renames doseMcg→dose+doseUnit. Ruling: fields keep `dose_mcg` (always in mcg) and add `dose` (as entered, e.g. "0.25 mg") — templates may use either — cost if wrong: template text mismatch, trivial.
- - T7 Settings.printTask 'auto' → T6 PrintOptions.printTask?: PrintTaskName. Ruling: UI maps 'auto' to undefined (library auto-detect) — cost if wrong: none.
- Task 1: Ruling: @sveltejs/vite-plugin-svelte pinned to v6 — v7 needs vite 8, plan says vite 7 — cost: none
- Task 3: Ruling: added 4th working line (doses per vial) — helps verification, no spec conflict — cost: none
- Task 4: Ruling: functions take/return structural PixelBuffer {width,height,data} instead of ImageData — ImageData ctor unavailable in node tests; real ImageData still satisfies it — cost: caller must putImageData via createImageData copy
- Task 5: Ruling: tests run in jsdom (+@napi-rs/canvas, resources:"usable") importing browser `fabric`, not node env + fabric/node — keeps one import path for prod and tests — cost: jsdom font metrics differ from Chrome (tests avoid exact metrics)
- Task 5: Ruling: elementToFabric returns {obj|null, warnings} not bare object — renderer and editor need per-element warnings — cost: none
- Task 5: Ruling: added warning kind "invalid-code" (bad barcode/QR too long/too small) and BLOCKING=[text-overflow, invalid-code] — spec anti-goal: never silently drop content — cost: user must fix code before printing
- Task 5: Ruling: TypeScript pinned to 5 — TS7 breaks svelte-check peer — cost: none
- Task 5: Ruling: image load has 5 s timeout → missing-image warning — prevents a hung print — cost: none
- Task 6: Ruling: createPrinterService takes an isAvailable() injection and exposes printheadMm (from printer info) + lidClosed/paperInserted — needed for tests and for verifying the 48 mm assumption — cost: none
- Task 6: Ruling: detected label rounded to whole mm and rejected outside 10–60 × 5–200 mm — RFID units unverified on B1 Pro; bad data must not resize designs — cost: odd sizes (e.g. 22.5 mm) round
- Task 7: Ruling: backup data stores raw kv rows (profile+settings) rather than separate profile/settings keys — simpler, equivalent — cost: none
- Task 8: Ruling: over-width warning now fires only for elements inside the clipped margin (changed Task 5 behaviour via TDD) — otherwise every 50 mm label warns and real warnings get ignored — cost: none
- Task 8: Ruling: test page on 50 mm rolls intentionally reaches into the clipped margin (only over-width warnings allowed) — its purpose is to show where printing stops — cost: none
- Task 8: Ruling: test page uses line-weight bars (0.1–1 mm), not density bars — density is per print job, can't vary within a page — cost: none
- Task 8: Ruling: dropped the medicine template's "FOR EXTERNAL USE" variant flag — user can add a red text element — cost: one extra step for that use
- Task 8: Ruling: print canvas imageSmoothingEnabled=false — dot patterns blurred to white at fractional positions (test RED→GREEN) — cost: none
- Task 8: Ruling: tests load bundled fonts into @napi-rs/canvas (normal style only) — realistic text measurement — cost: none
- Task 9: Ruling: Editor test uses real fabric + fake-indexeddb, not a mocked elementToFabric — jsdom renders fabric fine; tests real behaviour — cost: slower test (~1 s)
- Task 9: Ruling: installed niimbluelib 0.49.1 lacks NiimbotBluetoothClient.isAvailable → own webBluetoothAvailable(); printheadMm prefers model printheadPixels (B1_PRO = 567 px = 48.0 mm, confirms 48 mm default) — cost: none
- Task 9: Ruling: opening /edit/<builtin-id> creates a saved copy with a new id (replaces hash) — plan: "editing a built-in saves a copy" — cost: none
- Task 9: Ruling: editor shows placeholders literally ({drug}) and real clinic/date values — user sees where fields go — cost: none
- Task 9: Ruling: editor UI only renders once the doc has loaded — test exposed a tap-before-load no-op — cost: none
- Task 10: Ruling: calculator shows when the label uses vial_mg/water_ml/conc_mcg_ml/dose_units/dose_ml (not plain "dose") — medicine labels use "dose" for tablets — cost: none
- Task 10: Ruling: Print button lists every blocking reason (missing fields, overflow/invalid code, preview pending, printer state), not just the first — cost: none
- Task 10: Ruling: print/:id accepts "h:<historyId>" for one-tap reprint and built-in ids read-only — needed by Home's Recent prints — cost: none
- Task 10: Ruling: picking a drug from the library auto-fills empty storage/strength (single strength) — small helper from spec's drug list — cost: none
- Task 10: Ruling: required date fields default to today — fewer taps — cost: user must change if mixing date differs
- Task 11: Ruling: delimiter chosen by counting , ; tab in the header line (papaparse auto-detect less reliable for 1–2 column lists) — cost: a header containing commas inside quotes could mis-detect (rare)
- Task 11: Ruling: columns also auto-match a field's label, not just its key ("Patient" ↔ patient) — cost: none
- Task 11: Ruling: rows with blocking render warnings are skipped and listed before printing — never print a clipped label — cost: none
- Task 12: Ruling: Home "Edit" on a built-in creates the copy itself (copyBuiltin) then opens it — plan test requires the new id at navigation — cost: none
- Task 12: Ruling: bottom nav Home · Drugs · (+) · Settings · About, NIIMBOT-like with a centre + — cost: none
- Task 12: Ruling: test page reachable as print/testpage-WxH, size defaults to the loaded roll — cost: none
- Task 12: Ruling: thumbnails render at 150 dpi with placeholder clinic name "Your Clinic" when profile empty — faster home screen — cost: none
- Task 13: Ruling: svelte-check type fixes (typed icon data module, SizeSheet draft via untrack) — no behaviour change — cost: none

## Deferred minor issues
- Back arrow on Print/Batch does nothing if the page was opened directly (no browser history)
- emptied Copies field is stored as null in history (Home shows "×null"); printing itself uses 1
- text with empty fields keeps its fixed words (e.g. "Batch " with nothing after) — could add "hide when fields empty"
- resuming a batch after a mid-row failure reprints that whole row (some copies may already have printed)
- batch prints appear in Recent prints but can't be reprinted row-by-row (per-row values not stored)
- app URL path assumes the GitHub repo is named clinic-label-studio (vite base)
- closing the app within 0.8 s of an edit can lose that last edit (in-app navigation saves immediately)

## Review
- Final whole-project review was a self-review by the builder, not an independent reviewer.
- fixed editor built objects at the old zoom after a size change (drag would then save wrong positions) — "after a size change, elements are drawn at the new zoom" RED→GREEN, suite 108/108

## 25 Dec 2026: open-ended templates and Canva-style editor
- Ruling: categories are fixed ids (clinic: peptide/medicine/vial/lab/signs; everyday: kitchen/organise/office/shipping/retail/events/kids/tech/qr); "Clinic" chip groups the medical ones. The old "storage" category is renamed "signs". Cost if wrong: renaming a chip later.
- Ruling: added an IV drip and a sharps-bin template so every category has at least 3. Cost: none.
- Ruling: no brand logos in the icon set (trademarks). Platform names appear only as editable text. Cost: none.
- Ruling: editor default tab is Text. Selecting an element replaces the tabs with a contextual toolbar, and no tool opens until tapped (like Canva mobile). Cost: one extra tap to edit text (double-tap also works).
- Ruling: live edits (typing, sliders) record one undo step when the field loses focus or another change is made. Cost: none.
- Ruling: pinch-zoom deferred; −/+/Fit buttons (100–400%) instead. Cost: less natural on phones.
- Ruling: template thumbnails render only when scrolled into view. Cost: a brief blank card while scrolling.
- Fixed: a redraw that finished after leaving the editor touched the closed canvas (unhandled error). Caught by the suite.

## 26 Dec 2026: 2-in-1 stickers
- Ruling: a 2-in-1 label stores `twoUp {gapMm, flip}` on the doc; you edit one half and the renderer draws the second copy. Gap defaults to 0 mm, flip defaults to off.
- Ruling: on the Print screen, a single label that fits twice on the loaded roll gets 2-in-1 switched on by default, and you can switch it off. History saves the doc as printed, so a reprint keeps 2-in-1.
- Deferred: a different batch row on each half is out of scope.
