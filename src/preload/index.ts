import { contextBridge, ipcRenderer, type Rectangle } from "electron";
import type { PositionFile } from "../core/position_file";

export interface CaptureArea {
  panel: Rectangle;
  /** Bounds of the display being captured, in the same points as `panel` */
  display: Rectangle;
  /** The part of the display to read, relative to its top left, or null for all of it */
  region: Rectangle | null;
}

const chessboardReader = {
  captureArea: (): Promise<CaptureArea> => ipcRenderer.invoke("capture-area"),
  copyText: (text: string): Promise<void> => ipcRenderer.invoke("copy-text", text),
  writePosition: (position: PositionFile): Promise<void> => ipcRenderer.invoke("position:write", position),
  positionFolder: (): Promise<string> => ipcRenderer.invoke("settings:position-folder"),
  choosePositionFolder: (): Promise<void> => ipcRenderer.invoke("settings:choose-position-folder"),
  openWebPage: (url: string): Promise<void> => ipcRenderer.invoke("open-web-page", url),
  pushToLichess: (pgn: string): Promise<void> => ipcRenderer.invoke("lichess:push", pgn),
  lichessRoundUrl: (): Promise<string | null> => ipcRenderer.invoke("lichess:round-url"),
  openLichessTokenPage: (): Promise<void> => ipcRenderer.invoke("lichess:open-token-page"),
  lichessToken: (): Promise<string> => ipcRenderer.invoke("settings:lichess-token"),
  hasLichessToken: (): Promise<boolean> => ipcRenderer.invoke("settings:has-lichess-token"),
  saveLichessToken: (token: string): Promise<void> => ipcRenderer.invoke("settings:save-lichess-token", token),
  onReadNow: (callback: () => void): void => {
    ipcRenderer.on("read-now", () => callback());
  },
  onDisplayChanged: (callback: () => void): void => {
    ipcRenderer.on("display-changed", () => callback());
  },
  onRegionChanged: (callback: () => void): void => {
    ipcRenderer.on("region-changed", () => callback());
  },
  hasRegion: (): Promise<boolean> => ipcRenderer.invoke("region:has"),
  selectRegion: (): Promise<void> => ipcRenderer.invoke("region:select"),
  clearRegion: (): Promise<void> => ipcRenderer.invoke("region:clear"),
  submitRegion: (region: Rectangle): Promise<void> => ipcRenderer.invoke("region:submit", region),
  cancelRegion: (): Promise<void> => ipcRenderer.invoke("region:cancel"),
};

export type ChessboardReaderBridge = typeof chessboardReader;

contextBridge.exposeInMainWorld("chessboardReader", chessboardReader);
