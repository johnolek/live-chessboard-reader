import { boardness, CONFIDENCE_FLOOR, extractTiles, findBlurredBoardCandidates, probsToPlacement, recognizeGray, rgbaToGray, type BoardCorners, type GrayImage, type RecognitionResult } from "@scoriiu/fenshot";
import { findHighlightedTiles } from "./last_move";

export interface ScreenFrame {
  rgba: Uint8ClampedArray;
  width: number;
  height: number;
}

/** Runs fenshot's tile model on 64 tiles of 32x32 pixels and returns 13 probabilities per tile. */
export type TileClassifier = (tiles: Float32Array) => Promise<Float32Array>;

export interface BoardRead {
  /** Board box in the shrunk frame `readBoards` looked at */
  corners: BoardCorners;
  /** FEN piece placement read with the image's bottom as White's side */
  placement: string;
  reliable: boolean;
  /** The weakest square's confidence, 0 to 1 */
  confidence: number;
  /** Tiles tinted as the last move, numbered rank * 8 + file with a1 at the image's bottom left */
  highlightedTiles: number[];
}

type BoxClassifier = (corners: BoardCorners) => Promise<RecognitionResult>;

interface BoardScan {
  corners: BoardCorners;
  placement: string;
  reliable: boolean;
  minConfidence: number;
}

// fenshot's own recognize() shrinks screenshots to this size before it looks for a board
const MAX_FRAME_DIMENSION = 1600;
// A dense book page holds up to 12 diagrams. Measured on a page of six: each board found added 80 to 600 ms to a search.
const MAX_BOARDS = 12;
// fenshot's own masking value: flat mid-grey leaves no gradients to find
const MASK_GRAY = 128;
// Measured on the test screens: boxes on a board scored 0.86 to 0.99, boxes half a square
// or more off a board, or on a screen with no board, 0.21 or less
const MIN_REREAD_BOARDNESS = 0.5;
// Measured on the test screen: re-encoding it as a JPEG at quality 60 moved a square by 0.0043 at most,
// while squares with different contents differ by 0.083 or more in 95% of pairs
const UNCHANGED_TILE_DIFFERENCE = 0.02;
const TILE_PIXELS = 1024;
// Measured on the test screens: scrolling a board by one pixel changed 13 to 34 squares.
// A move changes at most 8: four for castling and the highlighted squares.
const MOVED_BOARD_SQUARES = 12;

/**
 * Up to MAX_BOARDS boards. Each board found is greyed out before the next search.
 * @param exclude boxes, in the shrunk frame, to grey out before searching
 */
export async function readBoards(frame: ScreenFrame, classify: TileClassifier, exclude: BoardCorners[] = []): Promise<BoardRead[]> {
  const shrunk = shrinkFrame(frame);
  const classifyBox = fullFrameBoxClassifier(frame, frame.width / shrunk.width, classify);
  let gray = exclude.reduce(maskBoard, rgbaToGray(shrunk.rgba, shrunk.width, shrunk.height));
  const reads: BoardRead[] = [];
  while (reads.length < MAX_BOARDS) {
    const scan = await scanBoard(gray, classifyBox);
    if (!scan) break;

    const highlightedTiles = findHighlightedTiles(shrunk, scan.corners);
    reads.push({ corners: scan.corners, placement: scan.placement, reliable: scan.reliable, confidence: scan.minConfidence, highlightedTiles });
    gray = maskBoard(gray, scan.corners);
  }
  return reads;
}

/** Re-reads a board at a box found earlier without searching, and skips the tile model while its squares look the same */
export class BoardRereader {
  #classified: { corners: BoardCorners; tiles: Float32Array; result: RecognitionResult } | null = null;

  /** @returns null when the box no longer holds a board, or the board in it moved or was replaced */
  async reread(frame: ScreenFrame, corners: BoardCorners, classify: TileClassifier): Promise<BoardRead | null> {
    const shrunk = shrinkFrame(frame);
    const gray = rgbaToGray(shrunk.rgba, shrunk.width, shrunk.height);
    if (boardness(gray, corners) < MIN_REREAD_BOARDNESS) return null;

    const fullGray = shrunk === frame ? gray : rgbaToGray(frame.rgba, frame.width, frame.height);
    const tiles = extractTiles(fullGray, scaleCorners(corners, frame.width / shrunk.width));
    if (this.#boardMoved(corners, tiles)) {
      this.#classified = null;
      return null;
    }

    const result = await this.#classify(corners, tiles, classify);
    if (!hasOneKingEach(result.placement)) return null;

    const highlightedTiles = findHighlightedTiles(shrunk, corners);
    const reliable = result.minConfidence >= CONFIDENCE_FLOOR;
    return { corners, placement: result.placement, reliable, confidence: result.minConfidence, highlightedTiles };
  }

  /** A box that slid even slightly off its board reads wrong pieces with the board check still passing */
  #boardMoved(corners: BoardCorners, tiles: Float32Array): boolean {
    const last = this.#classified;
    if (!last || !sameCorners(last.corners, corners)) return false;

