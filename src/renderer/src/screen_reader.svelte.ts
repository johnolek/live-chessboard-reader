import { readBoards, type BoardRead, type TileClassifier } from "../../core/board_reader";
import { BoardTracker, type TrackedBoard } from "../../core/board_tracker";
import { ScreenCapture } from "./screen_capture";
import { loadTileClassifier } from "./tile_classifier";

const READ_INTERVAL_MS = 500;

export class ScreenReader {
  boards = $state<TrackedBoard[]>([]);
  hasRead = $state(false);
  captureFailed = $state(false);
  paused = $state(false);
  #capture = new ScreenCapture();
  #tracker = new BoardTracker();
  #classify: TileClassifier | null = null;
  #reading = false;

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
      await this.#read((reads) => this.#tracker.publish(reads));
      return;
    }

    await this.#startCapture();
    await this.#read((reads) => this.#tracker.publish(reads));
    this.#capture.stop();
  }

  async #readOnTimer(): Promise<void> {
    // The screen stream gives no signal when a board changes. The panel reads on a timer instead.
    while (true) {
      await new Promise((resolve) => setTimeout(resolve, READ_INTERVAL_MS));
      if (this.paused) continue;

      await this.#read((reads) => this.#tracker.confirm(reads));
    }
  }

  async #read(record: (reads: BoardRead[]) => void): Promise<void> {
    const classify = this.#classify;
    if (this.#reading || !classify || this.captureFailed) return;

    this.#reading = true;
    try {
      const frame = await this.#capture.grab();
      const reads = await readBoards(frame, classify);
      record(reads);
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
