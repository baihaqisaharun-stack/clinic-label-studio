<script lang="ts">
  import { go } from "../router";
  import { version } from "../../package.json";
  import BottomNav from "../components/BottomNav.svelte";
</script>

<header class="topbar"><h1>About</h1></header>
<main class="page">
  <div class="card stack">
    <h2>Clinic Label Studio <span class="muted">v{version}</span></h2>
    <p>Design and print clinic labels (vials, peptides, medicines) on a NIIMBOT B1 Pro over Bluetooth, from Chrome on Android. Everything stays on this phone.</p>
    <p class="muted small">Not affiliated with or endorsed by NIIMBOT / Wuhan Jingchen. The peptide calculator only does arithmetic; it never recommends a dose. Always check labels before use.</p>
  </div>
  <div class="card stack">
    <h2>Credits</h2>
    <ul>
      <li>Printer communication: <strong>NiimBlueLib</strong> by MultiMote, MIT licence (<a href="LICENSE-niimbluelib.txt" target="_blank" rel="noopener">licence text</a>)</li>
      <li>Canvas editor: fabric.js (MIT)</li>
      <li>Icons: Tabler Icons (MIT)</li>
      <li>Fonts: Inter, Roboto Condensed, Noto Sans, JetBrains Mono (SIL Open Font Licence)</li>
      <li>QR codes: node-qrcode (MIT) · Barcodes: JsBarcode (MIT) · Storage: Dexie (Apache-2.0) · CSV: PapaParse (MIT)</li>
    </ul>
  </div>
</main>
<BottomNav onnew={() => go("/")} />

<style>
  .page { display: grid; gap: 14px; }
  .stack { display: grid; gap: 8px; }
  h2 { margin: 0; font-size: 18px; }
  p { margin: 0; line-height: 1.5; }
  .small { font-size: 13px; }
  ul { margin: 0; padding-left: 18px; display: grid; gap: 6px; font-size: 14px; }
</style>
