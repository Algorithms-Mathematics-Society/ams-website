/** Pure rules for the player page. No React, no network, no clock reads. */
import type { TournamentState } from "./tournament";

export interface Question { id: number; text: string }
export interface Answer { id: number; value: string }
export interface Attempt {
  attemptId: string; roundId: string; questions: Question[]; durationMs: number; tournament?: boolean;
  /** Tournament only: milliseconds until the shared start, or null while waiting for it. */
  goInMs?: number | null;
}
/** Everything needed to send an attempt again after a failure or a reload. */
export interface Submission { attemptId: string; roundId: string; deviceId: string; total: number; answers: Answer[] }
export interface Score { score: number; attempted: number | null; total: number; late?: boolean }
export interface RoundState {
  open: boolean;
  roundId: string | null;
  played: null | { status: "playing" | "done"; score?: number | null; attempted?: number | null; total?: number };
  tournament?: TournamentState | null;
}
export type NameProblem = "invalid" | "taken" | "network";

export type Phase =
  | { name: "loading"; trouble: boolean }
  | { name: "closed"; trouble: boolean }
  | { name: "name"; roundId: string | null; problem: NameProblem | null }
  | { name: "countdown"; roundId: string | null; count: number; tour: boolean }
  | { name: "starting"; roundId: string | null; tour: boolean; waiting?: boolean }
  | { name: "playing"; attempt: Attempt; endsAt: number; index: number; answers: Answer[] }
  | { name: "submitting"; attempt: Attempt | null; answers: Answer[] }
  | { name: "unsent" }
  | { name: "result"; roundId: string | null; score: Score; already: boolean }
  | { name: "lost"; roundId: string | null }
  | { name: "rejected"; roundId: string | null }
  /** Tournament mode. `t` is null until the next poll after this device plays. */
  | { name: "tournament"; roundId: string | null; t: TournamentState | null; answersIn: boolean };

export type GameEvent =
  | { type: "state"; state: RoundState }
  | { type: "stateFailed" }
  | { type: "count"; count: number }
  | { type: "starting" }
  /** Tournament: the player tapped Ready; then the questions are in and the start is awaited. */
  | { type: "ready" }
  | { type: "waiting" }
  | { type: "nameProblem"; problem: NameProblem }
  | { type: "started"; attempt: Attempt; now: number }
  | { type: "deviceUsed"; status: string; score: number | null }
  | { type: "roundClosed" }
  | { type: "answer"; value: string }
  | { type: "skip" }
  | { type: "expired" }
  | { type: "resend" }
  | { type: "scored"; roundId: string; score: Score }
  | { type: "unsent" }
  | { type: "rejected"; roundId: string };

export const TOTAL_QUESTIONS = 60;
export const INITIAL_PHASE: Phase = { name: "loading", trouble: false };

/** Keep only what can appear in a numeric answer, so stray keys never show. */
export function cleanTyping(raw: string): string {
  return raw.replace(/[\u2212\u2010-\u2015]/g, "-").replace(/[^0-9.,/-]/g, "").slice(0, 16);
}

// "1,200" and "1,20,000" are grouped whole numbers; "3,5" and "0,125" are decimals.
const GROUPED = /^-?[1-9]\d{0,2}((,\d{3})+|(,\d{2})*,\d{3})(\.\d*)?$/;

/** The value sent to the server. Returns "" when there is no digit. */
export function normaliseAnswer(raw: string): string {
  const text = cleanTyping(raw);
  if (!/\d/.test(text)) return "";
  return (GROUPED.test(text) ? text.replace(/,/g, "") : text.replace(/,/g, ".")).replace(/\.$/, "");
}

export function isValidName(name: string): boolean {
  const length = [...name.trim().replace(/\s+/g, " ")].length;
  return length >= 2 && length <= 40;
}

export function remainingMs(endsAt: number, now: number): number {
  return Math.max(0, endsAt - now);
}

function fromState(state: RoundState): Phase {
  const { played, roundId, open } = state;
  if (played?.status === "done") {
    return {
      name: "result", roundId, already: true,
      score: { score: played.score ?? 0, attempted: played.attempted ?? null, total: played.total ?? TOTAL_QUESTIONS },
    };
  }
  if (played) return { name: "lost", roundId };
  return open ? { name: "name", roundId, problem: null } : { name: "closed", trouble: false };
}

const backToTournament = (roundId: string | null): Phase => ({ name: "tournament", roundId, t: null, answersIn: false });

function advance(phase: Extract<Phase, { name: "playing" }>, answers: Answer[]): Phase {
  const index = phase.index + 1;
  return index >= phase.attempt.questions.length
    ? { name: "submitting", attempt: phase.attempt, answers }
    : { ...phase, index, answers };
}

