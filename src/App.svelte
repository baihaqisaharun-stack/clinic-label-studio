<script lang="ts">
  import { route } from "./router";
</script>

<div class="app">
  {#if $route.name === "home"}
    <header class="topbar"><h1>Clinic Label Studio</h1></header>
    <main class="page"></main>
  {:else}
    <header class="topbar"><h1>Clinic Label Studio</h1></header>
    <main class="page"></main>
  {/if}
</div>
