/** Pure rules for tournament mode, on the player page and on the board. */

export type TournamentPhase = "lobby" | "round" | "between" | "done";
export interface PlayedSummary { status: "playing" | "done"; score?: number | null; attempted?: number | null; total?: number }
export interface LastMatch { roundName: string; won: boolean; bye: boolean; myScore: number | null; oppScore: number | null; oppName: string | null }
export interface TournamentMe {
  name: string; seed: number | null; alive: boolean; bye: boolean; opponent: string | null;
  canPlay: boolean; played: PlayedSummary | null; last: LastMatch | null; champion: boolean;
  /** Tapped Ready for the live round and has not sent answers yet. */
  ready?: boolean;
}
export interface TournamentState {
  id: string; phase: TournamentPhase; roundNo: number; roundName: string; joinedCount: number; me: TournamentMe | null;
  /** Optional additions: used when the server sends them. */
  nextRoundName?: string | null; champion?: string | null;
  /** Milliseconds until the shared start, negative once running, null before the go signal. */
  goInMs?: number | null;
}

export type PlayerView =
  | { kind: "join" }
  | { kind: "joined"; name: string; count: number }
  | { kind: "late"; roundName: string }
  | { kind: "play"; roundName: string; opponent: string | null }
  | { kind: "lost"; roundName: string }
  | { kind: "answersIn"; roundName: string }
  | { kind: "bye"; roundName: string }
  | { kind: "wait"; roundName: string }
  | { kind: "seeded"; seed: number | null; next: string | null; opponent: string | null; bye: boolean }
  | { kind: "through"; next: string | null; last: LastMatch }
  | { kind: "out"; roundName: string; next: string | null; last: LastMatch | null }
  | { kind: "champion" }
  | { kind: "winner"; name: string | null };

/** What one device should see, from the server's view of the tournament. */
export function playerView(t: TournamentState): PlayerView {
  const { me, phase, roundName } = t;
  const next = t.nextRoundName ?? null;
  if (phase === "done") return me?.champion ? { kind: "champion" } : { kind: "winner", name: t.champion ?? null };
  if (!me) return phase === "lobby" ? { kind: "join" } : { kind: "late", roundName };
  if (phase === "lobby") return { kind: "joined", name: me.name, count: t.joinedCount };
  if (!me.alive) return { kind: "out", roundName, next, last: me.last };
  if (phase === "round") {
    if (me.canPlay) return { kind: "play", roundName, opponent: me.opponent };
    if (me.played?.status === "done") return { kind: "answersIn", roundName };
    if (me.played?.status === "playing") return { kind: "lost", roundName };
    return me.bye ? { kind: "bye", roundName } : { kind: "wait", roundName };
  }
  if (t.roundNo === 0) return { kind: "seeded", seed: me.seed, next, opponent: me.opponent, bye: me.bye };
  return me.last ? { kind: "through", next, last: me.last } : { kind: "wait", roundName };
}

/** "the Semi-finals" reads better than "Semi-finals" mid-sentence; names like "Round of 16" also take "the". */
export function throughTo(next: string | null): string {
  return next ? `the ${next}` : "the next round";
}

export function scoreLine(last: LastMatch | null): string {
  if (!last || last.bye || last.myScore === null) return "";
  return `You ${last.myScore} · ${last.oppName ?? "Opponent"} ${last.oppScore ?? 0}`;
}

// Board side.
export type DotStatus = "waiting" | "playing" | "done";
export interface MatchSide { name: string; seed: number | null; score: number | null; timeMs: number | null; status: DotStatus }
export interface Match { a: MatchSide; b: MatchSide | null; winner: "a" | "b" | null }
export interface BoardTournament {
  id: string; phase: TournamentPhase; roundNo: number; roundName: string; nextRoundName: string | null;
  joined: string[]; remaining: number; playing: number; done: number; matches: Match[];
  upcoming: { a: string; b: string | null }[]; seeds: { seed: number; name: string; score: number; timeMs: number | null }[];
  champion: string | null;
  /** How many are due to play this round, and the shared start as for the player. */
  eligible?: number; goInMs?: number | null;
}

/** A live round where players are still tapping Ready: nobody has the go signal yet. */
export const waitingForGo = (t: BoardTournament) => t.phase === "round" && t.goInMs === null;
export const readyLine = (t: BoardTournament) => `${t.playing} of ${t.eligible ?? 0} ready`;

export function tournamentStatus(t: BoardTournament): string {
  if (t.phase === "lobby") return `${t.joined.length} joined`;
  if (waitingForGo(t)) return `${t.roundName}: ${readyLine(t)}`;
  if (t.phase === "round") return `${t.roundName}: ${t.playing} playing, ${t.done} finished`;
  if (t.phase === "between") return `${t.remaining} left`;
  return "Tournament over";
}

