import { app, BrowserWindow, clipboard, desktopCapturer, dialog, globalShortcut, ipcMain, screen, session, shell, type DesktopCapturerSource, type Display } from "electron";
import type { PositionFile } from "../core/position_file";
import type { CaptureArea } from "../preload";
import { LichessBroadcast, tokenCreationUrl } from "./lichess_broadcast";
import { handleOutlineOverlay } from "./outline_overlay";
import { handleRegionPicking, regionOn } from "./region_picker";
import { loadRendererPage, PRELOAD_PATH } from "./renderer_page";
import { writePositionFiles } from "./position_files";
import { lichessToken, loadDevelopmentEnv, positionFolder, saveLichessToken, savePositionFolder, storedLichessToken } from "./settings";

const READ_NOW_SHORTCUT = "CommandOrControl+Alt+F";

const PANEL_WIDTH = 380;
const PANEL_HEIGHT = 560;
const PANEL_MARGIN = 16;

function createPanel(): BrowserWindow {
  const workArea = screen.getPrimaryDisplay().workArea;
  const panel = new BrowserWindow({
    width: PANEL_WIDTH,
    height: PANEL_HEIGHT,
    x: workArea.x + workArea.width - PANEL_WIDTH - PANEL_MARGIN,
    y: workArea.y + PANEL_MARGIN,
    alwaysOnTop: true,
    title: "Live Chessboard Reader",
    webPreferences: {
      preload: PRELOAD_PATH,
      // The panel reads the screen while another app has focus
      backgroundThrottling: false,
    },
  });
  panel.setAlwaysOnTop(true, "floating");
  panel.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  loadRendererPage(panel, "index.html");
  return panel;
}

function panelDisplay(panel: BrowserWindow): Display {
  const bounds = panel.getBounds();
  return screen.getDisplayMatching(bounds);
}

function captureArea(panel: BrowserWindow): CaptureArea {
  const display = panelDisplay(panel);
  return { panel: panel.getBounds(), display: display.bounds, region: regionOn(display) };
}

function shareDisplayUnderPanel(panel: BrowserWindow): void {
  session.defaultSession.setDisplayMediaRequestHandler(async (_request, callback) => {
    const display = panelDisplay(panel);
    let sources: DesktopCapturerSource[];
    try {
      sources = await desktopCapturer.getSources({ types: ["screen"], thumbnailSize: { width: 0, height: 0 } });
    } catch {
      // macOS refuses until the user allows screen recording
      // null makes getDisplayMedia reject
      callback(null);
      return;
    }
    const source = sources.find((candidate) => candidate.display_id === String(display.id));
    callback({ video: source ?? sources[0] });
  });
}

function watchDisplayChanges(panel: BrowserWindow): void {
  let displayId = panelDisplay(panel).id;
  panel.on("moved", () => {
    const display = panelDisplay(panel);
    if (display.id === displayId) return;

    displayId = display.id;
    panel.webContents.send("display-changed");
  });
}

function handleLichess(): void {
  const broadcast = new LichessBroadcast();
  ipcMain.handle("lichess:push", (_event, pgn: string) => broadcast.push(pgn));
  ipcMain.handle("lichess:round-url", () => broadcast.roundUrl);
  ipcMain.handle("lichess:open-token-page", () => openWebPage(tokenCreationUrl()));
  ipcMain.handle("settings:lichess-token", () => storedLichessToken());
  ipcMain.handle("settings:has-lichess-token", async () => (await lichessToken()) !== "");
  ipcMain.handle("settings:save-lichess-token", (_event, token: string) => saveLichessToken(token));
}

function handlePositionFiles(panel: BrowserWindow): void {
  ipcMain.handle("position:write", (_event, position: PositionFile) => writePositionFiles(position));
  ipcMain.handle("settings:position-folder", () => positionFolder());
  ipcMain.handle("settings:choose-position-folder", async () => {
    const choice = await dialog.showOpenDialog(panel, { defaultPath: positionFolder(), properties: ["openDirectory", "createDirectory"] });
    if (!choice.canceled && choice.filePaths[0]) savePositionFolder(choice.filePaths[0]);
  });
}

function openWebPage(url: string): void {
  const parsed = new URL(url);
  if (parsed.protocol !== "https:") return;

  shell.openExternal(parsed.toString());
}

function start(): void {
  loadDevelopmentEnv();
  const panel = createPanel();
  // The outline overlay is a window too. Closing only the panel would leave the app running unseen.
  panel.on("closed", () => app.quit());
  app.on("second-instance", () => panel.focus());
  shareDisplayUnderPanel(panel);
  watchDisplayChanges(panel);
  ipcMain.handle("capture-area", () => captureArea(panel));
  ipcMain.handle("copy-text", (_event, text: string) => clipboard.writeText(text));
  ipcMain.handle("open-web-page", (_event, url: string) => openWebPage(url));
  handleLichess();
  handlePositionFiles(panel);
  handleRegionPicking(panel, () => panelDisplay(panel));
  handleOutlineOverlay(panel, () => panelDisplay(panel));
  globalShortcut.register(READ_NOW_SHORTCUT, () => panel.webContents.send("read-now"));
}

// A second launch focuses the running panel instead of adding another overlay
if (app.requestSingleInstanceLock()) {
  app.whenReady().then(start);
} else {
  app.quit();
}

app.on("window-all-closed", () => app.quit());
app.on("will-quit", () => globalShortcut.unregisterAll());
