import { beforeAll, describe, expect, it } from "vitest";
import { boardCrop, cornersInCrop } from "../src/core/board_crop";
import { BoardRereader, readBoards, scaleCorners, shrinkScale, type ScreenFrame, type TileClassifier } from "../src/core/board_reader";
import { loadScreen, loadTileClassifier } from "./support/screens";

let classify: TileClassifier;

beforeAll(async () => {
  classify = await loadTileClassifier();
});

describe("readBoards", () => {
  it("reads a board on a Retina screen", async () => {
    const [read] = await readBoards(loadScreen("italian-brown-cburnett"), classify);

    expect(read?.placement).toBe("r1bqk2r/pppp1ppp/2n2n2/2b1p3/2BPP3/2P2N2/PP3PPP/RNBQK2R");
    expect(read?.reliable).toBe(true);
  });

  it("reads a board 140 points wide", async () => {
    const [read] = await readBoards(loadScreen("tiny-green-merida"), classify);

    expect(read?.placement).toBe("r1bqk2r/pppp1ppp/2n2n2/2b1p3/2BPP3/2P2N2/PP3PPP/RNBQK2R");
    expect(read?.reliable).toBe(true);
  });

  it("reads a small board on a textured wood theme", async () => {
    const [read] = await readBoards(loadScreen("small-wood-pirouetti"), classify);

    expect(read?.placement).toBe("rnbqkb1r/1p2pppp/p2p1n2/8/3NP3/2N5/PPP2PPP/R1BQKB1R");
  });

  it("reads a board under a video player's controls", async () => {
    const [read] = await readBoards(loadScreen("video-controls-green-cburnett"), classify);

    expect(read?.placement).toBe("rnbq1rk1/ppp2ppp/4pn2/3p4/1bPP4/2NBP3/PP3PPP/R1BQK1NR");
  });

  it("reads two boards on one screen", async () => {
    const reads = await readBoards(loadScreen("two-boards"), classify);
    const placements = reads.map((read) => read.placement).sort();

    expect(placements).toEqual(["rnbqk1nr/ppp2ppp/4p3/3p4/1b1PP3/2N5/PPP2PPP/R1BQKBNR", "rnbqkb1r/pppp1ppp/5n2/4p3/2P5/2N3P1/PP1PPP1P/R1BQKBNR"]);
  });

  it("reads every board on a page of four", async () => {
    const frame = loadScreen("tiny-green-merida");
    const [found] = await readBoards(frame, classify);
    const box = scaleCorners(found.corners, 1 / shrinkScale(frame.width, frame.height));
    const board = cropFrame(frame, { x: Math.round(box.x0) - 20, y: Math.round(box.y0) - 20, width: Math.round(box.x1 - box.x0) + 40, height: Math.round(box.y1 - box.y0) + 40 });

    const reads = await readBoards(pageOf(board, 4), classify);
    expect(reads.map((read) => read.placement)).toEqual(Array(4).fill(found.placement));
  });

  it("leaves out a board it is told to exclude", async () => {
    const frame = loadScreen("two-boards");
    const [first, second] = await readBoards(frame, classify);

    const reads = await readBoards(frame, classify, [first.corners]);
    expect(reads.map((read) => read.placement)).toEqual([second.placement]);
  });

  it("finds nothing on a screen with no board", async () => {
    const reads = await readBoards(loadScreen("no-board"), classify);

    expect(reads).toEqual([]);
  });
});

function cropFrame(frame: ScreenFrame, crop: { x: number; y: number; width: number; height: number }): ScreenFrame {
  const rgba = new Uint8ClampedArray(crop.width * crop.height * 4);
  for (let row = 0; row < crop.height; row++) {
    const start = ((crop.y + row) * frame.width + crop.x) * 4;
    rgba.set(frame.rgba.subarray(start, start + crop.width * 4), row * crop.width * 4);
  }
  return { rgba, width: crop.width, height: crop.height };
}

/** A white page with copies of the board side by side */
function pageOf(board: ScreenFrame, copies: number): ScreenFrame {
  const width = board.width * copies * 2;
  const height = board.height * 3;
  const rgba = new Uint8ClampedArray(width * height * 4).fill(255);
  for (let copy = 0; copy < copies; copy++) {
    const left = board.width * (copy * 2 + 1) - board.width / 2;
    for (let row = 0; row < board.height; row++) {
      const start = ((board.height + row) * width + Math.round(left)) * 4;
      rgba.set(board.rgba.subarray(row * board.width * 4, (row + 1) * board.width * 4), start);
    }
  }
  return { rgba, width, height };
}

function scrolled(frame: ScreenFrame, pixels: number): ScreenFrame {
  const rowBytes = frame.width * 4;
  const rgba = new Uint8ClampedArray(frame.rgba.length).fill(255);
  rgba.set(frame.rgba.subarray(pixels * rowBytes));
  return { rgba, width: frame.width, height: frame.height };
}

function countingClassifier(): { classify: TileClassifier; calls: () => number } {
  let calls = 0;
  return {
    classify: async (tiles) => {
      calls++;
      return classify(tiles);
    },
    calls: () => calls,
  };
}

describe("BoardRereader", () => {
  it("reads a board from a crop around its box", async () => {
    const frame = loadScreen("italian-brown-cburnett");
    const [found] = await readBoards(frame, classify);
    const crop = boardCrop(found.corners, frame.width, frame.height);

    const reread = await new BoardRereader().reread(cropFrame(frame, crop), cornersInCrop(found.corners, frame.width, frame.height, crop), classify);
    expect(crop.width * crop.height).toBeLessThan(frame.width * frame.height);
    expect(reread?.placement).toBe(found.placement);
    expect(reread?.highlightedTiles).toEqual(found.highlightedTiles);
  });

  it("skips the tile model while the board looks the same", async () => {
    const frame = loadScreen("italian-brown-cburnett");
    const [found] = await readBoards(frame, classify);
    const rereader = new BoardRereader();
    const counting = countingClassifier();

    await rereader.reread(frame, found.corners, counting.classify);
    await rereader.reread(frame, found.corners, counting.classify);
    expect(counting.calls()).toBe(1);
  });

  it("runs the tile model again when a square changes", async () => {
    const frame = loadScreen("italian-brown-cburnett");
    const [found] = await readBoards(frame, classify);
    const rereader = new BoardRereader();
    const counting = countingClassifier();
    await rereader.reread(frame, found.corners, counting.classify);

    const changed = { ...frame, rgba: new Uint8ClampedArray(frame.rgba) };
    const box = scaleCorners(found.corners, 1 / shrinkScale(frame.width, frame.height));
    const left = Math.round(box.x0) + 40;
    const top = Math.round(box.y0) + 40;
    for (let row = top; row < top + 60; row++) changed.rgba.fill(0, (row * frame.width + left) * 4, (row * frame.width + left + 60) * 4);
    await rereader.reread(changed, found.corners, counting.classify);
    expect(counting.calls()).toBe(2);
  });

  it("leaves out a box whose board scrolled a few pixels", async () => {
    const frame = loadScreen("tiny-green-merida");
    const [found] = await readBoards(frame, classify);
    const rereader = new BoardRereader();
    await rereader.reread(frame, found.corners, classify);

    const reread = await rereader.reread(scrolled(frame, 3), found.corners, classify);
    expect(reread).toBeNull();
  });

  it("leaves out a box whose board is gone", async () => {
    const [found] = await readBoards(loadScreen("italian-brown-cburnett"), classify);

    const reread = await new BoardRereader().reread(loadScreen("no-board"), found.corners, classify);
    expect(reread).toBeNull();
  });
});