export function gameReducer(phase: Phase, event: GameEvent): Phase {
  switch (event.type) {
    case "state": {
      const t = event.state.tournament ?? null;
      if (t) {
        return ["loading", "closed", "name", "result", "lost", "rejected", "tournament"].includes(phase.name)
          ? { name: "tournament", roundId: event.state.roundId, t, answersIn: false } : phase;
      }
      // The host ended the tournament: back to free play.
      if (phase.name === "tournament") return fromState(event.state);
      if (phase.name === "loading" || phase.name === "closed") return fromState(event.state);
      if (phase.name === "lost" && event.state.roundId === phase.roundId && event.state.played?.status === "done") return fromState(event.state);
      // After a finished round, move on only when a different round is open.
      if (phase.name === "result" || phase.name === "lost" || phase.name === "rejected") {
        return event.state.open && event.state.roundId !== phase.roundId ? fromState(event.state) : phase;
      }
      return phase;
    }
    case "stateFailed":
      return phase.name === "loading" || phase.name === "closed" ? { ...phase, trouble: true } : phase;
    case "ready":
      return phase.name === "tournament" ? { name: "starting", roundId: phase.roundId, tour: true } : phase;
    case "waiting":
      return phase.name === "starting" ? { ...phase, waiting: true } : phase;
    case "count":
      if (phase.name === "countdown") return { ...phase, count: event.count };
      if (phase.name === "starting" && phase.tour) return { name: "countdown", roundId: phase.roundId, count: event.count, tour: true };
      return phase.name === "name" || phase.name === "tournament"
        ? { name: "countdown", roundId: phase.roundId, count: event.count, tour: phase.name === "tournament" } : phase;
    case "starting":
      return phase.name === "countdown" ? { name: "starting", roundId: phase.roundId, tour: phase.tour } : phase;
    case "nameProblem":
      if (phase.name === "starting" && phase.tour) return backToTournament(phase.roundId);
      return phase.name === "starting" ? { name: "name", roundId: phase.roundId, problem: event.problem } : phase;
    case "started":
      return phase.name === "starting"
        ? { name: "playing", attempt: { ...event.attempt, tournament: phase.tour }, endsAt: event.now + event.attempt.durationMs, index: 0, answers: [] }
        : phase;
    case "deviceUsed": {
      if (phase.name !== "starting") return phase;
      if (phase.tour) return backToTournament(phase.roundId);
      return event.status === "done" && event.score !== null
        ? { name: "result", roundId: phase.roundId, already: true, score: { score: event.score, attempted: null, total: TOTAL_QUESTIONS } }
        : { name: "lost", roundId: phase.roundId };
    }
    case "roundClosed":
      if (phase.name === "starting" && phase.tour) return backToTournament(phase.roundId);
      return phase.name === "starting" ? { name: "closed", trouble: false } : phase;
    case "answer": {
      if (phase.name !== "playing") return phase;
      const value = normaliseAnswer(event.value);
      if (!value) return phase;
      return advance(phase, [...phase.answers, { id: phase.attempt.questions[phase.index].id, value }]);
    }
    case "skip":
      return phase.name === "playing" ? advance(phase, phase.answers) : phase;
    case "expired":
      return phase.name === "playing" ? { name: "submitting", attempt: phase.attempt, answers: phase.answers } : phase;
    case "resend":
      return phase.name === "loading" || phase.name === "unsent" ? { name: "submitting", attempt: null, answers: [] } : phase;
    case "scored":
      if (phase.name === "submitting" && phase.attempt?.tournament) return { name: "tournament", roundId: event.roundId, t: null, answersIn: true };
      return phase.name === "submitting" ? { name: "result", roundId: event.roundId, score: event.score, already: false } : phase;
    case "unsent":
      return phase.name === "submitting" ? { name: "unsent" } : phase;
    case "rejected":
      return phase.name === "submitting" ? { name: "rejected", roundId: event.roundId } : phase;
  }
}

/** How often to ask whether a round is open. Zero means do not ask. */
export function pollDelay(phase: Phase["name"]): number {
  if (phase === "tournament") return 2000;
  if (phase === "loading" || phase === "closed" || phase === "name") return 3000;
  return phase === "result" || phase === "lost" || phase === "rejected" ? 10000 : 0;
}

/** Waits before each retry, after the first attempt fails. */
export const RETRY_DELAYS = [1000, 2000, 4000];

/** Runs `attempt` once, then once more after each delay while it throws. */
export async function withRetries<T>(attempt: () => Promise<T>, wait: (ms: number) => Promise<void>, delays: number[] = RETRY_DELAYS): Promise<T> {
  for (const delay of delays) {
    try { return await attempt(); } catch { await wait(delay); }
  }
  return attempt();
}
