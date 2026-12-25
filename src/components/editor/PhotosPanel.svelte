<script lang="ts">
  let { onfile, onlogo, hasLogo }: { onfile: (f: File) => void; onlogo: () => void; hasLogo: boolean } = $props();
</script>

<div class="photos">
  <label class="big">
    <span class="ic">⇪</span>
    <strong>Upload a photo or logo</strong>
    <span class="muted">PNG or JPG. It is turned into black dots for printing.</span>
    <input type="file" accept="image/*" hidden onchange={(e) => { const f = (e.currentTarget as HTMLInputElement).files?.[0]; if (f) onfile(f); (e.currentTarget as HTMLInputElement).value = ""; }} />
  </label>
  <button class="big" onclick={onlogo}>
    <span class="ic">◎</span>
    <strong>Clinic logo</strong>
    <span class="muted">{hasLogo ? "The logo from Settings" : "Add a logo in Settings first"}</span>
  </button>
</div>

<style>
  .photos { display: grid; gap: 10px; }
  .big { display: grid; gap: 4px; justify-items: start; text-align: left; border: 1px dashed var(--brand); background: white; border-radius: 14px; padding: 14px; cursor: pointer; color: var(--text); }
  .ic { font-size: 22px; color: var(--brand); }
  .muted { font-size: 13px; }
</style>
