import { describe, expect, it } from "vitest";
import { GameRecord } from "../src/core/game_record";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const AFTER_E4 = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";
const AFTER_E5 = "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2";
const ENDGAME = "8/5k2/8/8/8/8/2K5/8 w - - 0 1";

describe("GameRecord", () => {
  it("adds each legal move to the game", () => {
    const game = new GameRecord(START);

    game.record(AFTER_E4);
    game.record(AFTER_E5);
    expect(game.pgn("Board 1")).toContain("1. e4 e5");
  });

  it("cuts the game back when the board returns to an earlier position", () => {
    const game = new GameRecord(START);
    game.record(AFTER_E4);
    game.record(AFTER_E5);

    game.record(AFTER_E4);
    expect(game.placements()).toHaveLength(2);
    expect(game.pgn("Board 1")).toContain("1. e4 *");
  });

  it("ignores a position no move reaches", () => {
    const game = new GameRecord(START);
    game.record(AFTER_E4);

    expect(game.canRecord(ENDGAME)).toBe(false);
    game.record(ENDGAME);
    expect(game.pgn("Board 1")).toContain("1. e4 *");
  });

  it("can record a legal move and a position it passed through", () => {
    const game = new GameRecord(START);
    game.record(AFTER_E4);

    expect(game.canRecord(AFTER_E5)).toBe(true);
    expect(game.canRecord(START)).toBe(true);
  });

  it("fixes a wrong side to move when the first move shows it", () => {
    const afterE4WithWhiteToMove = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 1";
    const game = new GameRecord(afterE4WithWhiteToMove);

    game.record(AFTER_E5);
    expect(game.placements()).toHaveLength(2);
    expect(game.pgn("Board 1")).toContain("1. ... e5");
  });

  it("names the board on both sides", () => {
    const game = new GameRecord(START);

    expect(game.pgn("Board 2")).toContain('[White "Board 2"]');
    expect(game.pgn("Board 2")).toContain('[Black "Board 2"]');
  });

  it("keeps the position it started from as moves are added", () => {
    const game = new GameRecord(START);
    game.record(AFTER_E4);

    expect(game.startFen()).toBe(START);
  });
});
