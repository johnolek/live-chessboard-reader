<script lang="ts">
  import { IconPlayerPause, IconPlayerPlay } from "@tabler/icons-svelte-runes";
  import { onMount } from "svelte";
  import { fade } from "svelte/transition";
  import BoardCard from "./BoardCard.svelte";
  import { fadeInParams } from "./fade_in";
  import { ScreenReader } from "./screen_reader.svelte";

  const reader = new ScreenReader();

  onMount(() => {
    reader.start();
  });
</script>

<main>
  <div class="actions">
    {#if reader.paused}
      <button type="button" onclick={() => reader.resume()}><IconPlayerPlay size={16} /> Resume</button>
    {:else}
      <button type="button" onclick={() => reader.pause()}><IconPlayerPause size={16} /> Pause</button>
    {/if}
  </div>
  {#if reader.captureFailed}
    <p class="notice" transition:fade={fadeInParams()}>Allow screen recording for Live Chessboard Reader in System Settings</p>
  {:else}
    {#each reader.boards as board (board.id)}
      <div transition:fade={fadeInParams()}>
        <BoardCard {board} />
      </div>
    {:else}
      {#if reader.hasRead}
        <p class="notice" transition:fade={fadeInParams()}>No board on screen</p>
      {/if}
    {/each}
  {/if}
</main>
