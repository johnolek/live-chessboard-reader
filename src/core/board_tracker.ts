import type { BoardCorners } from "@scoriiu/fenshot";
import type { BoardRead } from "./board_reader";
import { isOneMoveApart } from "./position";

export interface TrackedBoard {
  id: number;
  read: BoardRead;
  /** The read this board showed before its placement last changed */
  previousRead: BoardRead | null;
  /** False once the board has been missing for two reads; the card keeps its last position */
  onScreen: boolean;
}

interface PanelBoard extends TrackedBoard {
  missedReads: number;
}

// Video controls and animations can hide a board for a single read
const MISSED_READS_BEFORE_OFF_SCREEN = 2;

/** The one board the panel shows, and the other boards on screen. A board confirmed at another spot replaces it. */
export class BoardTracker {
  #board: PanelBoard | null = null;
  #lastRead: BoardRead | null = null;
  #others: BoardRead[] = [];
  #nextId = 1;

  get board(): TrackedBoard | null {
    return this.#board;
  }

  /** Boards the last search found besides the one shown */
  get others(): BoardRead[] {
    return this.#others;
  }

  /** @param reads every board a search found */
  setOthers(reads: BoardRead[]): void {
    this.#others = reads.filter((read) => !this.isAtBoard(read.corners));
  }

  /** Shows another board from the last search instead */
  focus(corners: BoardCorners): void {
    const read = this.#others.find((other) => sameSpot(other.corners, corners));
    if (!read) return;

    const replaced = this.#board;
    this.#lastRead = read;
    this.#board = { id: this.#nextId++, read, previousRead: null, onScreen: true, missedReads: 0 };
    const remaining = this.#others.filter((other) => other !== read);
    this.#others = replaced?.onScreen ? [...remaining, replaced.read] : remaining;
  }

  /** The box to re-read: where the last read found a board, or else the board while it is on screen */
  get watchedCorners(): BoardCorners | null {
    // After a scroll the last read holds the board's new box. The shown board still has the old one.
    if (this.#lastRead) return this.#lastRead.corners;
    if (this.#board?.onScreen) return this.#board.read.corners;

    return null;
  }

  /** @returns the read at the shown board's spot, or else the first one */
  readToFollow(reads: BoardRead[]): BoardRead | null {
    const atBoard = reads.find((read) => this.isAtBoard(read.corners));
    return atBoard ?? reads[0] ?? null;
  }

  isAtBoard(corners: BoardCorners): boolean {
    return this.#board !== null && sameSpot(this.#board.read.corners, corners);
  }

  /**
   * A confident read one legal move from the board's position changes it at once.
   * Any other change waits until the read before it, at the same spot, showed the same placement.
   * @param read null when nothing on screen reads as a board
   */
  confirm(read: BoardRead | null): void {
    const confirmed = read !== null && (this.#agreesWithLastRead(read) || this.#isNextMove(read));
    this.#lastRead = read;
    this.#show(confirmed ? read : null, read);
  }

  publish(read: BoardRead | null): void {
    this.#lastRead = read;
    this.#show(read, read);
  }

  #agreesWithLastRead(read: BoardRead): boolean {
    const lastRead = this.#lastRead;
    if (!lastRead) return false;

    return sameSpot(lastRead.corners, read.corners) && lastRead.placement === read.placement;
  }

  #isNextMove(read: BoardRead): boolean {
    const board = this.#board;
    // A piece caught mid-slide can read as a legal move to a square it only passes through
    if (!board || !read.reliable || !sameSpot(board.read.corners, read.corners)) return false;

    return isOneMoveApart(board.read.placement, read.placement);
  }

  /** @param seen what this read found, confirmed or not. A board in mid-change counts as seen. */
  #show(confirmed: BoardRead | null, seen: BoardRead | null): void {
    if (confirmed) this.#showRead(confirmed);

    const board = this.#board;
    if (!board) return;

    const stillThere = seen !== null && sameSpot(board.read.corners, seen.corners);
    board.missedReads = stillThere ? 0 : board.missedReads + 1;
    board.onScreen = board.missedReads < MISSED_READS_BEFORE_OFF_SCREEN;
  }

  #showRead(read: BoardRead): void {
    const board = this.#board;
    if (!board || !sameSpot(board.read.corners, read.corners)) {
      this.#board = { id: this.#nextId++, read, previousRead: null, onScreen: true, missedReads: 0 };
    } else if (board.read.placement !== read.placement) {
      board.previousRead = board.read;
      board.read = read;
    } else {
      board.read = read;
    }
  }
}

/** Two boxes are one board when their centers sit within half a board of each other */
function sameSpot(a: BoardCorners, b: BoardCorners): boolean {
  const halfBoard = Math.min(a.x1 - a.x0, b.x1 - b.x0) / 2;
  const xDistance = Math.abs((a.x0 + a.x1) / 2 - (b.x0 + b.x1) / 2);
  const yDistance = Math.abs((a.y0 + a.y1) / 2 - (b.y0 + b.y1) / 2);
  return xDistance < halfBoard && yDistance < halfBoard;
}
