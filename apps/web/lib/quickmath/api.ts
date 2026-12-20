import type { Attempt, RoundState, Score, Submission } from "./game";
import type { BoardData } from "./board";

/** Static NEXT_PUBLIC values are inlined at build time. Empty means not set up. */
export function getQuickMathEndpoint(): string {
  if (process.env.NEXT_PUBLIC_QUICKMATH_ENDPOINT) return process.env.NEXT_PUBLIC_QUICKMATH_ENDPOINT;
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  return projectId ? `https://asia-south1-${projectId}.cloudfunctions.net/quickMath` : "";
}

interface Reply { status: number; body: Record<string, unknown> }

/** Throws for anything worth retrying: no network, timeout, 429, 5xx, not JSON. */
async function call(query: string, init: RequestInit = {}, timeoutMs = 10000): Promise<Reply> {
  const endpoint = getQuickMathEndpoint();
  if (!endpoint) throw new Error("Quick maths endpoint is not configured");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${endpoint}${query}`, { ...init, credentials: "omit", cache: "no-store", signal: controller.signal });
    if (response.status === 429 || response.status >= 500) throw new Error(`Server replied ${response.status}`);
    return { status: response.status, body: await response.json() };
  } finally { clearTimeout(timer); }
}

const post = (body: object, headers: Record<string, string> = {}): RequestInit =>
  ({ method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });

export async function fetchRoundState(deviceId: string): Promise<RoundState> {
  const { status, body } = await call(`?action=state&deviceId=${encodeURIComponent(deviceId)}`);
  if (status !== 200) throw new Error(`State replied ${status}`);
  return body as unknown as RoundState;
}

export type StartReply =
  | { ok: true; attempt: Attempt }
  | { ok: false; error: string; status: string; score: number | null };

export async function startAttempt(name: string, deviceId: string): Promise<StartReply> {
  const { status, body } = await call("", post({ action: "start", name, deviceId }), 20000);
  if (status === 200 && Array.isArray(body.questions) && body.questions.length > 0) return { ok: true, attempt: body as unknown as Attempt };
  return { ok: false, error: String(body.error), status: String(body.status), score: typeof body.score === "number" ? body.score : null };
}

/** Null means the server refused the attempt for good. */
export async function submitAttempt({ attemptId, deviceId, answers, total }: Submission): Promise<Score | null> {
  const { status, body } = await call("", post({ action: "submit", attemptId, deviceId, answers }));
  if ((status === 200 || (status === 409 && body.error === "already_submitted")) && typeof body.score === "number") {
    return {
      score: body.score,
      attempted: typeof body.attempted === "number" ? body.attempted : null,
      total: typeof body.total === "number" ? body.total : total,
      late: body.late === true,
    };
  }
  return null;
}

export type JoinReply = { ok: true } | { ok: false; error: string };
export async function joinTournament(name: string, deviceId: string): Promise<JoinReply> {
  const { status, body } = await call("", post({ action: "join", name, deviceId }), 20000);
  return status === 200 ? { ok: true } : { ok: false, error: String(body.error) };
}

export class WrongKeyError extends Error {}

export type BoardAction = "newRound" | "open" | "close" | "newTournament" | "removePlayer" | "startRound" | "go" | "finishRound" | "endTournament";
export type ActionReply = { ok: true } | { ok: false; error: string; playing: number | null };

/** Expected refusals (409, 404) come back as values; anything else throws. */
export async function runBoardAction(key: string, action: BoardAction, extra: Record<string, unknown> = {}): Promise<ActionReply> {
  if (!/^[\x21-\x7e]+$/.test(key)) throw new WrongKeyError();
  const { status, body } = await call("", post({ action, ...extra }, { "X-Admin-Key": key }), 20000);
  if (status === 401) throw new WrongKeyError();
  if (status === 200) return { ok: true };
  if (status === 409 || status === 404) return { ok: false, error: String(body.error), playing: typeof body.playing === "number" ? body.playing : null };
  throw new Error(`Action replied ${status}`);
}

async function admin(key: string, query: string): Promise<Reply["body"]> {
  // Header values must be printable ASCII; anything else cannot be a valid key.
  if (!/^[\x21-\x7e]+$/.test(key)) throw new WrongKeyError();
  const { status, body } = await call(query, { headers: { "X-Admin-Key": key } });
  if (status === 401) throw new WrongKeyError();
  if (status !== 200) throw new Error(`Board replied ${status}`);
  return body;
}

export async function fetchBoard(key: string): Promise<BoardData> {
  return await admin(key, "?action=board") as unknown as BoardData;
}
