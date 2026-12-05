import { join } from "node:path";
import { app, BrowserWindow, clipboard, desktopCapturer, globalShortcut, ipcMain, screen, session, shell, type DesktopCapturerSource, type Display } from "electron";
import type { CaptureArea } from "../preload";
import { LichessBroadcast } from "./lichess_broadcast";
import { lichessToken, loadDevelopmentEnv, saveLichessToken, storedLichessToken } from "./settings";

const READ_NOW_SHORTCUT = "CommandOrControl+Alt+F";
const RENDERER_DIRECTORY = join(import.meta.dirname, "../renderer");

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
      preload: join(import.meta.dirname, "../preload/index.cjs"),
      // The panel reads the screen while another app has focus
      backgroundThrottling: false,
    },
  });
  panel.setAlwaysOnTop(true, "floating");
  panel.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  if (process.env.ELECTRON_RENDERER_URL) {
    panel.loadURL(process.env.ELECTRON_RENDERER_URL);
  } else {
    panel.loadFile(join(RENDERER_DIRECTORY, "index.html"));
  }
  return panel;
}

function panelDisplay(panel: BrowserWindow): Display {
  const bounds = panel.getBounds();
  return screen.getDisplayMatching(bounds);
}

function captureArea(panel: BrowserWindow): CaptureArea {
  const display = panelDisplay(panel);
  return { panel: panel.getBounds(), display: display.bounds };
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
  ipcMain.handle("settings:lichess-token", () => storedLichessToken());
  ipcMain.handle("settings:has-lichess-token", () => lichessToken() !== "");
  ipcMain.handle("settings:save-lichess-token", (_event, token: string) => saveLichessToken(token));
}

function openWebPage(url: string): void {
  const parsed = new URL(url);
  if (parsed.protocol !== "https:") return;

  shell.openExternal(parsed.toString());
}

app.whenReady().then(() => {
  loadDevelopmentEnv();
  const panel = createPanel();
  shareDisplayUnderPanel(panel);
  watchDisplayChanges(panel);
  ipcMain.handle("capture-area", () => captureArea(panel));
  ipcMain.handle("copy-text", (_event, text: string) => clipboard.writeText(text));
  ipcMain.handle("open-web-page", (_event, url: string) => openWebPage(url));
  handleLichess();
  globalShortcut.register(READ_NOW_SHORTCUT, () => panel.webContents.send("read-now"));
});

app.on("window-all-closed", () => app.quit());
app.on("will-quit", () => globalShortcut.unregisterAll());
