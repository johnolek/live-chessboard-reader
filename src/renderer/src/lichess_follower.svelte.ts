import { GameRecord } from "../../core/game_record";

/** Sends the followed boards' games to the panel's Lichess broadcast round */
export class LichessFollower {
  followedIds = $state<number[]>([]);
  pushFailed = $state(false);
  roundUrl = $state<string | null>(null);
  /** Placements sent so far, used to hide boards that mirror a followed game */
  sentPlacements = $state<string[]>([]);
  #games = new Map<number, GameRecord>();
  #pushing = false;
  #pushAgain = false;
  #lastPushedPgn = "";

  isFollowing(boardId: number): boolean {
    return this.followedIds.includes(boardId);
  }

  follow(boardId: number, fen: string): void {
    this.#games.set(boardId, new GameRecord(fen));
    this.followedIds = [...this.followedIds, boardId];
    this.#push();
  }

  unfollow(boardId: number): void {
    this.#games.delete(boardId);
    this.followedIds = this.followedIds.filter((id) => id !== boardId);
    this.#push();
  }

  record(boardId: number, fen: string): void {
    const game = this.#games.get(boardId);
    if (!game) return;

    game.record(fen);
    this.#push();
  }

  forgetBoardsExcept(boardIds: number[]): void {
    for (const boardId of this.followedIds) {
      if (!boardIds.includes(boardId)) this.unfollow(boardId);
    }
  }

  /** One push at a time. A change made during a push is sent right after it. */
  async #push(): Promise<void> {
    this.sentPlacements = [...this.#games.values()].flatMap((game) => game.placements());
    if (this.#pushing) {
      this.#pushAgain = true;
      return;
    }

    const pgn = this.#pgn();
    if (pgn === "" || pgn === this.#lastPushedPgn) return;

    this.#pushing = true;
    try {
      await window.chessboardReader.pushToLichess(pgn);
      this.#lastPushedPgn = pgn;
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

  #pgn(): string {
    const games = [...this.#games.entries()].map(([boardId, game]) => game.pgn(`Board ${boardId}`));
    return games.join("\n\n");
  }
}
