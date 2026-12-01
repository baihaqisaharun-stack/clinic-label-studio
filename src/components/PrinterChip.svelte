<script lang="ts">
  import { printer } from "../lib/print/instance";
  import { showToast } from "../lib/store/app";
  let { compact = false }: { compact?: boolean } = $props();
  const st = printer.state;
  const det = printer.detectedLabel;

  async function toggle() {
    try {
      if ($st.status === "connected" || $st.status === "printing") await printer.disconnect();
      else await printer.connect();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (!/cancel|chooser/i.test(msg)) showToast(msg);
    }
  }
  const label = $derived(
    $st.status === "connected" ? "Connected" : $st.status === "printing" ? "Printing…" : $st.status === "connecting" ? "Connecting…" : $st.status === "unsupported" ? "Needs Chrome" : $st.status === "error" ? "Try again" : "Connect",
  );
</script>

<div class="chip" class:compact class:ok={$st.status === "connected" || $st.status === "printing"}>
  <span class="dot"></span>
  <div class="info">
    <strong>{$st.model ? $st.model.replace("_", " ") : "Printer"}</strong>
    {#if !compact}
      <span class="muted small">
        {#if $st.status === "connected" || $st.status === "printing"}
          {$st.batteryPct !== undefined ? `Battery ${$st.batteryPct}%` : ""}{$det ? ` · ${$det.widthMm}×${$det.heightMm} mm loaded` : ""}{$det?.remaining !== undefined ? ` · ${$det.remaining} left` : ""}{$st.lidClosed === false ? " · Lid open" : ""}
        {:else if $st.status === "unsupported"}
          Open in Chrome on Android to print
        {:else if $st.status === "error"}
          {$st.error}
        {:else}
          Turn on the B1 Pro, then connect
        {/if}
      </span>
    {/if}
  </div>
  <button class="btn" class:primary={$st.status !== "connected"} disabled={$st.status === "unsupported" || $st.status === "connecting" || $st.status === "printing"} onclick={toggle}>
    {$st.status === "connected" ? "Disconnect" : label}
  </button>
</div>

<style>
  .chip { display: flex; align-items: center; gap: 10px; background: white; border-radius: var(--radius); padding: 12px 14px; box-shadow: var(--shadow); }
  .chip.compact { padding: 8px 10px; }
  .dot { width: 10px; height: 10px; border-radius: 50%; background: #cbd5e1; flex: none; }
  .ok .dot { background: #22c55e; box-shadow: 0 0 0 4px #dcfce7; }
  .info { flex: 1; display: grid; min-width: 0; }
  .small { font-size: 13px; overflow: hidden; text-overflow: ellipsis; }
</style>
