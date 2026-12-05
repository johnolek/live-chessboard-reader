import type { BoardRead } from "./board_reader";
import type { Move, Position, Side } from "./position";

/** What position.json holds. Every field but onScreen and updatedAt is null when the panel has no board. */
export interface PositionFile {
  fen: string | null;
  turn: Side | null;
  /** The side shown at the bottom of the board on screen */
  orientation: "white" | "black" | null;
  lastMove: Move | null;
  /** The least sure square, 0 to 1 */
  confidence: number | null;
  reliable: boolean | null;
  onScreen: boolean;
  /** ISO 8601 */
  updatedAt: string;
}

export function boardPositionFile(position: Position, read: BoardRead, onScreen: boolean, updatedAt: string): PositionFile {
  return {
    fen: position.fen,
    turn: position.turn,
    orientation: position.orientation,
    lastMove: position.lastMove,
    confidence: read.confidence,
    reliable: read.reliable,
    onScreen,
    updatedAt,
  };
}

export function noBoardPositionFile(updatedAt: string): PositionFile {
  return { fen: null, turn: null, orientation: null, lastMove: null, confidence: null, reliable: null, onScreen: false, updatedAt };
}
