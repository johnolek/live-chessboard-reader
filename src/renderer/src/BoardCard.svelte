<script lang="ts">
  import { Chessboard } from "@chess-hair/frontend-stuff";
  import { IconArrowsUpDown, IconCopy } from "@tabler/icons-svelte-runes";
  import { fade } from "svelte/transition";
  import type { Square } from "chess.js";
  import type { TrackedBoard } from "../../core/board_tracker";
  import { describePosition, type Side } from "../../core/position";
  import { fadeInParams } from "./fade_in";

  const COPIED_SHOWN_MS = 1500;

  let { board }: { board: TrackedBoard } = $props();
  let copied = $state(false);
  let flipped = $state(false);
  let turnChoice = $state<{ placement: string; turn: Side } | null>(null);
  // A picked turn holds only while the board shows the position it was picked for
  let chosenTurn = $derived(turnChoice?.placement === board.read.placement ? turnChoice.turn : null);
  let position = $derived(describePosition(board.read, { flipped, turn: chosenTurn }, board.previousRead));
  let lastMove = $derived<[Square, Square] | null>(position.lastMove ? [position.lastMove.from, position.lastMove.to] : null);

  async function copyFen(): Promise<void> {
    await window.chessboardReader.copyText(position.fen);
    copied = true;
    setTimeout(() => (copied = false), COPIED_SHOWN_MS);
  }

  function switchTurn(): void {
    const turn = position.turn === "w" ? "b" : "w";
    turnChoice = { placement: board.read.placement, turn };
  }
</script>

<section class="board-card">
  <div class="preview">
    <Chessboard mode="viewOnly" fen={position.fen} orientation={position.orientation} {lastMove} showSettings={false} />
  </div>
  <code class="fen">{position.fen}</code>
  {#if !board.read.reliable}
    <p class="warning" transition:fade={fadeInParams()}>Check this position</p>
  {/if}
  <div class="actions">
    <button type="button" onclick={copyFen}><IconCopy size={16} /> Copy FEN</button>
    {#if copied}
      <span class="copied" transition:fade={fadeInParams()}>Copied</span>
    {/if}
  </div>
  <div class="actions">
    <button type="button" onclick={() => (flipped = !flipped)}><IconArrowsUpDown size={16} /> Flip</button>
    <button type="button" onclick={switchTurn}>
      <span class="turn-dot" class:black={position.turn === "b"}></span>
      {position.turn === "w" ? "White to move" : "Black to move"}
    </button>
  </div>
</section>
