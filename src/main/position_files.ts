import { mkdirSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { PositionFile } from "../core/position_file";
import { positionFolder } from "./settings";

export function writePositionFiles(position: PositionFile): void {
  const folder = positionFolder();
  mkdirSync(folder, { recursive: true });
  replaceFile(join(folder, "position.json"), `${JSON.stringify(position, null, 2)}\n`);
  replaceFile(join(folder, "position.fen"), position.fen ? `${position.fen}\n` : "");
}

/** A rename swaps the file in one step. A reader sees the old file or the new one, never part of one. */
function replaceFile(path: string, contents: string): void {
  const temporary = `${path}.tmp`;
  writeFileSync(temporary, contents);
  renameSync(temporary, path);
}
