import { resolveOrientation } from "@scoriiu/fenshot";
import { readBoard, rereadBoard, type BoardRead, type ScreenFrame, type TileClassifier } from "../../core/board_reader";
import { BoardTracker, type TrackedBoard } from "../../core/board_tracker";
import { ScreenCapture } from "./screen_capture";
import { loadTileClassifier } from "./tile_classifier";

// A quick re-read took about 0.1 s in the app. This caps reading at five times a second.
const MIN_READ_INTERVAL_MS = 200;
const SEARCH_INTERVAL_MS = 2000;

export class ScreenReader {
  board = $state<TrackedBoard | null>(null);
  hasRead = $state(false);
  captureFailed = $state(false);
  paused = $state(false);
  #capture = new ScreenCapture();
  #tracker = new BoardTracker();
  #classify: TileClassifier | null = null;
  #reading = false;
  #lastSearchAt = -Infinity;
  #isMirror: (placement: string) => boolean;

  /** @param isMirror whether a placement belongs to the game the panel sent */
  constructor(isMirror: (placement: string) => boolean) {
    this.#isMirror = isMirror;
  }

  async start(): Promise<void> {
    window.chessboardReader.onReadNow(() => this.readNow());
    window.chessboardReader.onDisplayChanged(() => this.#restartCaptureUnlessPaused());
    window.chessboardReader.onRegionChanged(() => this.#forgetBoard());
    this.#classify = await loadTileClassifier();
    await this.#startCapture();
    this.#readOnTimer();
  }

  pause(): void {
    this.paused = true;
    this.#capture.stop();
  }

  async resume(): Promise<void> {
    this.paused = false;
    await this.#startCapture();
  }

  /** The hotkey shows what one read finds without waiting for a second read to agree */
  async readNow(): Promise<void> {
    if (!this.paused) {
      await this.#read((frame, classify) => this.#searchAndPublish(frame, classify));
      return;
    }

    await this.#startCapture();
    await this.#read((frame, classify) => this.#searchAndPublish(frame, classify));
    this.#capture.stop();
  }

  async #readOnTimer(): Promise<void> {
    // The screen stream gives no signal when a board changes. The panel reads on a timer instead.
    while (true) {
      const startedAt = performance.now();
      if (this.#isReadDue()) await this.#read((frame, classify) => this.#follow(frame, classify));

      const elapsed = performance.now() - startedAt;
      await new Promise((resolve) => setTimeout(resolve, Math.max(0, MIN_READ_INTERVAL_MS - elapsed)));
    }
  }

  #isReadDue(): boolean {
    if (this.paused) return false;

    const searchDue = performance.now() - this.#lastSearchAt >= SEARCH_INTERVAL_MS;
    return searchDue || this.#tracker.watchedCorners !== null;
  }

  /** Re-reads the watched board, and searches the frame when there is none or it stopped reading */
  async #follow(frame: ScreenFrame, classify: TileClassifier): Promise<void> {
    const watched = this.#tracker.watchedCorners;
    if (watched) {
      const read = await rereadBoard(frame, watched, classify);
      if (read) {
        this.#tracker.confirm(read);
        return;
      }
    }

    this.#lastSearchAt = performance.now();
    const read = await readBoard(frame, classify);
    this.#tracker.confirm(this.#unlessMirror(read));
  }

  async #searchAndPublish(frame: ScreenFrame, classify: TileClassifier): Promise<void> {
    this.#lastSearchAt = performance.now();
    const read = await readBoard(frame, classify);
    this.#tracker.publish(this.#unlessMirror(read));
  }

  /** A Lichess tab showing the followed game must not replace the board it mirrors */
  #unlessMirror(read: BoardRead | null): BoardRead | null {
    if (!read || this.#tracker.isAtBoard(read.corners)) return read;

    const placement = resolveOrientation(read.placement).placement;
    return this.#isMirror(placement) ? null : read;
  }

  async #read(record: (frame: ScreenFrame, classify: TileClassifier) => Promise<void>): Promise<void> {
    const classify = this.#classify;
    if (this.#reading || !classify || this.captureFailed) return;

    this.#reading = true;
    try {
      const frame = await this.#capture.grab();
      await record(frame, classify);
      const board = this.#tracker.board;
      this.board = board && { ...board };
      this.hasRead = true;
    } finally {
      this.#reading = false;
    }
  }

  /** Board boxes are measured in the captured area. A new region changes that area. */
  #forgetBoard(): void {
    this.#tracker = new BoardTracker();
    this.#lastSearchAt = -Infinity;
    this.board = null;
  }

  async #restartCaptureUnlessPaused(): Promise<void> {
    if (this.paused) return;

    await this.#startCapture();
  }

  async #startCapture(): Promise<void> {
    this.#capture.stop();
    try {
      await this.#capture.start();
      this.captureFailed = false;
    } catch {
      this.captureFailed = true;
    }
  }
}
