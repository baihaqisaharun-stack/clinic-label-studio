<script lang="ts">
  import { go, route } from "../router";
  let { onnew }: { onnew: () => void } = $props();
</script>

<nav class="bnav" aria-label="Main">
  <button class:on={$route.name === "home"} onclick={() => go("/")}><span>⌂</span>Home</button>
  <button class:on={$route.name === "library"} onclick={() => go("/library")}><span>℞</span>Drugs</button>
  <button class="plus" aria-label="New label" onclick={onnew}>+</button>
  <button class:on={$route.name === "settings"} onclick={() => go("/settings")}><span>⚙</span>Settings</button>
  <button class:on={$route.name === "about"} onclick={() => go("/about")}><span>ⓘ</span>About</button>
</nav>

<style>
  .bnav { position: fixed; left: 0; right: 0; bottom: 0; display: flex; align-items: center; justify-content: space-around; background: white; border-top: 1px solid var(--line); padding: 6px 4px calc(6px + env(safe-area-inset-bottom)); z-index: 20; }
  .bnav button { border: 0; background: none; display: grid; justify-items: center; gap: 2px; font-size: 11px; color: var(--muted); min-width: 56px; }
  .bnav button span { font-size: 20px; line-height: 1; }
  .bnav button.on { color: var(--brand); font-weight: 700; }
  .bnav .plus { width: 56px; height: 44px; border-radius: 14px; background: var(--brand); color: white; font-size: 28px; font-weight: 400; display: grid; place-items: center; box-shadow: 0 4px 12px rgba(15, 118, 110, 0.35); }
</style>