/** Columns and type size for a grid of names that must fit one screen. */
export function chipLayout(count: number, narrow = false): { cols: number; font: number } {
  if (narrow) {
    if (count <= 12) return { cols: 2, font: 3.6 };
    if (count <= 24) return { cols: 3, font: 3 };
    return { cols: 4, font: 2.5 };
  }
  if (count <= 6) return { cols: 2, font: 5 };
  if (count <= 12) return { cols: 3, font: 4.2 };
  if (count <= 24) return { cols: 4, font: 3.4 };
  if (count <= 45) return { cols: 5, font: 2.8 };
  return { cols: 6, font: 2.4 };
}

/** Pair cards grow when there are few of them; past 16 they become single lines. */
export function matchLayout(count: number): { cols: number; scale: number; compact: boolean } {
  if (count <= 1) return { cols: 1, scale: 2.6, compact: false };
  if (count <= 2) return { cols: 2, scale: 2, compact: false };
  if (count <= 4) return { cols: 2, scale: 1.4, compact: false };
  if (count <= 9) return { cols: 3, scale: 1.1, compact: false };
  if (count <= 16) return { cols: 4, scale: 1, compact: false };
  return { cols: 3, scale: 1, compact: true };
}

/** Matches with two players. Byes have nothing to watch during a live round. */
/** Which picture a round gets: big facing cards, a bracket tree, or a grid of pairs. */
export function roundLayout(matches: Match[]): "big" | "tree" | "pairs" | "rows" {
  const real = realMatches(matches).length;
  if (real <= 2) return "big";
  if (matches.length <= 4) return "tree";
  return real <= 16 ? "pairs" : "rows";
}

export const realMatches = (matches: Match[]) => matches.filter(match => match.b !== null);

/** Every joined player with a status, for the warm-up grid. */
export function warmupStatuses(joined: string[], players: { name: string; status: "playing" | "done" }[]): { name: string; status: DotStatus }[] {
  const byName = new Map(players.map(player => [player.name, player.status]));
  return joined.map(name => ({ name, status: byName.get(name) ?? "waiting" }));
}

export function seedOf(t: BoardTournament, name: string | null): number | null {
  return name === null ? null : t.seeds.find(entry => entry.name === name)?.seed ?? null;
}

/** "Asha 42 · 38 Dev" for the final, winner first. */
export function finalLine(t: BoardTournament): string {
  const final = t.matches.find(match => match.b && match.winner);
  if (!final || !final.b) return "";
  const [win, lose] = final.winner === "a" ? [final.a, final.b] : [final.b, final.a];
  return `${win.name} ${win.score ?? 0} · ${lose.score ?? 0} ${lose.name}`;
}

/** Same naming as the server: by bracket slots in that round. */
export function roundNameFor(slots: number): string {
  return slots === 2 ? "Final" : slots === 4 ? "Semi-finals" : slots === 8 ? "Quarter-finals" : `Round of ${slots}`;
}
const SHORT: Record<string, string> = { "Warm-up": "Warm-up", "Quarter-finals": "QF", "Semi-finals": "SF", Final: "Final" };
export const shortRound = (name: string) => SHORT[name] ?? name.replace("Round of ", "R");

export type StepState = "done" | "current" | "todo";
/** Every round of this tournament, from the player count. */
export function stepper(t: TournamentState): { name: string; short: string; state: StepState }[] {
  let slots = 2;
  while (slots < t.joinedCount) slots *= 2;
  const names = ["Warm-up"];
  for (let size = slots; size >= 2 && t.joinedCount >= 2; size /= 2) names.push(roundNameFor(size));
  const active = t.phase === "round" ? t.roundName : t.phase === "lobby" ? "Warm-up" : t.nextRoundName ?? null;
  const at = t.phase === "done" ? names.length : Math.max(0, names.indexOf(active ?? ""));
  return names.map((name, index) => ({ name, short: shortRound(name), state: index < at ? "done" : index === at ? "current" : "todo" }));
}

/** Seats in gently curved rows, front row widest, for n people. Units are seat widths. */
export function seatRows(count: number, perRow = Math.max(6, Math.ceil(Math.sqrt(count * 3)))): { x: number; y: number }[] {
  const seats: { x: number; y: number }[] = [];
  for (let index = 0; index < count; index += 1) {
    const row = Math.floor(index / perRow);
    const inRow = Math.min(perRow, count - row * perRow);
    const col = index % perRow;
    const x = col - (inRow - 1) / 2;
    seats.push({ x, y: row + .06 * x * x / perRow * 2 });
  }
  return seats;
}
