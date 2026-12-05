<script lang="ts">
  import { resolveOrientation } from "@scoriiu/fenshot";
  import { IconPlayerPause, IconPlayerPlay, IconSettings } from "@tabler/icons-svelte-runes";
  import { onMount, untrack } from "svelte";
  import { fade } from "svelte/transition";
  import type { TrackedBoard } from "../../core/board_tracker";
  import BoardCard from "./BoardCard.svelte";
  import { fadeInParams } from "./fade_in";
  import { LichessFollower } from "./lichess_follower.svelte";
  import { ScreenReader } from "./screen_reader.svelte";
  import SettingsView from "./SettingsView.svelte";

  const reader = new ScreenReader();
  const follower = new LichessFollower();
  let view = $state<"boards" | "settings">("boards");
  let hasLichessToken = $state(false);
  let shownBoards = $derived(reader.boards.filter((board) => !isMirror(board)));

  onMount(() => {
    reader.start();
    checkLichessToken();
  });

  $effect(() => {
    const boardIds = reader.boards.map((board) => board.id);
    untrack(() => follower.forgetBoardsExcept(boardIds));
  });

  /** A Lichess tab showing a followed game on the same screen */
  function isMirror(board: TrackedBoard): boolean {
    if (follower.isFollowing(board.id)) return false;

    const placement = resolveOrientation(board.read.placement).placement;
    return follower.sentPlacements.includes(placement);
  }

  async function checkLichessToken(): Promise<void> {
    hasLichessToken = await window.chessboardReader.hasLichessToken();
  }

  function closeSettings(): void {
    view = "boards";
    checkLichessToken();
  }
</script>

<main>
  {#if view === "settings"}
    <SettingsView ondone={closeSettings} />
  {:else}
    <div class="actions">
      {#if reader.paused}
        <button type="button" onclick={() => reader.resume()}><IconPlayerPlay size={16} /> Resume</button>
      {:else}
        <button type="button" onclick={() => reader.pause()}><IconPlayerPause size={16} /> Pause</button>
      {/if}
      <button type="button" onclick={() => (view = "settings")}><IconSettings size={16} /> Settings</button>
    </div>
    {#if reader.captureFailed}
      <p class="notice" transition:fade={fadeInParams()}>Allow screen recording for Live Chessboard Reader in System Settings</p>
    {:else}
      {#each shownBoards as board (board.id)}
        <div transition:fade={fadeInParams()}>
          <BoardCard {board} {follower} {hasLichessToken} onneedtoken={() => (view = "settings")} />
        </div>
      {:else}
        {#if reader.hasRead}
          <p class="notice" transition:fade={fadeInParams()}>No board on screen</p>
        {/if}
      {/each}
    {/if}
  {/if}
</main>
