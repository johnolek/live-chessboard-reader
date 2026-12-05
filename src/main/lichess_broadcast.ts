import { lichessToken, lichessTourId, saveLichessTourId } from "./settings";

const LICHESS_URL = "https://lichess.org";
const BROADCAST_NAME = "Live Chessboard Reader";
const NOT_FOUND = 404;

interface BroadcastRound {
  id: string;
  url: string;
}

/** Lichess's new-token page with this app's permission ticked and its name filled in */
export function tokenCreationUrl(): string {
  const query = new URLSearchParams({ "scopes[]": "study:write", description: BROADCAST_NAME });
  return `${LICHESS_URL}/account/oauth/token/create?${query}`;
}

class LichessError extends Error {
  constructor(
    readonly status: number,
    body: string,
  ) {
    super(`Lichess answered ${status}: ${body.slice(0, 200)}`);
  }
}

/** One private broadcast per Lichess account, and one round per app session holding a single game */
export class LichessBroadcast {
  #round: BroadcastRound | null = null;

  get roundUrl(): string | null {
    return this.#round?.url ?? null;
  }

  async push(pgn: string): Promise<void> {
    const token = await lichessToken();
    if (!token) throw new Error("No Lichess token");

    this.#round ??= await this.#createRound(token);
    await post(token, `/api/broadcast/round/${this.#round.id}/push`, pgn);
  }

  async #createRound(token: string): Promise<BroadcastRound> {
    const tourId = lichessTourId() ?? (await createTour(token));
    try {
      return await createRound(token, tourId);
    } catch (error) {
      // The broadcast was deleted on Lichess since its id was saved
      if (!(error instanceof LichessError) || error.status !== NOT_FOUND) throw error;

      const newTourId = await createTour(token);
      return createRound(token, newTourId);
    }
  }
}

async function createTour(token: string): Promise<string> {
  const form = new URLSearchParams({ name: BROADCAST_NAME, visibility: "private" });
  const response = (await post(token, "/broadcast/new", form)) as { tour: { id: string } };
  saveLichessTourId(response.tour.id);
  return response.tour.id;
}

async function createRound(token: string, tourId: string): Promise<BroadcastRound> {
  const name = new Date().toLocaleString();
  const form = new URLSearchParams({ name, syncSource: "push" });
  const response = (await post(token, `/broadcast/${tourId}/new`, form)) as { round: BroadcastRound };
  return { id: response.round.id, url: response.round.url };
}

async function post(token: string, path: string, body: URLSearchParams | string): Promise<unknown> {
  const response = await fetch(`${LICHESS_URL}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
    body,
  });
  if (!response.ok) throw new LichessError(response.status, await response.text());

  return response.json();
}
