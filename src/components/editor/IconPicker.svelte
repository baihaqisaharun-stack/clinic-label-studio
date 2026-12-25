<script lang="ts">
  import Sheet from "../Sheet.svelte";
  import IconGrid from "./IconGrid.svelte";
  let { onpick, onclose }: { onpick: (name: string) => void; onclose: () => void } = $props();
</script>

<Sheet title="Icons" {onclose}><IconGrid {onpick} /></Sheet>
