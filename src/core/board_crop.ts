import type { BoardCorners } from "@scoriiu/fenshot";
import { scaleCorners, shrinkScale } from "./board_reader";

export interface PixelRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

// A fraction of the board's width added on each side of the crop
const CROP_MARGIN = 0.1;

/**
 * The part of a frame to re-read for a board: its box plus a margin, in frame pixels.
 * @param corners the board's box in the shrunk frame, as readBoards reports it
 */
export function boardCrop(corners: BoardCorners, frameWidth: number, frameHeight: number): PixelRect {
  const box = scaleCorners(corners, 1 / shrinkScale(frameWidth, frameHeight));
  const margin = (box.x1 - box.x0) * CROP_MARGIN;
  const x = Math.max(0, Math.floor(box.x0 - margin));
  const y = Math.max(0, Math.floor(box.y0 - margin));
  const right = Math.min(frameWidth, Math.ceil(box.x1 + margin));
  const bottom = Math.min(frameHeight, Math.ceil(box.y1 + margin));
  return { x, y, width: right - x, height: bottom - y };
}

/** The board's box as the crop's own read sees it, shrunk the way shrinkFrame shrinks the crop */
export function cornersInCrop(corners: BoardCorners, frameWidth: number, frameHeight: number, crop: PixelRect): BoardCorners {
  const box = scaleCorners(corners, 1 / shrinkScale(frameWidth, frameHeight));
  const moved = { x0: box.x0 - crop.x, y0: box.y0 - crop.y, x1: box.x1 - crop.x, y1: box.y1 - crop.y };
  return scaleCorners(moved, shrinkScale(crop.width, crop.height));
}
