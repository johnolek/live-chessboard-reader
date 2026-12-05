import type { BoardCorners } from "@scoriiu/fenshot";
import type { PixelRect } from "../../core/board_crop";
import type { BoardRead } from "../../core/board_reader";

interface FrameImage {
  id: number;
  bitmap: ImageBitmap;
  /** The panel's own rectangle in the bitmap's pixels, painted over before reading, or null */
  panel: PixelRect | null;
}

export interface SearchRequest extends FrameImage {
  kind: "search";
  /** Boxes in the shrunk frame to leave out of the search */
  exclude: BoardCorners[];
}

/** The bitmap holds only `crop`, a part of a frame of frameWidth by frameHeight pixels */
export interface RereadRequest extends FrameImage {
  kind: "reread";
  crop: PixelRect;
  frameWidth: number;
  frameHeight: number;
  /** The board's box in the whole shrunk frame, as readBoards reported it */
  corners: BoardCorners;
}

export type RecognitionRequest = SearchRequest | RereadRequest;

export type RecognitionReply = { id: number; reads: BoardRead[] } | { id: number; error: string };
