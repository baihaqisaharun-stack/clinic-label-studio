<script lang="ts">
  import { onMount } from "svelte";
  import type { LabelDoc } from "../lib/doc/model";
  import { renderLabel } from "../lib/render/renderLabel";
  import { resolveValues } from "../lib/doc/fields";
  import { todayLocal } from "../lib/doc/dates";
  import { sampleValuesFor } from "../lib/templates/builtin";
  import { profile, settings } from "../lib/store/app";
  import { get } from "svelte/store";

  let {
    doc,
    subtitle = "",
    sample = false,
    actions,
  }: { doc: LabelDoc; subtitle?: string; sample?: boolean; actions: { label: string; aria?: string; primary?: boolean; danger?: boolean; run: () => void }[] } = $props();

  let thumb = $state<string | null>(null);
  let box: HTMLElement | undefined = $state();

  /** Render the thumbnail only once the card scrolls into view (cheap on phones with many templates). */
  function whenVisible(el: HTMLElement, run: () => void) {
    if (typeof IntersectionObserver === "undefined") return run();
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        io.disconnect();
        run();
      }
    }, { rootMargin: "200px" });
    io.observe(el);
  }

  onMount(() => {
    if (box) whenVisible(box, () => void draw());
  });

  async function draw() {
    try {
      const p = get(profile);
      const prof = { ...p, name: p.name || "Your Clinic", phone: p.phone || "03-0000 0000" };
      const vals = sample ? resolveValues(doc, sampleValuesFor(doc.id), { today: todayLocal(), profile: prof }).values : resolveValues(doc, {}, { today: todayLocal(), profile: prof }).values;
      const r = await renderLabel(doc, vals, { maxPrintWidthMm: get(settings).maxPrintWidthMm, profile: prof, dpi: 150 });
      thumb = r.canvas.toDataURL("image/png");
    } catch {
      thumb = null;
    }
  }
</script>

<article class="tcard" aria-label={doc.name} bind:this={box}>
  <div class="thumb">{#if thumb}<img src={thumb} alt="" />{/if}</div>
  <div class="meta">
    <strong>{doc.name}</strong>
    <span class="muted">{doc.widthMm}×{doc.heightMm} mm{doc.colorMode === "redblack" ? " · red" : ""}{subtitle ? ` · ${subtitle}` : ""}</span>
  </div>
  <div class="acts">
    {#each actions as a}<button class="btn" class:primary={a.primary} class:danger={a.danger} aria-label={a.aria ?? a.label} onclick={a.run}>{a.label}</button>{/each}
  </div>
</article>

<style>
  .tcard { background: white; border-radius: var(--radius); box-shadow: var(--shadow); padding: 12px; display: grid; gap: 8px; }
  .thumb { background: #f1f5f9; border-radius: 10px; height: 116px; display: flex; align-items: center; justify-content: center; overflow: hidden; padding: 8px; }
  .thumb img { max-width: 100%; max-height: 100px; width: auto; height: auto; object-fit: contain; box-shadow: 0 1px 4px rgba(0, 0, 0, 0.15); background: white; }
  .meta { display: grid; gap: 2px; font-size: 14px; min-width: 0; }
  .meta strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .meta .muted { font-size: 12px; }
  .acts { display: flex; gap: 6px; flex-wrap: wrap; }
  .acts .btn { padding: 7px 12px; font-size: 13px; }
</style>
