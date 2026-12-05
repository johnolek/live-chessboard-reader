import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as ort from "onnxruntime-node";
import { PNG } from "pngjs";
import type { ScreenFrame, TileClassifier } from "../../src/core/board_reader";

const FIXTURES_DIRECTORY = join(import.meta.dirname, "../fixtures");
const MODEL_PATH = join(import.meta.dirname, "../../node_modules/@scoriiu/fenshot/model/chess-tiles-v2.onnx");

export function loadScreen(name: string): ScreenFrame {
  const png = PNG.sync.read(readFileSync(join(FIXTURES_DIRECTORY, `${name}.png`)));
  return { rgba: new Uint8ClampedArray(png.data), width: png.width, height: png.height };
}

export async function loadTileClassifier(): Promise<TileClassifier> {
  const session = await ort.InferenceSession.create(MODEL_PATH);
  return async (tiles) => {
    const outputs = await session.run({ tiles: new ort.Tensor("float32", tiles, [64, 1024]) });
    return outputs["probs"].data as Float32Array;
  };
}
