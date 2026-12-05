import type { Chess } from "chess.js";
import { loadChess } from "./load_chess";

/** The game one board has shown since following started, built from the positions it went through */
export class GameRecord {
  #chess: Chess;

  constructor(fen: string) {
    this.#chess = loadChess(fen);
  }

  /**
   * A legal move is added; a position the game already passed through cuts the game back to it;
   * anything else starts the game over from this position.
   */
  record(fen: string): void {
    const placement = placementOf(fen);
    if (placement === placementOf(this.#chess.fen())) return;

    if (this.#rewindTo(placement)) return;
    if (this.#playMoveTo(placement)) return;
    if (this.#playMoveWithOtherSideStarting(placement)) return;

    this.#chess = loadChess(fen);
  }

  /** Placements of every position in the game, the start included */
  placements(): string[] {
    const moves = this.#chess.history({ verbose: true });
    if (moves.length === 0) return [placementOf(this.#chess.fen())];

    return [placementOf(moves[0].before), ...moves.map((move) => placementOf(move.after))];
  }

  startFen(): string {
    const moves = this.#chess.history({ verbose: true });
    if (moves.length === 0) return this.#chess.fen();

    return moves[0].before;
  }

  pgn(boardName: string): string {
    this.#chess.setHeader("Event", "Live Chessboard Reader");
    this.#chess.setHeader("White", boardName);
    this.#chess.setHeader("Black", boardName);
    return this.#chess.pgn();
  }

  #rewindTo(placement: string): boolean {
    const placements = this.placements();
    const index = placements.lastIndexOf(placement);
    if (index === -1) return false;

    const undoCount = placements.length - 1 - index;
    for (let undone = 0; undone < undoCount; undone++) this.#chess.undo();
    return true;
  }

  #playMoveTo(placement: string): boolean {
    const move = this.#chess.moves({ verbose: true }).find((candidate) => placementOf(candidate.after) === placement);
    if (!move) return false;

    this.#chess.move(move);
    return true;
  }

  /** The turn read off the first screen can be wrong. It is only fixed while no move has been played. */
  #playMoveWithOtherSideStarting(placement: string): boolean {
    if (this.#chess.history().length > 0) return false;

    const fields = this.#chess.fen().split(" ");
    fields[1] = fields[1] === "w" ? "b" : "w";
    fields[3] = "-";
    const otherSideStarting = loadChess(fields.join(" "));
    const move = otherSideStarting.moves({ verbose: true }).find((candidate) => placementOf(candidate.after) === placement);
    if (!move) return false;

    otherSideStarting.move(move);
    this.#chess = otherSideStarting;
    return true;
  }
}

function placementOf(fen: string): string {
  return fen.split(" ")[0];
}
