import { resolveOrientation, type BoardCorners } from "@scoriiu/fenshot";
import { boardCrop } from "../../core/board_crop";
import type { BoardRead } from "../../core/board_reader";
import { BoardTracker, type TrackedBoard } from "../../core/board_tracker";
import { Recognizer } from "./recognizer";
import { ScreenCapture, type CaptureLayout } from "./screen_capture";

const MIN_READ_INTERVAL_MS = 200;
const SEARCH_INTERVAL_MS = 2000;

export class ScreenReader {
  board = $state<TrackedBoard | null>(null);
  hasRead = $state(false);
  captureFailed = $state(false);
  paused = $state(false);
  #capture = new ScreenCapture();
  #recognizer = new Recognizer();
  #tracker = new BoardTracker();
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
    window.chessboardReader.onRegionChanged(() => this.#startOver());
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
      await this.#read((layout) => this.#searchAndPublish(layout));
      return;
    }

    await this.#startCapture();
    await this.#read((layout) => this.#searchAndPublish(layout));
    this.#capture.stop();
  }

  async #readOnTimer(): Promise<void> {
    // The screen stream gives no signal when a board changes. The panel reads on a timer instead.
    while (true) {
      const startedAt = performance.now();
      if (this.#isReadDue()) await this.#readLoggingFailure();

      const elapsed = performance.now() - startedAt;
      await new Promise((resolve) => setTimeout(resolve, Math.max(0, MIN_READ_INTERVAL_MS - elapsed)));
    }
  }

  /** One failed read, such as one taken while the stream restarts, must not end the reading loop */
  async #readLoggingFailure(): Promise<void> {
    try {
      await this.#read((layout) => this.#follow(layout));
    } catch (error) {
      console.error("Reading the screen failed", error);
    }
  }

  #isReadDue(): boolean {
    if (this.paused) return false;

    const searchDue = performance.now() - this.#lastSearchAt >= SEARCH_INTERVAL_MS;
    return searchDue || this.#tracker.watchedCorners !== null;
  }

  /** Re-reads the watched board, and searches the frame when there is none or it stopped reading */
  async #follow(layout: CaptureLayout): Promise<void> {
    const watched = this.#tracker.watchedCorners;
    if (watched) {
      const read = await this.#reread(layout, watched);
      if (read) {
        this.#tracker.confirm(read);
        return;
      }
    }

    const read = await this.#search(layout);
    this.#tracker.confirm(this.#unlessMirror(read));
  }

  async #searchAndPublish(layout: CaptureLayout): Promise<void> {
    const read = await this.#search(layout);
    this.#tracker.publish(this.#unlessMirror(read));
  }

  async #search(layout: CaptureLayout): Promise<BoardRead | null> {
    this.#lastSearchAt = performance.now();
    const bitmap = await this.#capture.grab(layout.area);
    return this.#recognizer.search(bitmap, layout.panel);
  }

  /** Only the board's own area is captured and read */
  async #reread(layout: CaptureLayout, corners: BoardCorners): Promise<BoardRead | null> {
    const crop = boardCrop(corners, layout.area.width, layout.area.height);
    const bitmap = await this.#capture.grab({ ...crop, x: layout.area.x + crop.x, y: layout.area.y + crop.y });
    const panel = { ...layout.panel, x: layout.panel.x - crop.x, y: layout.panel.y - crop.y };
    return this.#recognizer.reread(bitmap, panel, crop, layout.area.width, layout.area.height, corners);
  }

  /**
   * A Lichess tab showing the followed game must not replace the board it mirrors.
   * Once the followed board stops reading, a board showing its position is that board in a new place.
   */
  #unlessMirror(read: BoardRead | null): BoardRead | null {
    const board = this.#tracker.board;
    if (!read || !board?.onScreen || this.#tracker.isAtBoard(read.corners)) return read;

    const placement = resolveOrientation(read.placement).placement;
    return this.#isMirror(placement) ? null : read;
  }

  async #read(record: (layout: CaptureLayout) => Promise<void>): Promise<void> {
    if (this.#reading || this.captureFailed) return;

    this.#reading = true;
    try {
      const layout = await this.#capture.layout();
      await record(layout);
      const board = this.#tracker.board;
      this.board = board && { ...board };
      this.hasRead = true;
    } finally {
      this.#reading = false;
    }
  }

  /** Board boxes are measured in the captured area. A new region changes that area. */
  async #startOver(): Promise<void> {
    this.#tracker = new BoardTracker();
    this.#lastSearchAt = -Infinity;
    this.board = null;
    await this.#restartCaptureUnlessPaused();
  }

  async #restartCaptureUnlessPaused(): Promise<void> {
    if (this.paused) return;

    await this.#startCapture();
  }

  async #startCapture(): Promise<void> {
    this.#capture.stop();
    try {
      await this.#capture.start(() => this.#restartCaptureUnlessPaused());
      this.captureFailed = false;
    } catch {
      this.captureFailed = true;
    }
  }
}
