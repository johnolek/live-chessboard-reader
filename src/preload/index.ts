import { contextBridge, ipcRenderer, type Rectangle } from "electron";

export interface CaptureArea {
  panel: Rectangle;
  /** Bounds of the display being captured, in the same points as `panel` */
  display: Rectangle;
}

const chessboardReader = {
  captureArea: (): Promise<CaptureArea> => ipcRenderer.invoke("capture-area"),
  copyText: (text: string): Promise<void> => ipcRenderer.invoke("copy-text", text),
  onReadNow: (callback: () => void): void => {
    ipcRenderer.on("read-now", () => callback());
  },
  onDisplayChanged: (callback: () => void): void => {
    ipcRenderer.on("display-changed", () => callback());
  },
};

export type ChessboardReaderBridge = typeof chessboardReader;

contextBridge.exposeInMainWorld("chessboardReader", chessboardReader);
