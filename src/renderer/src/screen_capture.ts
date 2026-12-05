import type { CaptureArea } from "../../preload";
import type { ScreenFrame } from "../../core/board_reader";

// Window shadows reach past the panel's bounds
const PANEL_SHADOW_POINTS = 24;

export class ScreenCapture {
  #video: HTMLVideoElement | null = null;
  #canvas: OffscreenCanvas | null = null;

  /** Main's display media handler answers with the display under the panel */
  async start(): Promise<void> {
    const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
    const video = document.createElement("video");
    video.muted = true;
    video.srcObject = stream;
    await video.play();
    this.#video = video;
  }

  stop(): void {
    const stream = this.#video?.srcObject as MediaStream | undefined;
    stream?.getTracks().forEach((track) => track.stop());
    this.#video = null;
  }

  async grab(): Promise<ScreenFrame> {
    const video = this.#video;
    if (!video) throw new Error("Screen capture has not started");

    const area = await window.chessboardReader.captureArea();
    const width = video.videoWidth;
    const height = video.videoHeight;
    const context = this.#context(width, height);
    const pixelsPerPoint = width / area.display.width;
    context.drawImage(video, 0, 0);
    paintOverPanel(context, area, pixelsPerPoint);
    const crop = cropRectangle(area, pixelsPerPoint, width, height);
    const image = context.getImageData(crop.x, crop.y, crop.width, crop.height);
    return { rgba: image.data, width: crop.width, height: crop.height };
  }

  #context(width: number, height: number): OffscreenCanvasRenderingContext2D {
    if (this.#canvas?.width !== width || this.#canvas.height !== height) {
      this.#canvas = new OffscreenCanvas(width, height);
    }
    return this.#canvas.getContext("2d", { willReadFrequently: true })!;
  }
}

/** The region in frame pixels, kept inside the frame, or the whole frame without one */
function cropRectangle(area: CaptureArea, pixelsPerPoint: number, frameWidth: number, frameHeight: number) {
  if (!area.region) return { x: 0, y: 0, width: frameWidth, height: frameHeight };

  const x = Math.max(0, Math.round(area.region.x * pixelsPerPoint));
  const y = Math.max(0, Math.round(area.region.y * pixelsPerPoint));
  const width = Math.min(frameWidth - x, Math.round(area.region.width * pixelsPerPoint));
  const height = Math.min(frameHeight - y, Math.round(area.region.height * pixelsPerPoint));
  return { x, y, width, height };
}

function paintOverPanel(context: OffscreenCanvasRenderingContext2D, area: CaptureArea, pixelsPerPoint: number): void {
  const left = (area.panel.x - area.display.x - PANEL_SHADOW_POINTS) * pixelsPerPoint;
  const top = (area.panel.y - area.display.y - PANEL_SHADOW_POINTS) * pixelsPerPoint;
  const width = (area.panel.width + 2 * PANEL_SHADOW_POINTS) * pixelsPerPoint;
  const height = (area.panel.height + 2 * PANEL_SHADOW_POINTS) * pixelsPerPoint;
  context.fillStyle = "rgb(128 128 128)";
  context.fillRect(left, top, width, height);
}