    return changedSquares(last.tiles, tiles) >= MOVED_BOARD_SQUARES;
  }

  /** The reference tiles stay those of the last classified read. A slow change still adds up past the threshold. */
  async #classify(corners: BoardCorners, tiles: Float32Array, classify: TileClassifier): Promise<RecognitionResult> {
    const last = this.#classified;
    if (last && sameCorners(last.corners, corners) && changedSquares(last.tiles, tiles) === 0) return last.result;

    const probabilities = await classify(tiles);
    const result = probsToPlacement(probabilities);
    this.#classified = { corners, tiles, result };
    return result;
  }
}

/** How much shrinkFrame scales a frame of this size, 1 for none */
export function shrinkScale(width: number, height: number): number {
  return Math.min(1, MAX_FRAME_DIMENSION / Math.max(width, height));
}

export function scaleCorners(corners: BoardCorners, factor: number): BoardCorners {
  return { x0: corners.x0 * factor, y0: corners.y0 * factor, x1: corners.x1 * factor, y1: corners.y1 * factor };
}

export function shrinkFrame(frame: ScreenFrame): ScreenFrame {
  const scale = shrinkScale(frame.width, frame.height);
  if (scale === 1) return frame;

  const width = Math.round(frame.width * scale);
  const height = Math.round(frame.height * scale);
  const source = new Uint32Array(frame.rgba.buffer, frame.rgba.byteOffset, frame.width * frame.height);
  const shrunk = new Uint32Array(width * height);
  for (let y = 0; y < height; y++) {
    const sourceRow = Math.min(frame.height - 1, Math.floor(y / scale));
    for (let x = 0; x < width; x++) {
      const sourceColumn = Math.min(frame.width - 1, Math.floor(x / scale));
      shrunk[y * width + x] = source[sourceRow * frame.width + sourceColumn];
    }
  }
  return { rgba: new Uint8ClampedArray(shrunk.buffer), width, height };
}

async function scanBoard(gray: GrayImage, classifyBox: BoxClassifier): Promise<BoardScan | null> {
  const scan = await recognizeGray(gray, classifyBox);
  if (scan?.plausible) return scan;

  return scanSecondLook(gray, classifyBox);
}

// fenshot ranks candidate boxes by confidence alone
// Every tile of a box one square off still holds part of a real piece
async function scanSecondLook(gray: GrayImage, classifyBox: BoxClassifier): Promise<BoardScan | null> {
  let best: { scan: BoardScan; boardness: number } | null = null;
  for (const corners of findBlurredBoardCandidates(gray)) {
    const result = await classifyBox(corners);
    if (!hasOneKingEach(result.placement)) continue;

    const score = boardness(gray, corners);
    if (best && best.boardness >= score) continue;

    const scan = { corners, placement: result.placement, reliable: result.minConfidence >= CONFIDENCE_FLOOR, minConfidence: result.minConfidence };
    best = { scan, boardness: score };
  }
  return best?.scan ?? null;
}

function maskBoard(gray: GrayImage, corners: BoardCorners): GrayImage {
  const data = Float32Array.from(gray.data);
  const left = Math.max(0, Math.floor(corners.x0));
  const right = Math.min(gray.width, Math.ceil(corners.x1));
  const top = Math.max(0, Math.floor(corners.y0));
  const bottom = Math.min(gray.height, Math.ceil(corners.y1));
  for (let y = top; y < bottom; y++) {
    data.fill(MASK_GRAY, y * gray.width + left, y * gray.width + right);
  }
  return { data, width: gray.width, height: gray.height };
}

function sameCorners(a: BoardCorners, b: BoardCorners): boolean {
  return a.x0 === b.x0 && a.y0 === b.y0 && a.x1 === b.x1 && a.y1 === b.y1;
}

/** Squares whose mean difference reaches UNCHANGED_TILE_DIFFERENCE */
function changedSquares(a: Float32Array, b: Float32Array): number {
  let changed = 0;
  for (let tile = 0; tile < 64; tile++) {
    let difference = 0;
    for (let pixel = tile * TILE_PIXELS; pixel < (tile + 1) * TILE_PIXELS; pixel++) difference += Math.abs(a[pixel] - b[pixel]);
    if (difference / TILE_PIXELS >= UNCHANGED_TILE_DIFFERENCE) changed++;
  }
  return changed;
}

function hasOneKingEach(placement: string): boolean {
  const whiteKings = placement.split("K").length - 1;
  const blackKings = placement.split("k").length - 1;
  return whiteKings === 1 && blackKings === 1;
}

/**
 * Boxes are found in the shrunk frame but their tiles are cut from the full one.
 * Measured on a 1728-point Retina screen: merida boards read right down to 120 points
 * wide this way, against 240 points from the shrunk frame.
 */
function fullFrameBoxClassifier(frame: ScreenFrame, shrunkToFull: number, classify: TileClassifier): BoxClassifier {
  let fullGray: GrayImage | null = null;
  return async (corners) => {
    fullGray ??= rgbaToGray(frame.rgba, frame.width, frame.height);
    const tiles = extractTiles(fullGray, scaleCorners(corners, shrunkToFull));
    const probabilities = await classify(tiles);
    return probsToPlacement(probabilities);
  };
}
