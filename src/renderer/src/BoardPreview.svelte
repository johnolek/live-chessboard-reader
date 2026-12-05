<script lang="ts">
  import { Chessground } from "@lichess-org/chessground";
  import type { Api } from "@lichess-org/chessground/api";
  import type { Square } from "chess.js";
  import { onMount } from "svelte";

  let { fen, orientation, lastMove }: { fen: string; orientation: "white" | "black"; lastMove: [Square, Square] | null } = $props();
  let element: HTMLDivElement;
  let board = $state<Api | null>(null);

  onMount(() => {
    // At preview size the coordinate letters spill outside the board
    const api = Chessground(element, { viewOnly: true, coordinates: false });
    board = api;
    return () => api.destroy();
  });

  $effect(() => {
    board?.set({ fen, orientation, lastMove: lastMove ?? undefined });
  });
</script>

<div class="preview cg-wrap" bind:this={element}></div>
