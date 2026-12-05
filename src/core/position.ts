import { flipPlacement, placementToFen, resolveOrientation } from "@scoriiu/fenshot";
import { Chess, type Square } from "chess.js";
import type { BoardRead } from "./board_reader";

export type Side = "w" | "b";

export interface Move {
  from: Square;
  to: Square;
}

export interface PositionChoices {
  /** The user's Flip, applied on top of the orientation read from pawn direction */
  flipped: boolean;
  /** The user's pick of whose turn it is, or null to work it out */
  turn: Side | null;
}

export interface Position {
  fen: string;
  /** FEN piece placement with White at the bottom */
  placement: string;
  /** The side shown at the bottom of the board on screen */
  orientation: "white" | "black";
  turn: Side;
  lastMove: Move | null;
}

const EMPTY = ".";
const FILES = "abcdefgh";

/** @param previousRead the read this board showed before, from the same spot on screen */
export function describePosition(read: BoardRead, choices: PositionChoices, previousRead: BoardRead | null): Position {
  const resolved = resolveOrientation(read.placement);
  const blackAtBottom = (resolved.orientation === "black") !== choices.flipped;
  const placement = blackAtBottom ? flipPlacement(read.placement) : read.placement;
  const squares = placementSquares(placement);
  const lastMove = findLastMove(read.highlightedTiles, squares, blackAtBottom);
  const turn = choices.turn ?? turnAfter(lastMove, squares) ?? turnAfterPreviousRead(previousRead, placement, blackAtBottom) ?? "w";
  const fen = fenWithEnPassant(placementToFen(placement, turn), enPassantSquare(lastMove, squares, turn));
  return { fen, placement, orientation: blackAtBottom ? "black" : "white", turn, lastMove };
}

/** Pieces by square index, a1 = 0 and h8 = 63, with "." for an empty square */
export function placementSquares(placement: string): string[] {
  const squares: string[] = [];
  for (const rank of placement.split("/").reverse()) {
    for (const symbol of rank) {
      const emptyCount = Number(symbol);
      if (emptyCount) squares.push(...EMPTY.repeat(emptyCount));
      else squares.push(symbol);
    }
  }
  return squares;
}

/** The tinted square left empty is where the move started */
function findLastMove(highlightedTiles: number[], squares: string[], blackAtBottom: boolean): Move | null {
  if (highlightedTiles.length !== 2) return null;

  const [first, second] = highlightedTiles.map((tile) => (blackAtBottom ? 63 - tile : tile));
  const firstEmpty = squares[first] === EMPTY;
  const secondEmpty = squares[second] === EMPTY;
  if (firstEmpty === secondEmpty) return null;

  const from = firstEmpty ? first : second;
  const to = firstEmpty ? second : first;
  return { from: squareName(from), to: squareName(to) };
}

function turnAfter(lastMove: Move | null, squares: string[]): Side | null {
  if (!lastMove) return null;

  const piece = squares[squareIndex(lastMove.to)];
  return isWhite(piece) ? "b" : "w";
}

/** Works when one legal move by either side turns the previous read into this one */
function turnAfterPreviousRead(previousRead: BoardRead | null, placement: string, blackAtBottom: boolean): Side | null {
  if (!previousRead) return null;

  const previousPlacement = blackAtBottom ? flipPlacement(previousRead.placement) : previousRead.placement;
  const mover = moverBetween(previousPlacement, placement);
  if (!mover) return null;

  return mover === "w" ? "b" : "w";
}

/** Placements as read off the screen, which may show the board from Black's side */
export function isOneMoveApart(previousPlacement: string, placement: string): boolean {
  if (moverBetween(previousPlacement, placement)) return true;

  return moverBetween(flipPlacement(previousPlacement), flipPlacement(placement)) !== null;
}

function moverBetween(previousPlacement: string, placement: string): Side | null {
  for (const side of ["w", "b"] as const) {
    // chess.js rejects a position whose side not to move is in check, and a screen read can show one
    const chess = new Chess(placementToFen(previousPlacement, side), { skipValidation: true });
    const reachesPlacement = chess.moves({ verbose: true }).some((move) => move.after.split(" ")[0] === placement);
    if (reachesPlacement) return side;
  }
  return null;
}

/** Set after a two-square pawn move that an enemy pawn beside it could take */
function enPassantSquare(lastMove: Move | null, squares: string[], turn: Side): string | null {
  if (!lastMove) return null;

  const from = squareIndex(lastMove.from);
  const to = squareIndex(lastMove.to);
  const piece = squares[to];
  if (piece.toLowerCase() !== "p" || Math.abs(to - from) !== 16) return null;

  const mover: Side = isWhite(piece) ? "w" : "b";
  if (turn === mover) return null;

  const enemyPawn = mover === "w" ? "p" : "P";
  const file = to % 8;
  const besideLeft = file > 0 && squares[to - 1] === enemyPawn;
  const besideRight = file < 7 && squares[to + 1] === enemyPawn;
  if (!besideLeft && !besideRight) return null;

  return squareName((from + to) / 2);
}

function fenWithEnPassant(fen: string, enPassant: string | null): string {
  if (!enPassant) return fen;

  const fields = fen.split(" ");
  fields[3] = enPassant;
  return fields.join(" ");
}

function isWhite(piece: string): boolean {
  return piece === piece.toUpperCase();
}

function squareName(index: number): Square {
  return `${FILES[index % 8]}${Math.floor(index / 8) + 1}` as Square;
}

function squareIndex(name: Square): number {
  return FILES.indexOf(name[0]) + (Number(name[1]) - 1) * 8;
}
