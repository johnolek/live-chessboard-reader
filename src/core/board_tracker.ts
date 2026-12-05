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

export class BoardTracker {
  #boards: PanelBoard[] = [];
  #lastReads: BoardRead[] = [];
  #nextId = 1;

  get boards(): TrackedBoard[] {
    return this.#boards;
  }

  /** Boxes to re-read: boards on screen, and boards read once that wait for a second read */
  get watchedCorners(): BoardCorners[] {
    const onScreen = this.#boards.filter((board) => board.onScreen).map((board) => board.read.corners);
    const waiting = this.#lastReads.filter((read) => !onScreen.some((corners) => sameBoard(corners, read.corners))).map((read) => read.corners);
    return [...onScreen, ...waiting];
  }

  /**
   * A confident read one legal move from a board's position changes it at once.
   * Any other change waits until the read before it, at the same spot, showed the same placement.
   */
  confirm(reads: BoardRead[]): void {
    const confirmed = reads.filter((read) => this.#agreesWithLastRead(read) || this.#isNextMove(read));
    this.#lastReads = reads;
    this.#show(confirmed, reads);
  }

  publish(reads: BoardRead[]): void {
    this.#lastReads = reads;
    this.#show(reads, reads);
  }

  #agreesWithLastRead(read: BoardRead): boolean {
    return this.#lastReads.some((lastRead) => sameBoard(lastRead.corners, read.corners) && lastRead.placement === read.placement);
  }

  #isNextMove(read: BoardRead): boolean {
    const board = this.#boardAt(read.corners);
    // A piece caught mid-slide can read as a legal move to a square it only passes through
    if (!board || !read.reliable) return false;

    return isOneMoveApart(board.read.placement, read.placement);
  }

  #boardAt(corners: BoardCorners): PanelBoard | undefined {
    return this.#boards.find((board) => sameBoard(board.read.corners, corners));
  }

  /** @param seen every board found on this read, confirmed or not. A board in mid-change counts as seen. */
  #show(confirmed: BoardRead[], seen: BoardRead[]): void {
    for (const read of confirmed) {
      const board = this.#boardAt(read.corners);
      if (!board) {
        this.#addBoard(read);
      } else if (board.read.placement !== read.placement) {
        board.previousRead = board.read;
        board.read = read;
      } else {
        board.read = read;
      }
    }
    for (const board of this.#boards) {
      const stillThere = seen.some((read) => sameBoard(board.read.corners, read.corners));
      board.missedReads = stillThere ? 0 : board.missedReads + 1;
      board.onScreen = board.missedReads < MISSED_READS_BEFORE_OFF_SCREEN;
    }
  }

  /** A new board replaces the boards no longer on screen */
  #addBoard(read: BoardRead): void {
    this.#boards = this.#boards.filter((board) => board.onScreen);
    this.#boards.push({ id: this.#nextId++, read, previousRead: null, onScreen: true, missedReads: 0 });
  }
}

/** Two boxes are one board when their centers sit within half a board of each other */
function sameBoard(a: BoardCorners, b: BoardCorners): boolean {
  const halfBoard = Math.min(a.x1 - a.x0, b.x1 - b.x0) / 2;
  const xDistance = Math.abs((a.x0 + a.x1) / 2 - (b.x0 + b.x1) / 2);
  const yDistance = Math.abs((a.y0 + a.y1) / 2 - (b.y0 + b.y1) / 2);
  return xDistance < halfBoard && yDistance < halfBoard;
}
