<script lang="ts">
  import { IconArrowsUpDown, IconBroadcast, IconCopy, IconExternalLink } from "@tabler/icons-svelte-runes";
  import { fade } from "svelte/transition";
  import type { Square } from "chess.js";
  import type { TrackedBoard } from "../../core/board_tracker";
  import { describePosition, type Side } from "../../core/position";
  import BoardPreview from "./BoardPreview.svelte";
  import { fadeInParams } from "./fade_in";
  import type { LichessFollower } from "./lichess_follower.svelte";

  const COPIED_SHOWN_MS = 1500;

  let {
    board,
    follower,
    hasLichessToken,
    onneedtoken,
  }: { board: TrackedBoard; follower: LichessFollower; hasLichessToken: boolean; onneedtoken: () => void } = $props();
  let copied = $state(false);
  let flipped = $state(false);
  let turnChoice = $state<{ placement: string; turn: Side } | null>(null);
  // A picked turn holds only while the board shows the position it was picked for
  let chosenTurn = $derived(turnChoice?.placement === board.read.placement ? turnChoice.turn : null);
  let position = $derived(describePosition(board.read, { flipped, turn: chosenTurn }, board.previousRead));
  let lastMove = $derived<[Square, Square] | null>(position.lastMove ? [position.lastMove.from, position.lastMove.to] : null);
  let following = $derived(follower.isFollowing(board.id));

  $effect(() => {
    if (following) follower.record(board.id, position.fen);
  });

  async function copyFen(): Promise<void> {
    await window.chessboardReader.copyText(position.fen);
    copied = true;
    setTimeout(() => (copied = false), COPIED_SHOWN_MS);
  }

  function toggleFollowing(): void {
    if (following) {
      follower.unfollow(board.id);
    } else if (hasLichessToken) {
      follower.follow(board.id, position.fen);
    } else {
      onneedtoken();
    }
  }

  function switchTurn(): void {
    const turn = position.turn === "w" ? "b" : "w";
    turnChoice = { placement: board.read.placement, turn };
  }
</script>

<section class="board-card" class:off-screen={!board.onScreen}>
  <div class="status">
    <span class:warning={!board.read.reliable}>Confidence {Math.round(board.read.confidence * 100)}%</span>
    {#if following && follower.pushFailed}
      <span class="warning" transition:fade={fadeInParams()}>Couldn't reach Lichess</span>
    {:else if !board.onScreen}
      <span transition:fade={fadeInParams()}>Not on screen</span>
    {/if}
  </div>
  <div class="dims-off-screen">
    <BoardPreview fen={position.fen} orientation={position.orientation} {lastMove} />
  </div>
  <code class="fen dims-off-screen">{position.fen}</code>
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
  <div class="actions">
    <button type="button" class:pressed={following} aria-pressed={following} onclick={toggleFollowing}><IconBroadcast size={16} /> Follow on Lichess</button>
    {#if following && follower.roundUrl}
      <button type="button" class="link" transition:fade={fadeInParams()} onclick={() => window.chessboardReader.openWebPage(follower.roundUrl!)}><IconExternalLink size={16} /> Open on Lichess</button>
    {/if}
  </div>
</section>
