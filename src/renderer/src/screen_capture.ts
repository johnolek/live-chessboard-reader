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
    context.drawImage(video, 0, 0);
    paintOverPanel(context, area, width / area.display.width);
    const image = context.getImageData(0, 0, width, height);
    return { rgba: image.data, width, height };
  }

  #context(width: number, height: number): OffscreenCanvasRenderingContext2D {
    if (this.#canvas?.width !== width || this.#canvas.height !== height) {
      this.#canvas = new OffscreenCanvas(width, height);
    }
    return this.#canvas.getContext("2d", { willReadFrequently: true })!;
  }
}

function paintOverPanel(context: OffscreenCanvasRenderingContext2D, area: CaptureArea, pixelsPerPoint: number): void {
  const left = (area.panel.x - area.display.x - PANEL_SHADOW_POINTS) * pixelsPerPoint;
  const top = (area.panel.y - area.display.y - PANEL_SHADOW_POINTS) * pixelsPerPoint;
  const width = (area.panel.width + 2 * PANEL_SHADOW_POINTS) * pixelsPerPoint;
  const height = (area.panel.height + 2 * PANEL_SHADOW_POINTS) * pixelsPerPoint;
  context.fillStyle = "rgb(128 128 128)";
  context.fillRect(left, top, width, height);
}
