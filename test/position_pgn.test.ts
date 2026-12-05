import { expect, it } from "vitest";
import { positionPgn } from "../src/core/position_pgn";

it("writes a game with no moves that starts from the position", () => {
  const pgn = positionPgn("8/5k2/8/8/8/8/2K5/8 b - - 0 1", "Board");

  expect(pgn).toContain('[FEN "8/5k2/8/8/8/8/2K5/8 b - - 0 1"]');
  expect(pgn).toContain('[SetUp "1"]');
  expect(pgn.trimEnd().endsWith("\n*")).toBe(true);
});
