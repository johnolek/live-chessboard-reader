import { join } from "node:path";
import type { BrowserWindow } from "electron";

const RENDERER_DIRECTORY = join(import.meta.dirname, "../renderer");

/** @param page an HTML file of the renderer build, such as "index.html" */
export function loadRendererPage(window: BrowserWindow, page: string): void {
  if (process.env.ELECTRON_RENDERER_URL) {
    window.loadURL(`${process.env.ELECTRON_RENDERER_URL}/${page}`);
  } else {
    window.loadFile(join(RENDERER_DIRECTORY, page));
  }
}

export const PRELOAD_PATH = join(import.meta.dirname, "../preload/index.cjs");
