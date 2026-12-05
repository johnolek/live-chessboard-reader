<script lang="ts">
  import { onMount } from "svelte";

  let start = $state<{ x: number; y: number } | null>(null);
  let end = $state<{ x: number; y: number } | null>(null);
  let box = $derived(start && end ? boxBetween(start, end) : null);

  onMount(() => {
    window.focus();
  });

  function boxBetween(a: { x: number; y: number }, b: { x: number; y: number }) {
    return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(a.x - b.x), height: Math.abs(a.y - b.y) };
  }

  function beginDrag(event: PointerEvent): void {
    start = { x: event.clientX, y: event.clientY };
    end = start;
  }

  function drag(event: PointerEvent): void {
    if (!start) return;

    end = { x: event.clientX, y: event.clientY };
  }

  function finishDrag(): void {
    if (!box) return;

    window.chessboardReader.submitRegion(box);
  }

  function cancelOnEscape(event: KeyboardEvent): void {
    if (event.key === "Escape") window.chessboardReader.cancelRegion();
  }
</script>

<svelte:window onkeydown={cancelOnEscape} />

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="picker" class:dragging={box !== null} onpointerdown={beginDrag} onpointermove={drag} onpointerup={finishDrag}>
  {#if box}
    <div class="box" style="left: {box.x}px; top: {box.y}px; width: {box.width}px; height: {box.height}px"></div>
  {/if}
</div>

<style>
  :global(html, body) {
    margin: 0;
    height: 100%;
    background: transparent;
    overflow: hidden;
  }

  .picker {
    position: fixed;
    inset: 0;
    cursor: crosshair;
    background: rgb(0 0 0 / 0.35);
  }

  /* Once dragging, the box's shadow dims the rest of the screen */
  .picker.dragging {
    background: transparent;
  }

  .box {
    position: absolute;
    border: 2px solid #7aa8f0;
    box-shadow: 0 0 0 100vmax rgb(0 0 0 / 0.35);
  }
</style>
