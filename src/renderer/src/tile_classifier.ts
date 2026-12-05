import modelUrl from "@scoriiu/fenshot/model/chess-tiles-v2.onnx?url";
import * as ort from "onnxruntime-web/wasm";
import wasmUrl from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";
import type { TileClassifier } from "../../core/board_reader";

export async function loadTileClassifier(): Promise<TileClassifier> {
  ort.env.wasm.wasmPaths = { wasm: wasmUrl };
  // Threads need cross-origin isolation. This page has none.
  ort.env.wasm.numThreads = 1;
  const session = await ort.InferenceSession.create(modelUrl, { executionProviders: ["wasm"] });
  return async (tiles) => {
    const outputs = await session.run({ tiles: new ort.Tensor("float32", tiles, [64, 1024]) });
    return outputs["probs"].data as Float32Array;
  };
}
