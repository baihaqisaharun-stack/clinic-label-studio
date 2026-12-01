<script lang="ts">
  let { canvas, busy = false }: { canvas: HTMLCanvasElement | null; busy?: boolean } = $props();
  let host: HTMLDivElement | undefined = $state();
  $effect(() => {
    if (!host) return;
    host.replaceChildren();
    if (canvas) {
      canvas.classList.add("pv");
      host.appendChild(canvas);
    }
  });
</script>

<div class="preview" class:busy>
  <div class="paper" bind:this={host}></div>
  <p class="muted small">Exactly what the printer will print (300 dpi)</p>
</div>

<style>
  .preview { display: grid; justify-items: center; gap: 6px; }
  .paper { background: white; border-radius: 6px; box-shadow: 0 2px 12px rgba(15, 23, 42, 0.15); padding: 0; overflow: hidden; max-width: 100%; min-height: 40px; min-width: 80px; }
  .paper :global(canvas.pv) { display: block; width: min(100%, 520px); height: auto; image-rendering: pixelated; }
  .busy .paper { opacity: 0.6; }
  .small { font-size: 12px; margin: 0; }
</style>
