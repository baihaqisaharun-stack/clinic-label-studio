<script lang="ts">
  import { onMount } from "svelte";
  import { go } from "../router";
  import { deleteDrug, listDrugs, saveDrug, type Drug } from "../lib/store/db";
  import { uid } from "../lib/doc/model";
  import BottomNav from "../components/BottomNav.svelte";

  let drugs = $state.raw<Drug[]>([]);
  let editing = $state<Drug | null>(null);
  let strengths = $state("");
  const load = async () => (drugs = await listDrugs());
  onMount(load);

  function start(d?: Drug) {
    editing = d ? { ...d } : { id: uid("drug"), name: "", strengths: [], storage: "", expiryDays: undefined };
    strengths = editing.strengths.join(", ");
  }
  async function save() {
    if (!editing || !editing.name.trim()) return;
    await saveDrug({ ...editing, name: editing.name.trim(), strengths: strengths.split(",").map((s) => s.trim()).filter(Boolean), expiryDays: editing.expiryDays ? Number(editing.expiryDays) : undefined });
    editing = null;
    await load();
  }
  async function remove(d: Drug) {
    if (!confirm(`Delete ${d.name}?`)) return;
    await deleteDrug(d.id);
    await load();
  }
</script>

<header class="topbar"><h1>Drugs &amp; peptides</h1></header>
<main class="page">
  <p class="muted small">Names here appear as suggestions on Drug/Peptide fields. Choosing one fills in its storage and strength.</p>
  {#if editing}
    <div class="card stack">
      <label class="field">Name<input bind:value={editing.name} placeholder="e.g. BPC-157" /></label>
      <label class="field">Strengths (comma separated)<input bind:value={strengths} placeholder="5 mg, 10 mg" /></label>
      <label class="field">Storage<input bind:value={editing.storage} placeholder="Keep 2–8 °C" /></label>
      <label class="field">Use within (days after opening)<input type="number" min="0" bind:value={editing.expiryDays} /></label>
      <div class="row"><button class="btn primary" onclick={save}>Save</button><button class="btn" onclick={() => (editing = null)}>Cancel</button></div>
    </div>
  {:else}
    <button class="btn primary" onclick={() => start()}>+ Add drug</button>
  {/if}
  {#if !drugs.length && !editing}<p class="muted">No drugs yet.</p>{/if}
  <ul class="list">
    {#each drugs as d (d.id)}
      <li class="card">
        <div class="info"><strong>{d.name}</strong><span class="muted small">{[d.strengths.join(", "), d.storage, d.expiryDays ? `${d.expiryDays} days` : ""].filter(Boolean).join(" · ")}</span></div>
        <button class="btn" onclick={() => start(d)}>Edit</button>
        <button class="btn danger" onclick={() => remove(d)}>Delete</button>
      </li>
    {/each}
  </ul>
</main>
<BottomNav onnew={() => go("/")} />

<style>
  .page { display: grid; gap: 12px; }
  .stack { display: grid; gap: 10px; }
  .small { font-size: 13px; margin: 0; }
  .list { list-style: none; padding: 0; margin: 0; display: grid; gap: 8px; }
  .list li { display: flex; align-items: center; gap: 8px; padding: 12px; }
  .info { flex: 1; display: grid; min-width: 0; }
</style>
