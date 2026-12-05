<script lang="ts">
  import { IconBorderCorners, IconPlayerPause, IconPlayerPlay, IconSettings, IconX } from "@tabler/icons-svelte-runes";
  import { onMount } from "svelte";
  import { fade } from "svelte/transition";
  import { noBoardPositionFile } from "../../core/position_file";
  import BoardCard from "./BoardCard.svelte";
  import { fadeInParams } from "./fade_in";
  import { translations } from "./i18n/translations.svelte";
  import { LichessFollower } from "./lichess_follower.svelte";
  import { ScreenReader } from "./screen_reader.svelte";
  import SettingsView from "./SettingsView.svelte";

  let t = $derived(translations.t);

  const follower = new LichessFollower();
  const reader = new ScreenReader((placement) => follower.isMirror(placement));
  let view = $state<"board" | "settings">("board");
  let hasLichessToken = $state(false);
  let hasRegion = $state(false);
  let showsNoBoard = $derived(reader.hasRead && reader.board === null);

  onMount(() => {
    reader.start();
    checkLichessToken();
    checkRegion();
    window.chessboardReader.onRegionChanged(() => checkRegion());
  });

  $effect(() => {
    if (showsNoBoard) window.chessboardReader.writePosition(noBoardPositionFile(new Date().toISOString()));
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
    <SettingsView {reader} ondone={closeSettings} />
  {:else}
    <div class="actions">
      {#if reader.paused}
        <button type="button" onclick={() => reader.resume()}><IconPlayerPlay size={16} /> {t.resume}</button>
      {:else}
        <button type="button" onclick={() => reader.pause()}><IconPlayerPause size={16} /> {t.pause}</button>
      {/if}
      <button type="button" onclick={() => window.chessboardReader.selectRegion()}><IconBorderCorners size={16} /> {t.selectRegion}</button>
      {#if hasRegion}
        <button type="button" class="icon-only" title={t.wholeScreen} aria-label={t.wholeScreen} onclick={() => window.chessboardReader.clearRegion()}><IconX size={16} /></button>
      {/if}
      <button type="button" class="icon-only settings-button" title={t.settings} aria-label={t.settings} onclick={() => (view = "settings")}><IconSettings size={16} /></button>
    </div>
    {#if reader.captureFailed}
      <p class="notice" transition:fade={fadeInParams()}>{t.allowScreenRecording}</p>
    {:else if reader.board}
      {#key reader.board.id}
        <div in:fade={fadeInParams()}>
          <BoardCard board={reader.board} {follower} {hasLichessToken} onneedtoken={() => (view = "settings")} />
        </div>
      {/key}
    {:else if reader.hasRead}
      <p class="notice" transition:fade={fadeInParams()}>{t.noBoardOnScreen}</p>
    {/if}
  {/if}
</main>

<style>
  .settings-button {
    margin-left: auto;
  }
</style>
