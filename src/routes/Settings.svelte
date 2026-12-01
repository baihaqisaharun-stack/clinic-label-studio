<script lang="ts">
  import { go } from "../router";
  import { profile, settings, saveProfile, saveSettings, showToast } from "../lib/store/app";
  import { exportBackup, importBackup } from "../lib/store/backup";
  import { readImageFile } from "../lib/editor/images";
  import { printer } from "../lib/print/instance";
  import { LABEL_PRESETS } from "../lib/label/units";
  import type { Settings } from "../lib/store/db";
  import BottomNav from "../components/BottomNav.svelte";

  const st = printer.state;
  const det = printer.detectedLabel;
  let p = $state({ ...$profile });
  let s = $state<Settings>({ ...$settings });
  let testSize = $state($det ? `${$det.widthMm}x${$det.heightMm}` : "40x30");

  async function saveClinic() {
    await saveProfile({ ...p });
    showToast("Clinic details saved");
  }
  async function saveSet() {
    const max = Math.min(60, Math.max(20, Number(s.maxPrintWidthMm) || 48));
    await saveSettings({ ...s, maxPrintWidthMm: max, density: Math.round(Number(s.density) || 3) });
    showToast("Settings saved");
  }
  async function onLogo(e: Event) {
    const f = (e.currentTarget as HTMLInputElement).files?.[0];
    if (f) p.logo = await readImageFile(f);
  }
  async function doExport() {
    const file = await exportBackup();
    const blob = new Blob([JSON.stringify(file)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `clinic-label-studio-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  async function doImport(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const f = input.files?.[0];
    input.value = "";
    if (!f) return;
    if (!confirm("Restoring replaces all labels, drugs, history and settings on this phone. Continue?")) return;
    let json: unknown;
    try {
      json = JSON.parse(await f.text());
    } catch {
      showToast("That file isn't a backup");
      return;
    }
    const r = await importBackup(json);
    if (r.ok) {
      showToast("Backup restored");
      setTimeout(() => location.reload(), 600);
    } else showToast(r.error);
  }
  const testSizes = $derived(Array.from(new Set([...($det ? [`${$det.widthMm}x${$det.heightMm}`] : []), ...LABEL_PRESETS.map((x) => x.id)])));
</script>

<header class="topbar"><h1>Settings</h1></header>

<main class="page">
  <section class="card stack" aria-label="Clinic details">
    <h2>Clinic details</h2>
    <p class="muted small">Used by <code>{"{clinic.name}"}</code>, <code>{"{clinic.phone}"}</code> and the clinic logo on labels.</p>
    <label class="field">Clinic name<input bind:value={p.name} /></label>
    <label class="field">Address<input bind:value={p.address} /></label>
    <label class="field">Phone<input bind:value={p.phone} inputmode="tel" /></label>
    <label class="field">MMC no.<input bind:value={p.mmc} /></label>
    <div class="row">
      {#if p.logo}<img class="logo" src={p.logo} alt="Clinic logo" />{/if}
      <label class="btn">{p.logo ? "Change logo" : "Add logo"}<input type="file" accept="image/*" hidden onchange={onLogo} /></label>
      {#if p.logo}<button class="btn danger" onclick={() => (p.logo = undefined)}>Remove</button>{/if}
    </div>
    <button class="btn primary" onclick={saveClinic}>Save clinic details</button>
  </section>

  <section class="card stack" aria-label="Printer">
    <h2>Printer</h2>
    <label class="field">Max print width (mm)<input type="number" min="20" max="60" step="0.1" bind:value={s.maxPrintWidthMm} /></label>
    <p class="muted small">
      {#if $st.printheadMm}Printer reports {$st.printheadMm} mm. {/if}The B1 Pro prints 48 mm. Check with the test page: the border should meet the label edge.
    </p>
    <label class="field">Default darkness (1–5)<input type="number" min="1" max="5" bind:value={s.density} /></label>
    <label class="field">Print method
      <select bind:value={s.printTask}>
        <option value="auto">Automatic (recommended)</option>
        <option value="D110M_V4">D110M_V4</option>
        <option value="B1">B1</option>
      </select>
    </label>
    <p class="muted small">If prints come out blank, try the other method.</p>
    <button class="btn primary" onclick={saveSet}>Save settings</button>
    <div class="row">
      <select aria-label="Test page size" bind:value={testSize}>{#each testSizes as t}<option value={t}>{t.replace("x", " × ")} mm</option>{/each}</select>
      <button class="btn" onclick={() => go(`/print/testpage-${testSize}`)}>Print test page</button>
    </div>
  </section>

  <section class="card stack" aria-label="Backup">
    <h2>Backup</h2>
    <p class="muted small">Everything is stored only on this phone. Save a backup file to move to a new phone.</p>
    <div class="row">
      <button class="btn" onclick={doExport}>Export backup</button>
      <label class="btn">Import backup<input type="file" accept="application/json,.json" hidden onchange={doImport} /></label>
    </div>
  </section>
</main>

<BottomNav onnew={() => go("/")} />

<style>
  .page { display: grid; gap: 14px; }
  .stack { display: grid; gap: 10px; }
  h2 { margin: 0; font-size: 18px; }
  .small { font-size: 13px; margin: 0; }
  .logo { width: 48px; height: 48px; object-fit: contain; border: 1px solid var(--line); border-radius: 8px; background: white; }
  select { padding: 10px; border: 1px solid var(--line); border-radius: 10px; font-size: 15px; }
  code { background: var(--brand-soft); padding: 1px 6px; border-radius: 6px; }
  .row { flex-wrap: wrap; }
</style>
