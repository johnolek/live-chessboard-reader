import { cornersInCrop, type PixelRect } from "../../core/board_crop";
import { BoardRereader, readBoards, type BoardRead, type ScreenFrame } from "../../core/board_reader";
import type { RecognitionReply, RecognitionRequest } from "./recognition_messages";
import { loadTileClassifier } from "./tile_classifier";

const classifierLoaded = loadTileClassifier();
const rereader = new BoardRereader();
let canvas: OffscreenCanvas | null = null;

self.onmessage = async (event: MessageEvent<RecognitionRequest>) => {
  const request = event.data;
  let reply: RecognitionReply;
  try {
    reply = { id: request.id, reads: await recognize(request) };
  } catch (error) {
    reply = { id: request.id, error: String(error) };
  }
  self.postMessage(reply);
};

async function recognize(request: RecognitionRequest): Promise<BoardRead[]> {
  const classify = await classifierLoaded;
  const frame = frameOf(request.bitmap, request.panel);
  if (request.kind === "search") return readBoards(frame, classify, request.exclude);

  const corners = cornersInCrop(request.corners, request.frameWidth, request.frameHeight, request.crop);
  const read = await rereader.reread(frame, corners, classify);
  return read ? [{ ...read, corners: request.corners }] : [];
}

/** The panel is painted grey so its board preview is never read */
function frameOf(bitmap: ImageBitmap, panel: PixelRect | null): ScreenFrame {
  const width = bitmap.width;
  const height = bitmap.height;
  if (canvas?.width !== width || canvas.height !== height) canvas = new OffscreenCanvas(width, height);

  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  if (panel) {
    context.fillStyle = "rgb(128 128 128)";
    context.fillRect(panel.x, panel.y, panel.width, panel.height);
  }
  const image = context.getImageData(0, 0, width, height);
  return { rgba: image.data, width, height };
}
