import { describe, expect, it } from "vitest";
import type { BoardRead } from "../src/core/board_reader";
import { BoardTracker } from "../src/core/board_tracker";

function boardAt(x0: number, placement: string): BoardRead {
  return { corners: { x0, y0: 0, x1: x0 + 400, y1: 400 }, placement, reliable: true, highlightedTiles: [] };
}

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR";
const AFTER_E4 = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR";

describe("BoardTracker", () => {
  it("shows a board once two reads in a row agree", () => {
    const tracker = new BoardTracker();

    tracker.confirm([boardAt(0, START)]);
    expect(tracker.boards).toEqual([]);

    tracker.confirm([boardAt(2, START)]);
    expect(tracker.boards.map((board) => board.read.placement)).toEqual([START]);
  });

  it("keeps the shown position through a single read of something else", () => {
    const tracker = new BoardTracker();
    tracker.confirm([boardAt(0, START)]);
    tracker.confirm([boardAt(0, START)]);

    tracker.confirm([boardAt(0, AFTER_E4)]);
    expect(tracker.boards[0].read.placement).toBe(START);

    tracker.confirm([boardAt(0, AFTER_E4)]);
    expect(tracker.boards[0].read.placement).toBe(AFTER_E4);
    expect(tracker.boards[0].previousRead?.placement).toBe(START);
  });

  it("drops a board after two reads without it", () => {
    const tracker = new BoardTracker();
    tracker.publish([boardAt(0, START)]);

    tracker.confirm([]);
    expect(tracker.boards).toHaveLength(1);

    tracker.confirm([]);
    expect(tracker.boards).toEqual([]);
  });

  it("shows a published read at once", () => {
    const tracker = new BoardTracker();

    tracker.publish([boardAt(0, START)]);
    expect(tracker.boards.map((board) => board.read.placement)).toEqual([START]);
  });

  it("keeps two boards apart by where they sit", () => {
    const tracker = new BoardTracker();
    tracker.publish([boardAt(0, START), boardAt(1000, AFTER_E4)]);
    const ids = tracker.boards.map((board) => board.id);

    tracker.publish([boardAt(1000, AFTER_E4), boardAt(0, START)]);
    expect(tracker.boards.map((board) => board.id)).toEqual(ids);
  });
});
