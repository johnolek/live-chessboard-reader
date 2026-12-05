import { describe, expect, it } from "vitest";
import type { BoardRead } from "../src/core/board_reader";
import { BoardTracker } from "../src/core/board_tracker";

function boardAt(x0: number, placement: string): BoardRead {
  return { corners: { x0, y0: 0, x1: x0 + 400, y1: 400 }, placement, reliable: true, confidence: 1, highlightedTiles: [] };
}

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR";
const AFTER_E4 = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR";
const SICILIAN = "rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR";

describe("BoardTracker", () => {
  it("shows a board once two reads in a row agree", () => {
    const tracker = new BoardTracker();

    tracker.confirm([boardAt(0, START)]);
    expect(tracker.boards).toEqual([]);

    tracker.confirm([boardAt(2, START)]);
    expect(tracker.boards.map((board) => board.read.placement)).toEqual([START]);
  });

  it("shows a legal move after one read", () => {
    const tracker = new BoardTracker();
    tracker.publish([boardAt(0, START)]);

    tracker.confirm([boardAt(0, AFTER_E4)]);
    expect(tracker.boards[0].read.placement).toBe(AFTER_E4);
    expect(tracker.boards[0].previousRead?.placement).toBe(START);
  });

  it("waits for a second read before showing a change that is not one legal move", () => {
    const tracker = new BoardTracker();
    tracker.publish([boardAt(0, START)]);

    tracker.confirm([boardAt(0, SICILIAN)]);
    expect(tracker.boards[0].read.placement).toBe(START);

    tracker.confirm([boardAt(0, SICILIAN)]);
    expect(tracker.boards[0].read.placement).toBe(SICILIAN);
  });

  it("waits for a second read before showing a legal move read with low confidence", () => {
    const tracker = new BoardTracker();
    tracker.publish([boardAt(0, START)]);

    tracker.confirm([{ ...boardAt(0, AFTER_E4), reliable: false }]);
    expect(tracker.boards[0].read.placement).toBe(START);
  });

  it("keeps a board missing for two reads as not on screen", () => {
    const tracker = new BoardTracker();
    tracker.publish([boardAt(0, START)]);

    tracker.confirm([]);
    expect(tracker.boards[0].onScreen).toBe(true);

    tracker.confirm([]);
    expect(tracker.boards[0].onScreen).toBe(false);
    expect(tracker.boards[0].read.placement).toBe(START);
  });

  it("replaces a board no longer on screen when a new board shows up", () => {
    const tracker = new BoardTracker();
    tracker.publish([boardAt(0, START)]);
    tracker.confirm([]);
    tracker.confirm([]);

    tracker.publish([boardAt(1000, AFTER_E4)]);
    expect(tracker.boards.map((board) => board.read.placement)).toEqual([AFTER_E4]);
  });

  it("watches boards on screen and boards waiting for a second read", () => {
    const tracker = new BoardTracker();
    tracker.publish([boardAt(0, START)]);

    tracker.confirm([boardAt(0, START), boardAt(1000, AFTER_E4)]);
    expect(tracker.watchedCorners.map((corners) => corners.x0)).toEqual([0, 1000]);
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
