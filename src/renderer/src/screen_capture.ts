import type { PixelRect } from "../../core/board_crop";
import type { CaptureArea } from "../../preload";

// Window shadows reach past the panel's bounds
const PANEL_SHADOW_POINTS = 24;

export interface CaptureLayout {
  /** The part of the stream to read, in its pixels: the chosen region, or the whole display */
  area: PixelRect;
  /** The panel's rectangle relative to `area`, shadow included */
  panel: PixelRect;
  /** Stream pixels per display point */
  pixelsPerPoint: number;
}

export class ScreenCapture {
  #video: HTMLVideoElement | null = null;

  /**
   * Main's display media handler answers with the display under the panel.
   * @param onEnded called when the stream stops on its own
   */
  async start(onEnded: () => void): Promise<void> {
    const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
    for (const track of stream.getVideoTracks()) track.addEventListener("ended", onEnded);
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

  async layout(): Promise<CaptureLayout> {
    const video = this.#capturing();
    const captureArea = await window.chessboardReader.captureArea();
    const pixelsPerPoint = video.videoWidth / captureArea.display.width;
    const area = regionRectangle(captureArea, pixelsPerPoint, video.videoWidth, video.videoHeight);
    const panel = panelRectangle(captureArea, pixelsPerPoint, area);
    return { area, panel, pixelsPerPoint };
  }

  /** @param rect in the stream's pixels */
  grab(rect: PixelRect): Promise<ImageBitmap> {
    const video = this.#capturing();
    return createImageBitmap(video, rect.x, rect.y, rect.width, rect.height);
  }

  #capturing(): HTMLVideoElement {
    if (!this.#video) throw new Error("Screen capture has not started");

    return this.#video;
  }
}

/** The region in stream pixels, kept inside the stream, or the whole stream without one */
function regionRectangle(area: CaptureArea, pixelsPerPoint: number, streamWidth: number, streamHeight: number): PixelRect {
  if (!area.region) return { x: 0, y: 0, width: streamWidth, height: streamHeight };

  const x = Math.max(0, Math.round(area.region.x * pixelsPerPoint));
  const y = Math.max(0, Math.round(area.region.y * pixelsPerPoint));
  const width = Math.min(streamWidth - x, Math.round(area.region.width * pixelsPerPoint));
  const height = Math.min(streamHeight - y, Math.round(area.region.height * pixelsPerPoint));
  return { x, y, width, height };
}

function panelRectangle(area: CaptureArea, pixelsPerPoint: number, readArea: PixelRect): PixelRect {
  return {
    x: (area.panel.x - area.display.x - PANEL_SHADOW_POINTS) * pixelsPerPoint - readArea.x,
    y: (area.panel.y - area.display.y - PANEL_SHADOW_POINTS) * pixelsPerPoint - readArea.y,
    width: (area.panel.width + 2 * PANEL_SHADOW_POINTS) * pixelsPerPoint,
    height: (area.panel.height + 2 * PANEL_SHADOW_POINTS) * pixelsPerPoint,
  };
}
