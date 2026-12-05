import { GameRecord } from "../../core/game_record";

const GAME_NAME = "Board";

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

  follow(boardId: number, fen: string): void {
    this.following = true;
    this.#startGame(boardId, fen);
    this.#push();
  }

  unfollow(): void {
    this.following = false;
    this.#game = null;
    this.#boardId = null;
    this.sentPlacements = [];
  }

  /** A board that replaced the followed one starts a new game */
  record(boardId: number, fen: string): void {
    if (!this.following) return;

    if (boardId === this.#boardId) {
      this.#game?.record(fen);
    } else {
      this.#startGame(boardId, fen);
    }
    this.#push();
  }

  isMirror(placement: string): boolean {
    return this.following && this.sentPlacements.includes(placement);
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
    this.#pushing = true;
    try {
      await window.chessboardReader.pushToLichess(pgn, startFen !== this.#pushedStartFen);
      this.#lastPushedPgn = pgn;
      this.#pushedStartFen = startFen;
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
