import { describe, expect, it } from "vitest";
import type { BoardRead } from "../src/core/board_reader";
import { describePosition } from "../src/core/position";
import { boardPositionFile, noBoardPositionFile } from "../src/core/position_file";

describe("position files", () => {
  it("describes the board's position", () => {
    const read: BoardRead = {
      corners: { x0: 0, y0: 0, x1: 80, y1: 80 },
      placement: "4k3/8/8/8/8/8/8/4K3",
      reliable: true,
      confidence: 0.92,
      highlightedTiles: [],
    };
    const position = describePosition(read, { flipped: false, turn: "b" }, null);

    const file = boardPositionFile(position, read, false, "2026-12-05T18:00:00.000Z");
    expect(file).toEqual({
      fen: "4k3/8/8/8/8/8/8/4K3 b - - 0 1",
      turn: "b",
      orientation: "white",
      lastMove: null,
      confidence: 0.92,
      reliable: true,
      onScreen: false,
      updatedAt: "2026-12-05T18:00:00.000Z",
    });
  });

  it("leaves the position empty without a board", () => {
    const file = noBoardPositionFile("2026-12-05T18:00:00.000Z");

    expect(file.fen).toBeNull();
    expect(file.onScreen).toBe(false);
  });
});
