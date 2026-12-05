<script lang="ts">
  import { IconBorderCorners, IconMaximize, IconPlayerPause, IconPlayerPlay, IconSettings } from "@tabler/icons-svelte-runes";
  import { onMount } from "svelte";
  import { fade } from "svelte/transition";
  import BoardCard from "./BoardCard.svelte";
  import { fadeInParams } from "./fade_in";
  import { LichessFollower } from "./lichess_follower.svelte";
  import { ScreenReader } from "./screen_reader.svelte";
  import SettingsView from "./SettingsView.svelte";

  const follower = new LichessFollower();
  const reader = new ScreenReader((placement) => follower.isMirror(placement));
  let view = $state<"board" | "settings">("board");
  let hasLichessToken = $state(false);
  let hasRegion = $state(false);

  onMount(() => {
    reader.start();
    checkLichessToken();
    checkRegion();
    window.chessboardReader.onRegionChanged(() => checkRegion());
  });

  async function checkLichessToken(): Promise<void> {
    hasLichessToken = await window.chessboardReader.hasLichessToken();
  }

  async function checkRegion(): Promise<void> {
    hasRegion = await window.chessboardReader.hasRegion();
  }

  function closeSettings(): void {
    view = "board";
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
      <button type="button" onclick={() => window.chessboardReader.selectRegion()}><IconBorderCorners size={16} /> Select region</button>
      {#if hasRegion}
        <button type="button" onclick={() => window.chessboardReader.clearRegion()}><IconMaximize size={16} /> Whole screen</button>
      {/if}
      <button type="button" onclick={() => (view = "settings")}><IconSettings size={16} /> Settings</button>
    </div>
    {#if reader.captureFailed}
      <p class="notice" transition:fade={fadeInParams()}>Allow screen recording for Live Chessboard Reader in System Settings</p>
    {:else if reader.board}
      {#key reader.board.id}
        <div in:fade={fadeInParams()}>
          <BoardCard board={reader.board} {follower} {hasLichessToken} onneedtoken={() => (view = "settings")} />
        </div>
      {/key}
    {:else if reader.hasRead}
      <p class="notice" transition:fade={fadeInParams()}>No board on screen</p>
    {/if}
  {/if}
</main>
