/** A game with no moves that starts from this position */
export function positionPgn(fen: string, name: string): string {
  return [
    `[Event "Live Chessboard Reader"]`,
    `[White "${name}"]`,
    `[Black "${name}"]`,
    `[Result "*"]`,
    `[SetUp "1"]`,
    `[FEN "${fen}"]`,
    "",
    "*",
    "",
  ].join("\n");
}
