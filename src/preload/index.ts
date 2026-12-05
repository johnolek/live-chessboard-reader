import type { BoardCorners } from "@scoriiu/fenshot";
import { contextBridge, ipcRenderer, type Rectangle } from "electron";
import type { PositionFile } from "../core/position_file";

export interface CaptureArea {
  panel: Rectangle;
  /** Bounds of the display being captured, in the same points as `panel` */
  display: Rectangle;
  /** The part of the display to read, relative to its top left, or null for all of it */
  region: Rectangle | null;
}

/** A board outlined on screen */
export interface Outline {
  /** The board's box as the panel tracks it, sent back to switch to this board */
  corners: BoardCorners;
  /** Where to draw, in points relative to the display's top left */
  rect: Rectangle;
  /** The board the panel reads */
  focused: boolean;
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
  /** Outlines and switching are off on Linux, where Electron cannot keep the overlay out of the capture */
  canOutline: process.platform !== "linux",
  showOutlines: (outlines: Outline[]): Promise<void> => ipcRenderer.invoke("outlines:show", outlines),
  onOutlines: (callback: (outlines: Outline[]) => void): void => {
    ipcRenderer.on("outlines", (_event, outlines: Outline[]) => callback(outlines));
  },
  setOutlinesTakeClicks: (takeClicks: boolean): Promise<void> => ipcRenderer.invoke("outlines:take-clicks", takeClicks),
  focusBoard: (corners: BoardCorners): Promise<void> => ipcRenderer.invoke("outlines:focus", corners),
  onFocusBoard: (callback: (corners: BoardCorners) => void): void => {
    ipcRenderer.on("focus-board", (_event, corners: BoardCorners) => callback(corners));
  },
  selectRegion: (): Promise<void> => ipcRenderer.invoke("region:select"),
  clearRegion: (): Promise<void> => ipcRenderer.invoke("region:clear"),
  submitRegion: (region: Rectangle): Promise<void> => ipcRenderer.invoke("region:submit", region),
  cancelRegion: (): Promise<void> => ipcRenderer.invoke("region:cancel"),
};

export type ChessboardReaderBridge = typeof chessboardReader;

contextBridge.exposeInMainWorld("chessboardReader", chessboardReader);
