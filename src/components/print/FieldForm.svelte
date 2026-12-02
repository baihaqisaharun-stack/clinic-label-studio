<script lang="ts">
  import type { FieldDef } from "../../lib/doc/model";
  import type { Drug } from "../../lib/store/db";
  let {
    fields,
    inputs,
    resolved,
    recent,
    drugs,
    onset,
  }: {
    fields: FieldDef[];
    inputs: Record<string, string>;
    resolved: Record<string, string>;
    recent: Record<string, string[]>;
    drugs: Drug[];
    onset: (key: string, value: string) => void;
  } = $props();
  const val = (e: Event) => (e.currentTarget as HTMLInputElement).value;
</script>

<div class="form">
  {#each fields as f (f.key)}
    {#if f.type === "date" && f.derive && !inputs[f.key]}
      <div class="field derived">
        <span>{f.label}</span>
        <div class="row"><output>{resolved[f.key] || "—"}</output><span class="muted small">⟳ auto from {fields.find((x) => x.key === f.derive?.from)?.label ?? f.derive.from}</span>
          <button class="link" onclick={() => onset(f.key, resolved[f.key] ? resolved[f.key].split("/").reverse().join("-") : "")}>Change</button></div>
      </div>
    {:else if f.type === "date"}
      <label class="field">{f.label}{f.required ? " *" : ""}<input type="date" value={inputs[f.key] ?? ""} oninput={(e) => onset(f.key, val(e))} /></label>
    {:else if f.multiline}
      <label class="field">{f.label}{f.required ? " *" : ""}<textarea rows="4" value={inputs[f.key] ?? ""} placeholder={f.default ?? ""} oninput={(e) => onset(f.key, (e.currentTarget as HTMLTextAreaElement).value)}></textarea></label>
    {:else}
      <label class="field">{f.label}{f.required ? " *" : ""}
        <input
          type={f.type === "number" ? "number" : "text"}
          inputmode={f.type === "number" ? "decimal" : "text"}
          list={`dl-${f.key}`}
          value={inputs[f.key] ?? ""}
          placeholder={f.default ?? ""}
          oninput={(e) => onset(f.key, val(e))}
        />
        <datalist id={`dl-${f.key}`}>
          {#if f.type === "list"}{#each drugs as d}<option value={d.name}></option>{/each}{/if}
          {#each recent[f.key] ?? [] as r}<option value={r}></option>{/each}
        </datalist>
      </label>
    {/if}
  {/each}
</div>

<style>
  .form { display: grid; gap: 10px; }
  .derived { display: grid; gap: 4px; font-size: 14px; color: var(--muted); }
  .derived output { font-weight: 700; color: var(--text); font-size: 16px; }
  .derived .row { gap: 10px; flex-wrap: wrap; }
  .link { border: 0; background: none; color: var(--brand); padding: 0; text-decoration: underline; }
  .small { font-size: 12px; }
</style>
