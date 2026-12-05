import { beforeAll, describe, expect, it } from "vitest";
import { readBoards, type BoardRead, type TileClassifier } from "../src/core/board_reader";
import { describePosition } from "../src/core/position";
import { loadScreen, loadTileClassifier } from "./support/screens";

const NO_CHOICES = { flipped: false, turn: null };

let classify: TileClassifier;

beforeAll(async () => {
  classify = await loadTileClassifier();
});

async function readScreen(name: string): Promise<BoardRead> {
  const [read] = await readBoards(loadScreen(name), classify);
  return read!;
}

describe("describePosition on rendered screens", () => {
  it("gives Black the move after White's highlighted d2-d4", async () => {
    const position = describePosition(await readScreen("italian-brown-cburnett"), NO_CHOICES, null);

    expect(position.lastMove).toEqual({ from: "d2", to: "d4" });
    expect(position.fen).toBe("r1bqk2r/pppp1ppp/2n2n2/2b1p3/2BPP3/2P2N2/PP3PPP/RNBQK2R b KQkq - 0 1");
  });

  it("reads the highlight on a board shown from Black's side and drops Black's castling", async () => {
    const position = describePosition(await readScreen("qgd-green-merida-black-side"), NO_CHOICES, null);

    expect(position.orientation).toBe("black");
    expect(position.lastMove).toEqual({ from: "f6", to: "d5" });
    expect(position.fen).toBe("rnbq1rk1/p1p1bpp1/1p2p2p/3n4/3P3B/2N1PN2/PP3PPP/R2QKB1R w KQ - 0 1");
  });

  it("sets en passant after d7-d5 beside White's e5 pawn", async () => {
    const position = describePosition(await readScreen("en-passant-blue-chessnut"), NO_CHOICES, null);

    expect(position.fen).toBe("rnbqkb1r/ppp1pppp/5n2/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 1");
  });

  it("drops en passant when the user gives the move back to the side that pushed", async () => {
    const position = describePosition(await readScreen("en-passant-blue-chessnut"), { flipped: false, turn: "b" }, null);

    expect(position.fen).toBe("rnbqkb1r/ppp1pppp/5n2/3pP3/8/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1");
  });

  it("finds the highlight on a small textured board", async () => {
    const position = describePosition(await readScreen("small-wood-pirouetti"), NO_CHOICES, null);

    expect(position.lastMove).toEqual({ from: "a7", to: "a6" });
    expect(position.turn).toBe("w");
  });
});

describe("describePosition choices", () => {
  const read: BoardRead = {
    corners: { x0: 0, y0: 0, x1: 80, y1: 80 },
    placement: "4k3/8/8/8/8/8/8/4K3",
    reliable: true,
    confidence: 1,
    highlightedTiles: [],
  };

  it("gives White the move when nothing is highlighted", () => {
    expect(describePosition(read, NO_CHOICES, null).turn).toBe("w");
  });

  it("uses the user's turn over the highlight", () => {
    const highlighted = { ...read, highlightedTiles: [3, 4] };

    expect(describePosition(highlighted, { flipped: false, turn: "w" }, null).turn).toBe("w");
  });

  it("gives the move to the side that did not just move, from the previous read", () => {
    const previousRead = { ...read, placement: "4k3/8/8/8/8/8/8/4K3" };
    const afterBlackMoved = { ...read, placement: "3k4/8/8/8/8/8/8/4K3" };

    expect(describePosition(afterBlackMoved, NO_CHOICES, previousRead).turn).toBe("w");
  });

  it("gives Black the move after White's king steps, from the previous read", () => {
    const previousRead = { ...read, placement: "4k3/8/8/8/8/8/8/4K3" };
    const afterWhiteMoved = { ...read, placement: "4k3/8/8/8/8/8/8/3K4" };

    expect(describePosition(afterWhiteMoved, NO_CHOICES, previousRead).turn).toBe("b");
  });

  it("turns the board around on Flip", () => {
    const position = describePosition(read, { flipped: true, turn: null }, null);

    expect(position.orientation).toBe("black");
    expect(position.placement).toBe("3K4/8/8/8/8/8/8/3k4");
  });
});
