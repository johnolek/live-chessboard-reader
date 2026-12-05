import { Chess } from "chess.js";

export function loadChess(fen: string): Chess {
  // chess.js rejects a position whose side not to move is in check, and a screen read can show one
  return new Chess(fen, { skipValidation: true });
}
