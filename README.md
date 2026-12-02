# Clinic Label Studio

Design and print clinic labels (vials, peptides, medicines) on a **NIIMBOT B1 Pro** from **Chrome on Android**. It works with China-mainland units that the official NIIMBOT app region-locks.

- A Canva-style editor at real label size: text, shapes, logo, QR codes, barcodes, icons, dose tables, black or red ink.
- Clinic templates: peptide vial (three sizes), medicine/dispensing, general vial, tube/syringe, and a fridge sign.
- Fill-in fields (`{patient}`, `{drug}`, `{expiry}`…), with expiry dates worked out automatically.
- Peptide mixing calculator. It does arithmetic only and always shows its working.
- Batch printing from a pasted list or CSV, with resume if printing stops.
- Everything stays on the phone. No account, no cloud. Backup and restore use a file.

## Install on Android

1. Open the app link in **Chrome** on your Android phone.
2. Tap **⋮ → Add to Home screen** (or **Install app**).
3. Open it from the home screen and turn the printer on. On the Home screen, tap **Connect** and pick the B1 Pro from the list.

The app works offline after the first visit. iPhone can't connect: Apple's browsers don't support Web Bluetooth.

## First-time checklist

Do these once, then report what you see:

1. **Clinic details.** Go to Settings and enter the clinic name, phone and MMC no. Optionally add a logo.
2. **Test page.** Load a 40×30 roll, then go to Settings → **Print test page**.
   - The border should touch the label edges.
   - The 10 mm ruler marks should measure 10 mm.
   - If the right edge is cut off, lower **Max print width**. The B1 Pro reports 48 mm.
3. **Peptide label.** Go to Home → *Peptide vial* → **Print**. Fill in the fields and print at darkness 3.
   - If it's too faint, raise the darkness. If it's smudged, lower it.
   - If it comes out blank, go to Settings → Print method and try the other option.
4. **Batch.** Open a label → Data Source → *Batch print from a list*. Paste 3 rows and print.
5. **Red + black** (two-colour roll only). Print the *Fridge / storage sign* and check whether the red prints red. Red printing is marked **beta** until confirmed.

## For developers

```bash
npm install
npm run dev        # local dev server
npm test           # unit + component tests (Asia/Kuala_Lumpur time zone)
npm run check      # type check
npm run build      # production build in dist/
```

**Stack:**
- Svelte 5 + TypeScript + Vite
- fabric.js editor
- [NiimBlueLib](https://github.com/MultiMote/niimbluelib) (MIT) for the printer protocol
- Dexie (IndexedDB)
- vite-plugin-pwa

**Deploy:** every push to `main` runs the tests, builds the app and publishes `dist/` to the `gh-pages` branch (`.github/workflows/deploy.yml`). GitHub Pages serves that branch (Settings → Pages → Deploy from a branch → `gh-pages` / root). The app lives at `https://<user>.github.io/clinic-label-studio/`; if you rename the repo, change `base` in `vite.config.ts` to match.

Design: `docs/2026-12-01-clinic-label-studio-design.md` · Plan: `docs/superpowers/plans/2026-12-01-clinic-label-studio.md`

Not affiliated with NIIMBOT.
