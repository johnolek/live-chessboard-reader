<script lang="ts">
  import { cubicOut } from "svelte/easing";
  import { prefersReducedMotion, Tween } from "svelte/motion";

  const MOVE_MS = 400;
  // Hue runs from red at LOWEST_HUE_CONFIDENCE and below to green at full confidence
  const LOWEST_HUE_CONFIDENCE = 0.5;
  const GREEN_HUE = 120;

  /** @param confidence 0 to 1 */
  let { confidence, label }: { confidence: number; label: string } = $props();

  const shown = Tween.of(() => confidence, { duration: () => (prefersReducedMotion.current ? 0 : MOVE_MS), easing: cubicOut });
  let hue = $derived(Math.max(0, (shown.current - LOWEST_HUE_CONFIDENCE) / (1 - LOWEST_HUE_CONFIDENCE)) * GREEN_HUE);
</script>

<div class="confidence-meter" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(confidence * 100)} title={label}>
  <div class="fill" style:width="{shown.current * 100}%" style:background-color="hsl({hue} 65% 45%)"></div>
</div>

<style>
  .confidence-meter {
    width: 120px;
    height: 6px;
    overflow: hidden;
    border-radius: 3px;
    background: var(--border);
  }

  .fill {
    height: 100%;
    border-radius: 3px;
  }
</style>
