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

    tracker.confirm(boardAt(0, START));
    expect(tracker.board).toBeNull();

    tracker.confirm(boardAt(2, START));
    expect(tracker.board?.read.placement).toBe(START);
  });

  it("shows a legal move after one read", () => {
    const tracker = new BoardTracker();
    tracker.publish(boardAt(0, START));

    tracker.confirm(boardAt(0, AFTER_E4));
    expect(tracker.board?.read.placement).toBe(AFTER_E4);
    expect(tracker.board?.previousRead?.placement).toBe(START);
  });

  it("waits for a second read before showing a change that is not one legal move", () => {
    const tracker = new BoardTracker();
    tracker.publish(boardAt(0, START));

    tracker.confirm(boardAt(0, SICILIAN));
    expect(tracker.board?.read.placement).toBe(START);

    tracker.confirm(boardAt(0, SICILIAN));
    expect(tracker.board?.read.placement).toBe(SICILIAN);
  });

  it("waits for a second read before showing a legal move read with low confidence", () => {
    const tracker = new BoardTracker();
    tracker.publish(boardAt(0, START));

    tracker.confirm({ ...boardAt(0, AFTER_E4), reliable: false });
    expect(tracker.board?.read.placement).toBe(START);
  });

  it("keeps a board missing for two reads as not on screen", () => {
    const tracker = new BoardTracker();
    tracker.publish(boardAt(0, START));

    tracker.confirm(null);
    expect(tracker.board?.onScreen).toBe(true);

    tracker.confirm(null);
    expect(tracker.board?.onScreen).toBe(false);
    expect(tracker.board?.read.placement).toBe(START);
  });

  it("replaces the board with a board confirmed at another spot", () => {
    const tracker = new BoardTracker();
    tracker.publish(boardAt(0, START));
    const firstId = tracker.board?.id;

    tracker.confirm(boardAt(1000, AFTER_E4));
    tracker.confirm(boardAt(1000, AFTER_E4));
    expect(tracker.board?.read.placement).toBe(AFTER_E4);
    expect(tracker.board?.id).not.toBe(firstId);
  });

  it("watches a board read once at another spot before the board it shows", () => {
    const tracker = new BoardTracker();
    tracker.publish(boardAt(0, START));
    expect(tracker.watchedCorners?.x0).toBe(0);

    tracker.confirm(boardAt(1000, AFTER_E4));
    expect(tracker.watchedCorners?.x0).toBe(1000);
  });

  it("watches a board's new box a few pixels from the shown one", () => {
    const tracker = new BoardTracker();
    tracker.publish(boardAt(0, START));

    tracker.confirm(boardAt(30, SICILIAN));
    expect(tracker.watchedCorners?.x0).toBe(30);
  });

  it("follows the shown board among a search's boards, wherever it is in the list", () => {
    const tracker = new BoardTracker();
    tracker.publish(boardAt(1000, START));

    expect(tracker.readToFollow([boardAt(0, AFTER_E4), boardAt(1010, START)])?.corners.x0).toBe(1010);
  });

  it("follows the first board a search found once the shown board is gone", () => {
    const tracker = new BoardTracker();
    tracker.publish(boardAt(1000, START));

    expect(tracker.readToFollow([boardAt(0, AFTER_E4), boardAt(2000, SICILIAN)])?.corners.x0).toBe(0);
  });

  it("keeps the other boards a search found, without the shown one", () => {
    const tracker = new BoardTracker();
    tracker.publish(boardAt(0, START));

    tracker.setOthers([boardAt(0, START), boardAt(1000, AFTER_E4)]);
    expect(tracker.others.map((read) => read.placement)).toEqual([AFTER_E4]);
  });

  it("switches to another board and keeps the replaced one among the others", () => {
    const tracker = new BoardTracker();
    tracker.publish(boardAt(0, START));
    tracker.setOthers([boardAt(1000, AFTER_E4)]);
    const firstId = tracker.board?.id;

    tracker.focus(boardAt(1000, AFTER_E4).corners);
    expect(tracker.board?.read.placement).toBe(AFTER_E4);
    expect(tracker.board?.id).not.toBe(firstId);
    expect(tracker.others.map((read) => read.placement)).toEqual([START]);
  });
});
