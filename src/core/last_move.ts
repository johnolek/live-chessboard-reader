import type { BoardCorners } from "@scoriiu/fenshot";
import type { ScreenFrame } from "./board_reader";

type Color = [number, number, number];

// On the test screens last-move tints scored 41 to 109 and plain squares 25 or less,
// except the corners of the maple theme and squares under video controls
const HIGHLIGHT_COLOR_DISTANCE = 27;
// Pieces rarely reach a square's corners
const CORNER_INSET = 0.12;
const CORNER_PATCH = 0.1;

/** Tiles whose color differs from the other squares of the same shade */
export function findHighlightedTiles(frame: ScreenFrame, corners: BoardCorners): number[] {
  const cornerColors = tileCornerColors(frame, corners);
  const shadeColors = [shadeColor(cornerColors, 0), shadeColor(cornerColors, 1)];
  return cornerColors.flatMap((colors, tile) => (tileDistance(colors, shadeColors[shadeOf(tile)]) > HIGHLIGHT_COLOR_DISTANCE ? [tile] : []));
}

// A tint covers all four corners. A piece or a coordinate label covers one or two.
function tileDistance(cornerColors: Color[], shadeColor: Color): number {
  return Math.min(...cornerColors.map((color) => colorDistance(color, shadeColor)));
}

function shadeColor(cornerColors: Color[][], shade: number): Color {
  const colors = cornerColors.flatMap((colors, tile) => (shadeOf(tile) === shade ? colors : []));
  return [median(colors.map((color) => color[0])), median(colors.map((color) => color[1])), median(colors.map((color) => color[2]))];
}

function shadeOf(tile: number): number {
  return ((tile % 8) + Math.floor(tile / 8)) % 2;
}

/** Largest difference on any one channel */
function colorDistance(a: Color, b: Color): number {
  return Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));
}

function tileCornerColors(frame: ScreenFrame, corners: BoardCorners): Color[][] {
  const tileSize = (corners.x1 - corners.x0) / 8;
  const near = tileSize * CORNER_INSET;
  const far = tileSize * (1 - CORNER_INSET - CORNER_PATCH);
  const patch = Math.max(1, tileSize * CORNER_PATCH);
  const colors: Color[][] = [];
  for (let tile = 0; tile < 64; tile++) {
    const left = corners.x0 + (tile % 8) * tileSize;
    const top = corners.y1 - (Math.floor(tile / 8) + 1) * tileSize;
    colors.push([
      patchColor(frame, left + near, top + near, patch),
      patchColor(frame, left + far, top + near, patch),
      patchColor(frame, left + near, top + far, patch),
      patchColor(frame, left + far, top + far, patch),
    ]);
  }
  return colors;
}

function patchColor(frame: ScreenFrame, left: number, top: number, size: number): Color {
  const sum: Color = [0, 0, 0];
  let count = 0;
  for (let y = Math.floor(top); y < top + size; y++) {
    for (let x = Math.floor(left); x < left + size; x++) {
      if (x < 0 || y < 0 || x >= frame.width || y >= frame.height) continue;
      const offset = (y * frame.width + x) * 4;
      sum[0] += frame.rgba[offset];
      sum[1] += frame.rgba[offset + 1];
      sum[2] += frame.rgba[offset + 2];
      count++;
    }
  }
  return [sum[0] / count, sum[1] / count, sum[2] / count];
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length / 2;
  if (sorted.length % 2 === 1) return sorted[Math.floor(middle)];

  return (sorted[middle - 1] + sorted[middle]) / 2;
}
