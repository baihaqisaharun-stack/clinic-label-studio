<script lang="ts">
  import { onMount } from "svelte";
  import { route } from "./router";
  import { loadAppState, toast } from "./lib/store/app";
  import Home from "./routes/Home.svelte";
  import Editor from "./routes/Editor.svelte";
  import Print from "./routes/Print.svelte";
  import Batch from "./routes/Batch.svelte";
  import Library from "./routes/Library.svelte";
  import Settings from "./routes/Settings.svelte";
  import About from "./routes/About.svelte";

  let ready = $state(false);
  onMount(async () => {
    try {
      await loadAppState();
    } finally {
      ready = true;
    }
  });
</script>

<div class="app">
  {#if !ready}
    <header class="topbar"><h1>Clinic Label Studio</h1></header>
  {:else if $route.name === "edit"}
    {#key $route.params.id}<Editor id={$route.params.id} />{/key}
  {:else if $route.name === "print"}
    {#key $route.params.id}<Print id={$route.params.id} />{/key}
  {:else if $route.name === "batch"}
    {#key $route.params.id}<Batch id={$route.params.id} />{/key}
  {:else if $route.name === "library"}
    <Library />
  {:else if $route.name === "settings"}
    <Settings />
  {:else if $route.name === "about"}
    <About />
  {:else}
    <Home />
  {/if}
  {#if $toast}<div class="toast" role="status">{$toast}</div>{/if}
</div>

<style>
  .toast { position: fixed; left: 50%; bottom: 96px; transform: translateX(-50%); background: #0f172a; color: white; padding: 10px 18px; border-radius: 99px; z-index: 100; font-weight: 600; box-shadow: var(--shadow); max-width: 90vw; text-align: center; }
</style>
