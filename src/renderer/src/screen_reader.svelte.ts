import { resolveOrientation, type BoardCorners } from "@scoriiu/fenshot";
import { boardCrop } from "../../core/board_crop";
import { scaleCorners, shrinkScale, type BoardRead } from "../../core/board_reader";
import { BoardTracker, type TrackedBoard } from "../../core/board_tracker";
import { Recognizer } from "./recognizer";
import type { Outline } from "../../preload";
import { ScreenCapture, type CaptureLayout } from "./screen_capture";

const MIN_READ_INTERVAL_MS = 200;
const SEARCH_INTERVAL_MS = 2000;
// A full search costs about 0.6 s of the worker's time
const OTHERS_SEARCH_INTERVAL_MS = 5000;
// A fraction of the board's width. A re-read's crop reaches 10% past the board.
// The outline sits outside that crop.
const OUTLINE_MARGIN = 0.12;
const SHOW_OUTLINES_KEY = "outlinesShown";

export class ScreenReader {
  board = $state<TrackedBoard | null>(null);
  hasRead = $state(false);
  captureFailed = $state(false);
  paused = $state(false);
  showOutlines = $state(window.chessboardReader.canOutline && localStorage.getItem(SHOW_OUTLINES_KEY) !== "false");
  #capture = new ScreenCapture();
  #recognizer = new Recognizer();
  #tracker = new BoardTracker();
  #reading = false;
  #lastSearchAt = -Infinity;
  #lastOthersSearchAt = -Infinity;
  #layout: CaptureLayout | null = null;
  #shownOutlines = "[]";
  /** Goes up when the user switches boards or regions. A read that started before then is thrown away. */
  #generation = 0;
  #isMirror: (placement: string) => boolean;

  /** @param isMirror whether a placement belongs to the game the panel sent */
  constructor(isMirror: (placement: string) => boolean) {
    this.#isMirror = isMirror;
  }

  async start(): Promise<void> {
    window.chessboardReader.onReadNow(() => this.readNow());
    window.chessboardReader.onDisplayChanged(() => this.#restartCaptureUnlessPaused());
    window.chessboardReader.onRegionChanged(() => this.#startOver());
    window.chessboardReader.onFocusBoard((corners) => this.#focus(corners));
    await this.#startCapture();
    this.#readOnTimer();
  }

  pause(): void {
    this.paused = true;
    this.#capture.stop();
    this.#sendOutlines();
  }

  setShowOutlines(show: boolean): void {
    this.showOutlines = show;
    localStorage.setItem(SHOW_OUTLINES_KEY, String(show));
    this.#sendOutlines();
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
    const generation = this.#generation;
    const watched = this.#tracker.watchedCorners;
    if (watched) {
      const read = await this.#reread(layout, watched);
      if (generation !== this.#generation) return;

      if (read) {
        this.#tracker.confirm(read);
        await this.#searchOthersIfDue(layout);
        return;
      }
    }

    const reads = await this.#search(layout, []);
    if (generation !== this.#generation) return;

    this.#tracker.confirm(this.#tracker.readToFollow(reads));
    this.#tracker.setOthers(reads);
  }

  async #searchAndPublish(layout: CaptureLayout): Promise<void> {
    const generation = this.#generation;
    const reads = await this.#search(layout, []);
    if (generation !== this.#generation) return;

    this.#tracker.publish(this.#tracker.readToFollow(reads));
    this.#tracker.setOthers(reads);
  }

  /** Other boards only matter for outlines */
  async #searchOthersIfDue(layout: CaptureLayout): Promise<void> {
    const due = performance.now() - this.#lastOthersSearchAt >= OTHERS_SEARCH_INTERVAL_MS;
    if (!due || !this.showOutlines) return;

    this.#lastOthersSearchAt = performance.now();
    const generation = this.#generation;
    const board = this.#tracker.board;
    const reads = await this.#search(layout, board ? [board.read.corners] : []);
    if (generation !== this.#generation) return;

    this.#tracker.setOthers(reads);
  }

  /** Mirrors of the followed game are left out */
  async #search(layout: CaptureLayout, exclude: BoardCorners[]): Promise<BoardRead[]> {
    this.#lastSearchAt = performance.now();
    const bitmap = await this.#capture.grab(layout.area);
    const reads = await this.#recognizer.search(bitmap, layout.panel, exclude);
    return reads.filter((read) => !this.#isMirrorRead(read));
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
  #isMirrorRead(read: BoardRead): boolean {
    const board = this.#tracker.board;
    if (!board?.onScreen || this.#tracker.isAtBoard(read.corners)) return false;

    const placement = resolveOrientation(read.placement).placement;
    return this.#isMirror(placement);
  }

  #focus(corners: BoardCorners): void {
    this.#generation++;
    this.#tracker.focus(corners);
    this.#showBoard();
  }

  #showBoard(): void {
    const board = this.#tracker.board;
    this.board = board && { ...board };
    this.#sendOutlines();
  }

  /** Sends outlines only when they change */
  #sendOutlines(): void {
    if (!window.chessboardReader.canOutline) return;

    const outlines = this.showOutlines && !this.paused ? this.#outlines() : [];
    const serialized = JSON.stringify(outlines);
    if (serialized === this.#shownOutlines) return;

    this.#shownOutlines = serialized;
    window.chessboardReader.showOutlines(outlines);
  }

  #outlines(): Outline[] {
    const layout = this.#layout;
    if (!layout) return [];

    const board = this.#tracker.board;
    const focused = board?.onScreen ? [outlineOf(board.read.corners, layout, true)] : [];
    const others = this.#tracker.others.map((read) => outlineOf(read.corners, layout, false));
    return [...focused, ...others];
  }

  async #read(record: (layout: CaptureLayout) => Promise<void>): Promise<void> {
    if (this.#reading || this.captureFailed) return;

    this.#reading = true;
    try {
      const layout = await this.#capture.layout();
      this.#layout = layout;
      await record(layout);
      this.#showBoard();
      this.hasRead = true;
    } finally {
      this.#reading = false;
    }
  }

  /** Board boxes are measured in the captured area. A new region changes that area. */
  async #startOver(): Promise<void> {
    this.#generation++;
    this.#tracker = new BoardTracker();
    this.#lastSearchAt = -Infinity;
    this.#lastOthersSearchAt = -Infinity;
    this.#showBoard();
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

/** The outline sits OUTLINE_MARGIN outside the board, in points relative to the display */
function outlineOf(corners: BoardCorners, layout: CaptureLayout, focused: boolean): Outline {
  const box = scaleCorners(corners, 1 / shrinkScale(layout.area.width, layout.area.height));
  const margin = (box.x1 - box.x0) * OUTLINE_MARGIN;
  const toPoints = (pixels: number) => Math.round(pixels / layout.pixelsPerPoint);
  const rect = {
    x: toPoints(layout.area.x + box.x0 - margin),
    y: toPoints(layout.area.y + box.y0 - margin),
    width: toPoints(box.x1 - box.x0 + 2 * margin),
    height: toPoints(box.y1 - box.y0 + 2 * margin),
  };
  return { corners, rect, focused };
}
