/// <reference types="vite/client" />
/// <reference types="svelte" />
import type { ChessboardReaderBridge } from "../../preload";

declare global {
  interface Window {
    chessboardReader: ChessboardReaderBridge;
  }
}
