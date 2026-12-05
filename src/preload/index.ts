import { contextBridge, ipcRenderer, type Rectangle } from "electron";

export interface CaptureArea {
  panel: Rectangle;
  /** Bounds of the display being captured, in the same points as `panel` */
  display: Rectangle;
}

const chessboardReader = {
  captureArea: (): Promise<CaptureArea> => ipcRenderer.invoke("capture-area"),
  copyText: (text: string): Promise<void> => ipcRenderer.invoke("copy-text", text),
  openWebPage: (url: string): Promise<void> => ipcRenderer.invoke("open-web-page", url),
  pushToLichess: (pgn: string): Promise<void> => ipcRenderer.invoke("lichess:push", pgn),
  lichessRoundUrl: (): Promise<string | null> => ipcRenderer.invoke("lichess:round-url"),
  lichessToken: (): Promise<string> => ipcRenderer.invoke("settings:lichess-token"),
  hasLichessToken: (): Promise<boolean> => ipcRenderer.invoke("settings:has-lichess-token"),
  saveLichessToken: (token: string): Promise<void> => ipcRenderer.invoke("settings:save-lichess-token", token),
  onReadNow: (callback: () => void): void => {
    ipcRenderer.on("read-now", () => callback());
  },
  onDisplayChanged: (callback: () => void): void => {
    ipcRenderer.on("display-changed", () => callback());
  },
};

export type ChessboardReaderBridge = typeof chessboardReader;

contextBridge.exposeInMainWorld("chessboardReader", chessboardReader);
