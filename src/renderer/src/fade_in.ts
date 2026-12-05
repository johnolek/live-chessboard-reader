import { prefersReducedMotion } from "svelte/motion";

const FADE_IN_MS = 150;

export function fadeInParams(): { duration: number } {
  return { duration: prefersReducedMotion.current ? 0 : FADE_IN_MS };
}
