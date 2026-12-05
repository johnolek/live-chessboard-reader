import { readBoards, rereadBoards, type ScreenFrame, type TileClassifier } from "../../core/board_reader";
import { BoardTracker, type TrackedBoard } from "../../core/board_tracker";
import { ScreenCapture } from "./screen_capture";
import { loadTileClassifier } from "./tile_classifier";

// A quick re-read took about 0.1 s in the app. This caps reading at five times a second.
const MIN_READ_INTERVAL_MS = 200;
const FULL_SEARCH_INTERVAL_MS = 2000;

export class ScreenReader {
  boards = $state<TrackedBoard[]>([]);
  hasRead = $state(false);
  captureFailed = $state(false);
  paused = $state(false);
  #capture = new ScreenCapture();
  #tracker = new BoardTracker();
  #classify: TileClassifier | null = null;
  #reading = false;
  #lastFullSearchAt = -Infinity;

  async start(): Promise<void> {
    window.chessboardReader.onReadNow(() => this.readNow());
    window.chessboardReader.onDisplayChanged(() => this.#restartCaptureUnlessPaused());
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

    const searchDue = performance.now() - this.#lastFullSearchAt >= FULL_SEARCH_INTERVAL_MS;
    return searchDue || this.#tracker.watchedCorners.length > 0;
  }

  /** Re-reads known boards, and searches the whole screen when that is due or a known board stopped reading */
  async #follow(frame: ScreenFrame, classify: TileClassifier): Promise<void> {
    const watched = this.#tracker.watchedCorners;
    const searchDue = performance.now() - this.#lastFullSearchAt >= FULL_SEARCH_INTERVAL_MS;
    if (!searchDue) {
      const reads = await rereadBoards(frame, watched, classify);
      if (reads.length === watched.length) {
        this.#tracker.confirm(reads);
        return;
      }
    }

    this.#lastFullSearchAt = performance.now();
    const reads = await readBoards(frame, classify);
    this.#tracker.confirm(reads);
  }

  async #searchAndPublish(frame: ScreenFrame, classify: TileClassifier): Promise<void> {
    this.#lastFullSearchAt = performance.now();
    const reads = await readBoards(frame, classify);
    this.#tracker.publish(reads);
  }

  async #read(record: (frame: ScreenFrame, classify: TileClassifier) => Promise<void>): Promise<void> {
    const classify = this.#classify;
    if (this.#reading || !classify || this.captureFailed) return;

    this.#reading = true;
    try {
      const frame = await this.#capture.grab();
      await record(frame, classify);
      this.boards = this.#tracker.boards.map((board) => ({ ...board }));
      this.hasRead = true;
    } finally {
      this.#reading = false;
    }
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
