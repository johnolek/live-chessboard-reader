import type { BoardCorners } from "@scoriiu/fenshot";
import type { PixelRect } from "../../core/board_crop";
import type { BoardRead } from "../../core/board_reader";
import type { RecognitionReply, RecognitionRequest } from "./recognition_messages";

type Pending = { resolve: (read: BoardRead | null) => void; reject: (error: Error) => void };

/** Runs board recognition in a worker, off the panel's main thread */
export class Recognizer {
  #worker = new Worker(new URL("./recognition.worker.ts", import.meta.url), { type: "module" });
  #pending = new Map<number, Pending>();
  #nextId = 1;

  constructor() {
    this.#worker.onmessage = (event: MessageEvent<RecognitionReply>) => this.#settle(event.data);
  }

  /** @param panel the panel's rectangle in the bitmap's pixels, or null */
  search(bitmap: ImageBitmap, panel: PixelRect | null): Promise<BoardRead | null> {
    return this.#send({ id: this.#nextId++, kind: "search", bitmap, panel });
  }

  /**
   * @param bitmap only `crop` of a frame of frameWidth by frameHeight pixels
   * @param corners the board's box in the whole shrunk frame
   */
  reread(bitmap: ImageBitmap, panel: PixelRect | null, crop: PixelRect, frameWidth: number, frameHeight: number, corners: BoardCorners): Promise<BoardRead | null> {
    return this.#send({ id: this.#nextId++, kind: "reread", bitmap, panel, crop, frameWidth, frameHeight, corners });
  }

  #send(request: RecognitionRequest): Promise<BoardRead | null> {
    return new Promise((resolve, reject) => {
      this.#pending.set(request.id, { resolve, reject });
      this.#worker.postMessage(request, [request.bitmap]);
    });
  }

  #settle(reply: RecognitionReply): void {
    const pending = this.#pending.get(reply.id);
    if (!pending) return;

    this.#pending.delete(reply.id);
    if ("error" in reply) pending.reject(new Error(reply.error));
    else pending.resolve(reply.read);
  }
}
