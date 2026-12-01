<script lang="ts">
  import type { FieldDef } from "../../lib/doc/model";
  let {
    fields,
    usedKeys,
    onchange,
    onbatch,
  }: { fields: FieldDef[]; usedKeys: string[]; onchange: (f: FieldDef[]) => void; onbatch: () => void } = $props();

  const undeclared = $derived(usedKeys.filter((k) => !fields.some((f) => f.key === k)));
  const pretty = (k: string) => k.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
  const set = (i: number, patch: Partial<FieldDef>) => onchange(fields.map((f, j) => (j === i ? { ...f, ...patch } : f)));
  const str = (e: Event) => (e.currentTarget as HTMLInputElement).value;
</script>

<div class="fields">
  <p class="muted small">Fields are the blanks you fill in before printing, like <code>{"{patient}"}</code>. Add them to text with the Field button.</p>
  {#each fields as f, i (f.key)}
    <div class="card f">
      <div class="row">
        <code>{`{${f.key}}`}</code>
        <span class="spacer"></span>
        <button class="btn danger" aria-label={`Remove field ${f.key}`} onclick={() => onchange(fields.filter((_, j) => j !== i))}>✕</button>
      </div>
      <label class="field">Label<input value={f.label} onchange={(e) => set(i, { label: str(e) })} /></label>
      <div class="row wrap">
        <label class="field grow">Type
          <select value={f.type} onchange={(e) => set(i, { type: str(e) as FieldDef["type"], listSource: str(e) === "list" ? "drugs" : undefined })}>
            <option value="text">Text</option><option value="number">Number</option><option value="date">Date</option><option value="list">Drug list</option>
          </select>
        </label>
        <label class="check"><input type="checkbox" checked={f.required} onchange={(e) => set(i, { required: (e.currentTarget as HTMLInputElement).checked })} /> Required</label>
      </div>
      {#if f.type === "date"}
        <div class="row wrap">
          <label class="field grow">Auto from
            <select value={f.derive?.from ?? ""} onchange={(e) => set(i, { derive: str(e) ? { from: str(e), addDays: f.derive?.addDays ?? 28 } : undefined })}>
              <option value="">— none —</option>
              {#each fields.filter((x) => x.type === "date" && x.key !== f.key) as o}<option value={o.key}>{o.label}</option>{/each}
            </select>
          </label>
          {#if f.derive}<label class="field grow">+ days<input type="number" value={f.derive.addDays} onchange={(e) => set(i, { derive: { from: f.derive!.from, addDays: Number(str(e)) } })} /></label>{/if}
        </div>
      {:else}
        <label class="field">Default value<input value={f.default ?? ""} onchange={(e) => set(i, { default: str(e) || undefined })} /></label>
      {/if}
    </div>
  {/each}
  {#each undeclared as k}
    <div class="row"><code>{`{${k}}`}</code><span class="muted small">used but not set up</span><span class="spacer"></span><button class="btn" onclick={() => onchange([...fields, { key: k, label: pretty(k), type: "text", required: false }])}>Set up</button></div>
  {/each}
  <button class="btn primary" onclick={onbatch}>Batch print from a list…</button>
</div>

<style>
  .fields { display: grid; gap: 10px; }
  .f { display: grid; gap: 8px; padding: 12px; }
  .spacer { flex: 1; }
  .wrap { flex-wrap: wrap; }
  .grow { flex: 1; min-width: 120px; }
  .check { display: flex; align-items: center; gap: 6px; font-size: 14px; }
  .small { font-size: 13px; }
  code { background: var(--brand-soft); color: var(--brand-dark); padding: 2px 6px; border-radius: 6px; }
</style>
