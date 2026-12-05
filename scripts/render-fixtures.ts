// Renders the screenshots in test/fixtures from lila's board and piece images
// Usage: npx tsx scripts/render-fixtures.ts <lila checkout> <chrome-headless-shell>
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Chess, type Square } from "chess.js";

interface BoardSpec {
  left: number;
  top: number;
  size: number;
  board: string;
  pieces: string;
  moves: string[];
  orientation: "white" | "black";
  lastMoveColor: string;
  /** Draws a video player's control bar across the bottom rank */
  videoControls?: boolean;
}

interface ScreenSpec {
  name: string;
  boards: BoardSpec[];
}

const LICHESS_LAST_MOVE = "rgb(155 199 0 / 0.41)";
const LICHESS_GREEN_LAST_MOVE = "rgb(0 155 199 / 0.41)";
const SCREEN_WIDTH = 1512;
const SCREEN_HEIGHT = 982;
const DEVICE_SCALE_FACTOR = 2;

const screens: ScreenSpec[] = [
  {
    name: "italian-brown-cburnett",
    boards: [{ left: 380, top: 120, size: 560, board: "brown.png", pieces: "cburnett", moves: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "c3", "Nf6", "d4"], orientation: "white", lastMoveColor: LICHESS_LAST_MOVE }],
  },
  {
    name: "qgd-green-merida-black-side",
    boards: [{ left: 120, top: 200, size: 480, board: "green.png", pieces: "merida", moves: ["d4", "d5", "c4", "e6", "Nc3", "Nf6", "Bg5", "Be7", "e3", "O-O", "Nf3", "h6", "Bh4", "b6", "cxd5", "Nxd5"], orientation: "black", lastMoveColor: LICHESS_GREEN_LAST_MOVE }],
  },
  {
    name: "en-passant-blue-chessnut",
    boards: [{ left: 700, top: 160, size: 520, board: "blue.png", pieces: "chessnut", moves: ["e4", "Nf6", "e5", "d5"], orientation: "white", lastMoveColor: LICHESS_LAST_MOVE }],
  },
  {
    name: "small-wood-pirouetti",
    boards: [{ left: 1200, top: 40, size: 240, board: "wood4.jpg", pieces: "pirouetti", moves: ["e4", "c5", "Nf3", "d6", "d4", "cxd4", "Nxd4", "Nf6", "Nc3", "a6"], orientation: "white", lastMoveColor: LICHESS_LAST_MOVE }],
  },
  {
    name: "two-boards",
    boards: [
      { left: 60, top: 140, size: 440, board: "maple.jpg", pieces: "fantasy", moves: ["e4", "e6", "d4", "d5", "Nc3", "Bb4"], orientation: "white", lastMoveColor: LICHESS_LAST_MOVE },
      { left: 860, top: 260, size: 360, board: "brown.png", pieces: "cburnett", moves: ["c4", "e5", "Nc3", "Nf6", "g3"], orientation: "white", lastMoveColor: LICHESS_LAST_MOVE },
    ],
  },
  {
    name: "tiny-green-merida",
    boards: [{ left: 900, top: 300, size: 140, board: "green.png", pieces: "merida", moves: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "c3", "Nf6", "d4"], orientation: "white", lastMoveColor: LICHESS_GREEN_LAST_MOVE }],
  },
  {
    name: "video-controls-green-cburnett",
    boards: [{ left: 500, top: 200, size: 480, board: "green.png", pieces: "cburnett", moves: ["d4", "Nf6", "c4", "e6", "Nc3", "Bb4", "e3", "O-O", "Bd3", "d5"], orientation: "white", lastMoveColor: LICHESS_GREEN_LAST_MOVE, videoControls: true }],
  },
  { name: "no-board", boards: [] },
];

function squareOffset(square: Square, spec: BoardSpec) {
  const file = square.charCodeAt(0) - 97;
  const rank = Number(square[1]) - 1;
  const column = spec.orientation === "white" ? file : 7 - file;
  const row = spec.orientation === "white" ? 7 - rank : rank;
  const tile = spec.size / 8;
  return { left: column * tile, top: row * tile };
}

function videoControlsHtml(size: number) {
  const bar = `<div style="position:absolute;left:12px;right:12px;top:10px;height:4px;background:rgb(255 255 255 / 0.4)"><div style="width:60%;height:100%;background:#f00"></div></div>`;
  const time = `<div style="position:absolute;left:12px;bottom:10px;color:#fff;font:13px system-ui">12:37 / 14:24</div>`;
  return `<div style="position:absolute;left:0;bottom:0;width:${size}px;height:${size / 8}px;background:linear-gradient(transparent, rgb(0 0 0 / 0.7))">${bar}${time}</div>`;
}

function boardHtml(spec: BoardSpec, lila: string) {
  const chess = new Chess();
  for (const move of spec.moves) chess.move(move);
  const history = chess.history({ verbose: true });
  const lastMove = history[history.length - 1];
  const tile = spec.size / 8;
  const highlights = [lastMove.from, lastMove.to].map((square) => {
    const { left, top } = squareOffset(square, spec);
    return `<div style="position:absolute;left:${left}px;top:${top}px;width:${tile}px;height:${tile}px;background:${spec.lastMoveColor}"></div>`;
  });
  const pieces = chess.board().flat().flatMap((piece) => {
    if (!piece) return [];
    const { left, top } = squareOffset(piece.square, spec);
    const image = `file://${lila}/public/piece/${spec.pieces}/${piece.color}${piece.type.toUpperCase()}.svg`;
    return [`<img src="${image}" style="position:absolute;left:${left}px;top:${top}px;width:${tile}px;height:${tile}px">`];
  });
  const background = `file://${lila}/public/images/board/${spec.board}`;
  const controls = spec.videoControls ? videoControlsHtml(spec.size) : "";
  return `<div style="position:absolute;left:${spec.left}px;top:${spec.top}px;width:${spec.size}px;height:${spec.size}px;background:url(${background});background-size:cover">${highlights.join("")}${pieces.join("")}${controls}</div>`;
}

function screenHtml(spec: ScreenSpec, lila: string) {
  const text = "<p>Opening study notes. The plan is to develop quickly and castle before opening the center.</p>".repeat(4);
  return `<!DOCTYPE html><html><body style="margin:0;width:${SCREEN_WIDTH}px;height:${SCREEN_HEIGHT}px;background:#1f2023;color:#ccc;font:16px system-ui;position:relative;overflow:hidden">
<div style="position:absolute;right:24px;bottom:24px;width:260px">${text}</div>
${spec.boards.map((board) => boardHtml(board, lila)).join("\n")}
</body></html>`;
}

const [lila, shell] = process.argv.slice(2).map((path) => resolve(path));
const workDirectory = mkdtempSync(join(tmpdir(), "live-chessboard-reader-fixtures-"));
for (const spec of screens) {
  const page = join(workDirectory, `${spec.name}.html`);
  writeFileSync(page, screenHtml(spec, lila));
  const output = resolve("test/fixtures", `${spec.name}.png`);
  execFileSync(shell, ["--headless", "--allow-file-access-from-files", `--screenshot=${output}`, `--window-size=${SCREEN_WIDTH},${SCREEN_HEIGHT}`, `--force-device-scale-factor=${DEVICE_SCALE_FACTOR}`, "--hide-scrollbars", `file://${page}`], { stdio: "ignore" });
  console.log(output);
}
