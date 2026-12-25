# Clinic Label Studio — Design

*Working name; can be renamed. Draft 1 Dec 2026, for Dr Baihaqi's approval.*

## 1. Intent

Dr Baihaqi bought a **China-mainland NIIMBOT B1 Pro**. The official NIIMBOT app won't work with it in Malaysia because the unit is region-locked. He needs an app that prints to this printer and is built for **clinic labels: vials, peptides and medicines**. It should be **easy to use, like Canva**: pick a template, tap to edit, print. It should also be as customizable as the native NIIMBOT app.

He'll use it on an **Android phone in Chrome**. iPhone is out of scope (see constraints).

## 2. Goals

1. **Reliable printing to the B1 Pro** over Bluetooth from Android Chrome, with no NIIMBOT account or app. Black-only prints must work, and so must red + black when a two-colour roll is loaded.
2. **A Canva-like editor** with a canvas the size of the real label:
   - Add and edit text, shapes, lines, images (e.g. the clinic logo), QR codes, barcodes and icons.
   - Drag, resize and rotate items, with snap and alignment guides.
   - Layers, duplicate, lock, and undo/redo.
   - Font, size, bold, alignment, and text that shrinks itself to fit its box.
   - Set each item to black or red.
3. **Clinic template gallery**, all original designs:
   - Peptide vial, in 2–3 sizes
   - Medicine / dispensing label (patient, drug, strength, dose, how often, date, batch, expiry)
   - General vial (contents, concentration, storage)
   - Small tube / syringe label
   - Storage / fridge sign (e.g. "Keep 2–8 °C")
4. **Smart fields.** A template holds placeholders such as `{patient}`, `{drug}`, `{strength}`, `{dose}`, `{mixed_date}` and `{expiry}`. Before printing, a simple form asks for them.
   - Dates fill in automatically: today, or "N days after mixing".
   - Fields remember recent values, e.g. the last 10 drug names.
5. **Peptide mixing calculator.** You enter the vial amount (mg), the water added (mL) and the dose (mcg). The calculator shows:
   - concentration in mcg/mL
   - mL per dose
   - units on a U-100 insulin syringe

   It always shows the working, and its results fill the label fields. It does arithmetic only and never suggests a dose.
6. **Batch printing.** Paste a list or import a CSV (e.g. 20 patients), map its columns to fields, choose the number of copies, and print them all.
7. **My library.** Saved templates, a drug/peptide list with default strengths and storage notes, print history (reprint in one tap), and a clinic profile (name, logo, address, phone, MMC no.) that templates can use.
8. **True preview.** The preview shows exactly the black/red dots the printer will print at 300 dpi, plus a print darkness setting (1–5).
9. **Installs like an app.** It can be added to the Android home screen and works offline after the first load.

## 3. Non-goals

