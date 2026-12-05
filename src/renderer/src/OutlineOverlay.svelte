<script lang="ts">
  import { IconEye } from "@tabler/icons-svelte-runes";
  import { onMount } from "svelte";
  import { fade } from "svelte/transition";
  import type { Outline } from "../../preload";
  import { fadeInParams } from "./fade_in";
  import { translations } from "./i18n/translations.svelte";

  let t = $derived(translations.t);
  // IPC cannot clone a $state proxy. The corners are sent back to the panel.
  let outlines = $state.raw<Outline[]>([]);
  let hoveredKey = $state<string | null>(null);

  onMount(() => {
    window.chessboardReader.onOutlines((next) => {
      outlines = next;
      // A button removed from under the pointer never gets pointerleave
      if (!next.some((outline) => !outline.focused && keyOf(outline) === hoveredKey)) hover(null);
    });
  });

  function keyOf(outline: Outline): string {
    return `${outline.corners.x0},${outline.corners.y0}`;
  }

  // The overlay lets clicks through except while the pointer is on one of its buttons
  function hover(key: string | null): void {
    if (key === hoveredKey) return;

    hoveredKey = key;
    window.chessboardReader.setOutlinesTakeClicks(key !== null);
  }

  function watch(outline: Outline): void {
    hover(null);
    window.chessboardReader.focusBoard(outline.corners);
  }
</script>

{#each outlines as outline (keyOf(outline))}
  <!-- No fade out: a fading button can still catch the pointer after the reset -->
  <div
    class="outline"
    class:focused={outline.focused}
    style:left="{outline.rect.x}px"
    style:top="{outline.rect.y}px"
    style:width="{outline.rect.width}px"
    style:height="{outline.rect.height}px"
    in:fade={fadeInParams()}
  >
    {#if !outline.focused}
      <button type="button" onpointermove={() => hover(keyOf(outline))} onpointerleave={() => hover(null)} onclick={() => watch(outline)}>
        <IconEye size={14} /> {t.watchThisBoard}
      </button>
    {/if}
  </div>
{/each}

<style>
  :global(html, body) {
    margin: 0;
    height: 100%;
    background: transparent;
    overflow: hidden;
  }

  .outline {
    position: fixed;
    box-sizing: border-box;
    border: 1.5px dashed rgb(160 160 168 / 0.9);
    border-radius: 6px;
    pointer-events: none;
  }

  .outline.focused {
    border: 3px solid #3b82f6;
    box-shadow: 0 0 0 1px rgb(0 0 0 / 0.35);
  }

  button {
    position: absolute;
    top: 4px;
    left: 4px;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 3px 8px;
    border: none;
    border-radius: 999px;
    background: rgb(30 31 34 / 0.85);
    color: #e8e8ea;
    font: 12px/1.4 system-ui, sans-serif;
    cursor: pointer;
    pointer-events: auto;
  }

  button:hover {
    background: #3b82f6;
  }
</style>
