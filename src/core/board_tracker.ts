import type { BoardCorners } from "@scoriiu/fenshot";
import type { BoardRead } from "./board_reader";

export interface TrackedBoard {
  id: number;
  read: BoardRead;
  /** The read this board showed before its placement last changed */
  previousRead: BoardRead | null;
}

interface PanelBoard extends TrackedBoard {
  missedScans: number;
}

// Video controls and animations can hide a board for a single read
const MISSED_SCANS_BEFORE_REMOVAL = 2;

export class BoardTracker {
  #boards: PanelBoard[] = [];
  #lastReads: BoardRead[] = [];
  #nextId = 1;

  get boards(): TrackedBoard[] {
    return this.#boards;
  }

  /** A read changes a board only when the read before it, at the same spot, showed the same placement. */
  confirm(reads: BoardRead[]): void {
    const confirmed = reads.filter((read) => this.#lastReads.some((lastRead) => sameBoard(lastRead.corners, read.corners) && lastRead.placement === read.placement));
    this.#lastReads = reads;
    this.#show(confirmed, reads);
  }

  publish(reads: BoardRead[]): void {
    this.#lastReads = reads;
    this.#show(reads, reads);
  }

  /** @param seen every board found on this read, confirmed or not. A board in mid-change counts as seen. */
  #show(confirmed: BoardRead[], seen: BoardRead[]): void {
    for (const read of confirmed) {
      const board = this.#boards.find((candidate) => sameBoard(candidate.read.corners, read.corners));
      if (!board) {
        this.#boards.push({ id: this.#nextId++, read, previousRead: null, missedScans: 0 });
      } else if (board.read.placement !== read.placement) {
        board.previousRead = board.read;
        board.read = read;
      } else {
        board.read = read;
      }
    }
    for (const board of this.#boards) {
      const stillThere = seen.some((read) => sameBoard(board.read.corners, read.corners));
      board.missedScans = stillThere ? 0 : board.missedScans + 1;
    }
    this.#boards = this.#boards.filter((board) => board.missedScans < MISSED_SCANS_BEFORE_REMOVAL);
  }
}

/** Two boxes are one board when their centers sit within half a board of each other */
function sameBoard(a: BoardCorners, b: BoardCorners): boolean {
  const halfBoard = Math.min(a.x1 - a.x0, b.x1 - b.x0) / 2;
  const xDistance = Math.abs((a.x0 + a.x1) / 2 - (b.x0 + b.x1) / 2);
  const yDistance = Math.abs((a.y0 + a.y1) / 2 - (b.y0 + b.y1) / 2);
  return xDistance < halfBoard && yDistance < halfBoard;
}