- iPhone support (Chrome on iPhone can't connect to Bluetooth printers).
- Accounts, cloud sync or sharing between phones. A backup/restore file covers moving to a new phone.
- NIIMBOT's own templates, icons or fonts. These are their property; we ship originals and open fonts.
- Clinical decision support: no dosing advice and no drug-interaction checks.
- A patient-records system. The app keeps only what's needed to reprint labels.
- Guaranteed support for other NIIMBOT models. They may work through the library but won't be tested.

## 4. Anti-goals (it's a failure if…)

- A label prints at the wrong size, is clipped, or silently drops text. This is a patient-safety risk.
- The calculator gives a wrong number, or one the user can't check. It must always show the working.
- Patient names leave the phone. There are no servers, no analytics and no third-party calls with label data.
- It feels like a developer tool. Everyday printing should take three taps: template → fill → print.

## 5. Constraints

- **Web Bluetooth** works only in Chrome-family browsers on Android and desktop, and only over HTTPS. The app must be hosted on an HTTPS site.
- **Printer code:** `@mmote/niimbluelib` (MIT licence; credit it in "About").
  - It recognises the B1 Pro as model `B1_PRO`: 300 dpi; paper types with gaps, black-mark and transparent; darkness 1–5, default 3.
  - Testers report the B1 Pro prints with the `D110M_V4` and `B1` print tasks. `D110M_V4` supports single-colour, double-colour (red + black) and grayscale.
- **Red + black** needs a genuine two-colour roll. It is untested on his unit, so it ships marked "beta" until he confirms it.
- **Label sizes:** B1 Pro labels are 20–50 mm wide. There are presets for common rolls plus a custom size. The printable width comes from the printer model data, not a guess.
- **Testing:** I can't reach his printer. He does the first test prints, guided by a built-in test page (ruler marks, density bars, red/black patch).

## 6. Approaches considered

| | Approach | Trade-off |
|---|---|---|
| A | Copy NiimBlue and add a clinic mode | Fastest to print, but stuck with NiimBlue's general-purpose layout |
| **B** | **New app on NiimBlue's printer library (chosen)** | A bit longer to build, but the whole interface is designed for clinic labels; reuses the proven printer code |
| C | Write everything from scratch, including the printer connection | Ruled out: months of reverse-engineering, real risk of blank prints |

**Chosen: B**, picked by Dr Baihaqi.

## 7. Decided so far

- **Approach B**, Android + Chrome, Canva-like and clinic-focused (Dr Baihaqi).
- **Label types:** vials, peptides, medicines (Dr Baihaqi).

## 8. Builder's calls (my proposals, open to correction)

- **Stack:** Vite + TypeScript + Svelte, with fabric.js for the editor canvas. This mirrors NiimBlue, so its proven image-to-printer conversion code (MIT) can be reused rather than reinvented.
- **Storage:** IndexedDB on the phone. Backup/restore uses a single `.json` file.
- **Libraries:**
  - QR codes: `qrcode`
  - Barcodes: `JsBarcode` (Code128 and EAN-13)
  - Icons: open-source medical and general icons (e.g. Tabler, MIT)
  - Fonts: Inter, Roboto Condensed (for narrow vials), Noto Sans and a monospace font, bundled for offline use
- **Language:** English interface first. Bahasa Melayu can be added later.
- **Look:** clean and mobile-first.
  - A bottom toolbar (Text · Shapes · Image · QR · Fields · Layers).
  - A big Print button.
  - Templates show as thumbnail cards.
- **Calculator safety:**
  - It warns if the dose is under 2 units or over 100 units (U-100), or if any value is zero or empty.
  - Units always show to 1 decimal place.
- **Hosting:** GitHub Pages (see §11).

## 9. Screens (sketch)

```
Home            Editor                      Print
┌──────────┐   ┌──────────────────────┐   ┌──────────────────┐
│ Templates│   │ [ label canvas 1:1 ] │   │ Patient: [     ] │
│ ▢ ▢ ▢    │   │                      │   │ Drug:    [ ▾  ] │
│ My labels│   │ Text Shape Img QR ▤  │   │ Mixed: 01/12 ⟳  │
│ History  │   └──────────────────────┘   │ Preview ▓▓▓     │
│ [Printer●]│                              │ Copies 1  [PRINT]│
└──────────┘                              └──────────────────┘
```

## 10. Left to the builder

- Exact template layouts and the default sizes per template.
- Dithering method for logos and photos (default Floyd–Steinberg, with an option for threshold).
- How reconnecting and errors look (lid open, out of paper, low battery). The library reports these.
- Test coverage: unit tests for the calculator, date maths, placeholder filling and the conversion into black/red dots. Hand-test checklist for printing.

## 10b. Additions after reviewing the NIIMBOT app (decided by Dr Baihaqi, 1 Dec)

**Mirror NIIMBOT's layout:**
- Home: printer card with Connect, Template, My templates, Print History.
- Editor: undo/redo at the top, a label-size picker, and a bottom sheet with tabs **Add · Templates · Data Source**, plus a bottom **Save | Print** bar.
- Add grid: Text, Image, Icon, Time, Barcode, QR, Shape, Line, Dose table.
- Template gallery with search, and the label size shown on each card.

**New features:**
- **Auto-detect the label size** from the loaded roll, using the printer's paper/RFID info, and show labels remaining when reported.
- **Inverted text** (white on black) and **vertical text**.
- **Shaded bands**: a dotted (dithered) pattern or red, used for strength highlights. The printer can't print other colours.
- **Dose table** element generated by the calculator ("1 mg = 10 units"). The calculator accepts the dose in **mg or mcg**.
- **Storage shown in °C.**

**Still out:** login, VIP, AI Design, copies of NIIMBOT templates.

## 11. Hosting (decided)

- **GitHub Pages** under Dr Baihaqi's own GitHub account (Dr Baihaqi). The repo is created and the site deployed via GitHub Actions on push to `main`.

*Design approved by Dr Baihaqi, 1 Dec 2026.*

## 10c. Open-ended templates and a Canva-style editor (25 Dec 2026)

Dr Baihaqi's request: more varied templates, and label editing that is easier and works like Canva. Templates should cover any use, not only peptides and medicines. My reading of it, decided while he was away:

**Template library:**
- New categories in addition to the clinic ones: Kitchen, Organise, Office, Shipping, Retail, Events, Kids, Tech and QR. A "Clinic" chip groups the medical categories.
- About 36 new original templates in Malaysian context (BM/English).
- Wi-Fi and contact QR codes are filled from ordinary fields.
- More open-licence icons for everyday use. No brand logos.

**Editor, Canva-style:**
- Bottom tabs: **Templates** (thumbnail grid with category chips and search), **Text** (preset styles: heading, subheading, body, small print, white-on-black tag, vertical tag, price, date/expiry), **Elements** (shapes, lines, frames, bars, bands, banners, QR/barcode and an icon grid), **Photos** (upload, clinic logo) and **Fields**.
- Selecting an element replaces the tabs with a horizontal **contextual toolbar**.
  - Text: Edit, Font, Size, Style, Effects.
  - Shapes: Fill, Border, Corner.
  - Image: Replace, Logo, Look.
  - Codes: Content, Type.
  - Every element: Colour, Position, Layer, Duplicate, Lock, Delete, More.
- **Live text editing.** Typing updates the label as you type. One editing session is one undo step. Double-tapping a text opens it for editing.
- **Position tool:** align to the label edges or centre in one tap, nudge in 0.5 mm steps, and exact X/Y/W/H/rotation.
- **Zoom:** −, + and Fit buttons. Pinch-zoom is out of scope for now.
- The previous properties panel is still there under **More**.

## 10d. 2-in-1 stickers (26 Dec 2026)

Dr Baihaqi's request: a 30×30 mm roll where each label is two 30×15 stickers. You design at 30×15 and the print copies the design onto the second sticker.

- `LabelDoc.twoUp?: { gapMm, flip }`. The design size stays 30×15; the print size is width × (2 × height + gap).
- The print render draws the design twice, top and bottom. **Flip** turns the second copy 180°, for "mirror". The gap defaults to 0 mm and can be set from 0 to 5 mm.
- The size sheet has a Layout section: Single / 2-in-1. The size chip shows "· 2-in-1".
- Roll detection compares the **print** size. A 30×15 design on a detected 30×30 roll:
  - the print screen turns 2-in-1 on by default (it can be switched off)
  - the editor banner offers "Make it 2-in-1"
  - Home's "Fits roll" filter includes 30×15 templates as 2-in-1
- Out of scope for now: a different batch row on each half.
