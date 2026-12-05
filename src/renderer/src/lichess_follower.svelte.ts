import { positionPgn } from "../../core/position_pgn";

const GAME_NAME = "Board";
// A Lichess tab on screen can lag a few positions behind
const MIRROR_MEMORY = 10;

/**
 * Keeps the broadcast round's one game showing the position on screen.
 * Each update replaces the game's starting position, which Lichess does in place for a game with no moves.
 */
export class LichessFollower {
  following = $state(false);
  pushFailed = $state(false);
  roundUrl = $state<string | null>(null);
  /** Recently sent placements, used to hide a board that mirrors them */
  sentPlacements = $state<string[]>([]);
  #fen: string | null = null;
  #pushing = false;
  #pushAgain = false;
  #lastPushedFen: string | null = null;

  follow(fen: string): void {
    this.following = true;
    this.record(fen);
  }

  unfollow(): void {
    this.following = false;
    this.#fen = null;
    this.sentPlacements = [];
  }

  record(fen: string): void {
    if (!this.following) return;

    this.#fen = fen;
    this.#push();
  }

  isMirror(placement: string): boolean {
    return this.following && this.sentPlacements.includes(placement);
  }

  /** One push at a time. A change made during a push is sent right after it. */
  async #push(): Promise<void> {
    const fen = this.#fen;
    if (!fen) return;

    this.#rememberSent(fen);
    if (this.#pushing) {
      this.#pushAgain = true;
      return;
    }
    if (fen === this.#lastPushedFen) return;

    this.#pushing = true;
    try {
      await window.chessboardReader.pushToLichess(positionPgn(fen, GAME_NAME));
      this.#lastPushedFen = fen;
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

  #rememberSent(fen: string): void {
    const placement = fen.split(" ")[0];
    const others = this.sentPlacements.filter((sent) => sent !== placement);
    this.sentPlacements = [...others, placement].slice(-MIRROR_MEMORY);
  }
}
