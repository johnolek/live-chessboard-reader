<script lang="ts">
  import { IconArrowsUpDown, IconBroadcast, IconCheck, IconCopy, IconExternalLink, IconEye, IconEyeOff } from "@tabler/icons-svelte-runes";
  import { untrack } from "svelte";
  import { fade } from "svelte/transition";
  import type { Square } from "chess.js";
  import type { TrackedBoard } from "../../core/board_tracker";
  import { describePosition, type Side } from "../../core/position";
  import { boardPositionFile } from "../../core/position_file";
  import BoardPreview from "./BoardPreview.svelte";
  import ConfidenceMeter from "./ConfidenceMeter.svelte";
  import { fadeInParams } from "./fade_in";
  import { translations } from "./i18n/translations.svelte";
  import type { LichessFollower } from "./lichess_follower.svelte";

  let t = $derived(translations.t);

  const COPIED_SHOWN_MS = 1500;
  const SHOW_PREVIEW_KEY = "boardPreviewShown";

  let {
    board,
    follower,
    hasLichessToken,
    onneedtoken,
  }: { board: TrackedBoard; follower: LichessFollower; hasLichessToken: boolean; onneedtoken: () => void } = $props();
  let copied = $state(false);
  let showPreview = $state(localStorage.getItem(SHOW_PREVIEW_KEY) === "true");
  let flipped = $state(false);
  let turnChoice = $state<{ placement: string; turn: Side } | null>(null);
  // A picked turn holds only while the board shows the position it was picked for
  let chosenTurn = $derived(turnChoice?.placement === board.read.placement ? turnChoice.turn : null);
  let position = $derived(describePosition(board.read, { flipped, turn: chosenTurn }, board.previousRead));
  let lastMove = $derived<[Square, Square] | null>(position.lastMove ? [position.lastMove.from, position.lastMove.to] : null);
  let following = $derived(follower.following);

  // Confidence changes on nearly every read. It is written with the other fields but does not trigger a write.
  let positionFileKey = $derived(JSON.stringify([position.fen, position.orientation, position.lastMove, board.read.reliable, board.onScreen]));

  $effect(() => {
    if (following) follower.record(position.fen);
  });

  $effect(() => {
    positionFileKey;
    const file = untrack(() => boardPositionFile(position, board.read, board.onScreen, new Date().toISOString()));
    window.chessboardReader.writePosition(file);
  });

  async function copyFen(): Promise<void> {
    await window.chessboardReader.copyText(position.fen);
    copied = true;
    setTimeout(() => (copied = false), COPIED_SHOWN_MS);
  }

  function toggleFollowing(): void {
    if (following) {
      follower.unfollow();
    } else if (hasLichessToken) {
      follower.follow(position.fen);
    } else {
      onneedtoken();
    }
  }

  function togglePreview(): void {
    showPreview = !showPreview;
    localStorage.setItem(SHOW_PREVIEW_KEY, String(showPreview));
  }

  function switchTurn(): void {
    const turn = position.turn === "w" ? "b" : "w";
    turnChoice = { placement: board.read.placement, turn };
  }
</script>

<section class="board-card" class:off-screen={!board.onScreen}>
  <div class="status">
    <ConfidenceMeter confidence={board.read.confidence} label={t.confidence(Math.round(board.read.confidence * 100))} />
    {#if following && follower.pushFailed}
      <span class="warning" transition:fade={fadeInParams()}>{t.couldNotReachLichess}</span>
    {:else if !board.onScreen}
      <span transition:fade={fadeInParams()}>{t.notOnScreen}</span>
    {/if}
  </div>
  {#if showPreview}
    <div class="preview-frame dims-off-screen">
      <BoardPreview fen={position.fen} orientation={position.orientation} {lastMove} />
    </div>
  {/if}
  <div class="actions">
    <button type="button" class="quiet" onclick={togglePreview}>
      {#if showPreview}<IconEyeOff size={16} /> {t.hideBoard}{:else}<IconEye size={16} /> {t.showBoard}{/if}
    </button>
  </div>
  <code class="fen dims-off-screen">{position.fen}</code>
  <div class="actions">
    <button type="button" class="copy" onclick={copyFen}>
      {#if copied}<IconCheck size={16} /> {t.copied}{:else}<IconCopy size={16} /> {t.copyFen}{/if}
    </button>
    <button type="button" onclick={() => (flipped = !flipped)}><IconArrowsUpDown size={16} /> {t.flip}</button>
    <button type="button" onclick={switchTurn}>
      <span class="turn-dot" class:black={position.turn === "b"}></span>
      {position.turn === "w" ? t.whiteToMove : t.blackToMove}
    </button>
  </div>
  <div class="actions">
    <button type="button" class:pressed={following} aria-pressed={following} onclick={toggleFollowing}><IconBroadcast size={16} /> {t.followOnLichess}</button>
    {#if following && follower.roundUrl}
      <button type="button" class="link" transition:fade={fadeInParams()} onclick={() => window.chessboardReader.openWebPage(follower.roundUrl!)}><IconExternalLink size={16} /> {t.openOnLichess}</button>
    {/if}
  </div>
</section>
