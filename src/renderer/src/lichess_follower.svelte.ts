import { GameRecord } from "../../core/game_record";

const GAME_NAME = "Board";
// A misread or a flipped orientation is gone within a read or two. A cut in the video lasts.
const RESTART_AFTER_MS = 2000;

/** Sends the panel's board to its Lichess broadcast round as the round's one game */
export class LichessFollower {
  following = $state(false);
  pushFailed = $state(false);
  roundUrl = $state<string | null>(null);
  /** Placements of the game sent so far, used to hide a board that mirrors it */
  sentPlacements = $state<string[]>([]);
  #game: GameRecord | null = null;
  #boardId: number | null = null;
  #pushing = false;
  #pushAgain = false;
  #lastPushedPgn = "";
  #pushedStartFen: string | null = null;
  #pushedMoves = false;
  #restartTimer: ReturnType<typeof setTimeout> | undefined;
  /** The latest position the game cannot continue to, while a restart waits */
  #restartFen: string | null = null;

  follow(boardId: number, fen: string): void {
    this.following = true;
    this.#startGame(boardId, fen);
    this.#push();
  }

  unfollow(): void {
    this.#cancelRestart();
    this.following = false;
    this.#game = null;
    this.#boardId = null;
    this.sentPlacements = [];
  }

  /**
   * A board that replaced the followed one starts a new game. Positions the game cannot continue to
   * start one only once they have kept coming for RESTART_AFTER_MS, from the latest of them.
   */
  record(boardId: number, fen: string): void {
    if (!this.following) return;

    const game = this.#game;
    if (boardId !== this.#boardId || !game) {
      this.#cancelRestart();
      this.#startGame(boardId, fen);
    } else if (game.canRecord(fen)) {
      this.#cancelRestart();
      game.record(fen);
    } else {
      this.#restartLater(fen);
      return;
    }
    this.#push();
  }

  isMirror(placement: string): boolean {
    return this.following && this.sentPlacements.includes(placement);
  }

  #restartLater(fen: string): void {
    const waiting = this.#restartFen !== null;
    this.#restartFen = fen;
    if (waiting) return;

    this.#restartTimer = setTimeout(() => this.#restart(), RESTART_AFTER_MS);
  }

  #restart(): void {
    const fen = this.#restartFen;
    const boardId = this.#boardId;
    this.#restartFen = null;
    if (fen === null || boardId === null) return;

    this.#startGame(boardId, fen);
    this.#push();
  }

  #cancelRestart(): void {
    clearTimeout(this.#restartTimer);
    this.#restartFen = null;
  }

  #startGame(boardId: number, fen: string): void {
    this.#boardId = boardId;
    this.#game = new GameRecord(fen);
  }

  /** One push at a time. A change made during a push is sent right after it. */
  async #push(): Promise<void> {
    const game = this.#game;
    if (!game) return;

    this.sentPlacements = game.placements();
    if (this.#pushing) {
      this.#pushAgain = true;
      return;
    }

    const pgn = game.pgn(GAME_NAME);
    if (pgn === this.#lastPushedPgn) return;

    const startFen = game.startFen();
    // Lichess replaces the starting position of a game with no moves by itself
    const resetFirst = this.#pushedMoves && startFen !== this.#pushedStartFen;
    this.#pushing = true;
    try {
      await window.chessboardReader.pushToLichess(pgn, resetFirst);
      this.#lastPushedPgn = pgn;
      this.#pushedStartFen = startFen;
      this.#pushedMoves = game.moveCount() > 0;
      this.pushFailed = false;
      this.roundUrl = await window.chessboardReader.lichessRoundUrl();
    } catch {
      this.pushFailed = true;
    } finally {
      this.#pushing = false;
    }

    if (!this.#pushAgain) return;

    this.#pushAgain = false;
    await this.#push();
  }
}
