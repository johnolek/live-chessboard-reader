import { BrowserWindow, ipcMain, type Display, type Rectangle } from "electron";
import { loadRendererPage, PRELOAD_PATH } from "./renderer_page";
import { saveScreenRegion, screenRegion } from "./settings";

// Drags smaller than this are stray clicks
const MIN_REGION_POINTS = 40;

/** The saved region on this display, relative to its top left, or null to read the whole display */
export function regionOn(display: Display): Rectangle | null {
  const region = screenRegion();
  if (!region || region.displayId !== display.id) return null;

  return { x: region.x, y: region.y, width: region.width, height: region.height };
}

/** @param panelDisplay the display the panel sits on and reads */
export function handleRegionPicking(panel: BrowserWindow, panelDisplay: () => Display): void {
  let overlay: BrowserWindow | null = null;

  function closeOverlay(): void {
    overlay?.close();
    overlay = null;
  }

  ipcMain.handle("region:has", () => regionOn(panelDisplay()) !== null);
  ipcMain.handle("region:select", () => {
    closeOverlay();
    overlay = openOverlay(panelDisplay());
  });
  ipcMain.handle("region:cancel", () => closeOverlay());
  ipcMain.handle("region:submit", (_event, region: Rectangle) => {
    closeOverlay();
    if (region.width < MIN_REGION_POINTS || region.height < MIN_REGION_POINTS) return;

    saveScreenRegion({ displayId: panelDisplay().id, ...region });
    panel.webContents.send("region-changed");
  });
  ipcMain.handle("region:clear", () => {
    saveScreenRegion(undefined);
    panel.webContents.send("region-changed");
  });
}

function openOverlay(display: Display): BrowserWindow {
  const overlay = new BrowserWindow({
    ...display.bounds,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    enableLargerThanScreen: true,
    webPreferences: { preload: PRELOAD_PATH },
  });
  overlay.setAlwaysOnTop(true, "screen-saver");
  overlay.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  loadRendererPage(overlay, "region.html");
  return overlay;
}
