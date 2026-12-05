import type { BoardCorners } from "@scoriiu/fenshot";
import { BrowserWindow, ipcMain, type Display } from "electron";
import type { Outline } from "../preload";
import { loadRendererPage, PRELOAD_PATH } from "./renderer_page";

/** A see-through window over the panel's display that outlines the boards found */
export function handleOutlineOverlay(panel: BrowserWindow, panelDisplay: () => Display): void {
  if (process.platform === "linux") return;

  const overlay = openOverlay(panelDisplay());
  panel.moveTop();
  panel.on("moved", () => overlay.setBounds(panelDisplay().bounds));
  ipcMain.handle("outlines:show", (_event, outlines: Outline[]) => overlay.webContents.send("outlines", outlines));
  ipcMain.handle("outlines:take-clicks", (_event, takeClicks: boolean) => overlay.setIgnoreMouseEvents(!takeClicks, { forward: true }));
  ipcMain.handle("outlines:focus", (_event, corners: BoardCorners) => panel.webContents.send("focus-board", corners));
}

function openOverlay(display: Display): BrowserWindow {
  const overlay = new BrowserWindow({
    ...display.bounds,
    show: false,
    frame: false,
    transparent: true,
    hasShadow: false,
    focusable: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    enableLargerThanScreen: true,
    webPreferences: { preload: PRELOAD_PATH, backgroundThrottling: false },
  });
  overlay.setAlwaysOnTop(true, "floating");
  overlay.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  // With forward, mouse moves still reach the page. A button takes clicks while the pointer is on it.
  overlay.setIgnoreMouseEvents(true, { forward: true });
  overlay.setContentProtection(true);
  overlay.once("ready-to-show", () => overlay.showInactive());
  loadRendererPage(overlay, "outlines.html");
  return overlay;
}
