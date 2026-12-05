import { beforeAll, describe, expect, it } from "vitest";
import { readBoards, rereadBoards, type TileClassifier } from "../src/core/board_reader";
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

  it("finds nothing on a screen with no board", async () => {
    const reads = await readBoards(loadScreen("no-board"), classify);

    expect(reads).toEqual([]);
  });
});

describe("rereadBoards", () => {
  it("reads a board again at the box found earlier", async () => {
    const frame = loadScreen("italian-brown-cburnett");
    const [found] = await readBoards(frame, classify);

    const [reread] = await rereadBoards(frame, [found.corners], classify);
    expect(reread.placement).toBe(found.placement);
    expect(reread.highlightedTiles).toEqual(found.highlightedTiles);
  });

  it("leaves out a box whose board is gone", async () => {
    const [found] = await readBoards(loadScreen("italian-brown-cburnett"), classify);

    const reads = await rereadBoards(loadScreen("no-board"), [found.corners], classify);
    expect(reads).toEqual([]);
  });
});
