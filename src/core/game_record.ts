import type { Chess, Move } from "chess.js";
import { loadChess } from "./load_chess";

/** The game one board has shown since following started, built from the positions it went through */
export class GameRecord {
  #chess: Chess;

  constructor(fen: string) {
    this.#chess = loadChess(fen);
  }

  /** Whether a position continues this game: one it passed through, or one legal move on */
  canRecord(fen: string): boolean {
    const placement = placementOf(fen);
    if (this.placements().includes(placement)) return true;
    if (moveTo(this.#chess, placement)) return true;

    return this.#withOtherSideStarting(placement) !== null;
  }

  /** A legal move is added and a position the game passed through cuts it back; any other position is ignored */
  record(fen: string): void {
    const placement = placementOf(fen);
    if (this.#rewindTo(placement)) return;

    const move = moveTo(this.#chess, placement);
    if (move) {
      this.#chess.move(move);
      return;
    }
    this.#chess = this.#withOtherSideStarting(placement) ?? this.#chess;
  }

  moveCount(): number {
    return this.#chess.history().length;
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

  /**
   * The turn read off the first screen can be wrong. It is only fixed while no move has been played.
   * @returns the game started with the other side to move and the move to this placement played, or null
   */
  #withOtherSideStarting(placement: string): Chess | null {
    if (this.moveCount() > 0) return null;

    const fields = this.#chess.fen().split(" ");
    fields[1] = fields[1] === "w" ? "b" : "w";
    fields[3] = "-";
    const otherSideStarting = loadChess(fields.join(" "));
    const move = moveTo(otherSideStarting, placement);
    if (!move) return null;

    otherSideStarting.move(move);
    return otherSideStarting;
  }
}

function moveTo(chess: Chess, placement: string): Move | undefined {
  return chess.moves({ verbose: true }).find((candidate) => placementOf(candidate.after) === placement);
}

function placementOf(fen: string): string {
  return fen.split(" ")[0];
}
