// Pure knockout rules: seeding, bracket with byes, deciding matches, pairing.
// No storage here. A player is identified by a key (sha256 of the device id).
export const MAX_PLAYERS = 256;
export const MIN_PLAYERS = 2;
export const WARM_UP = "Warm-up";

// Smallest power of two that holds n players (n >= 2).
export function bracketSize(n) {
  let size = 2;
  while (size < n) size *= 2;
  return size;
}

// Number of knockout rounds for n players: ceil(log2 n).
export const knockoutRounds = (n) => Math.log2(bracketSize(n));

// Seed at each bracket position. Adjacent positions (0,1), (2,3), ... meet in
// round 1, and 1 and 2 sit in opposite halves, so they can only meet in the
// final. Built by the usual doubling: each seed s gets partner (2m + 1 - s).
export function seedOrder(size) {
  let order = [1];
  while (order.length < size) {
    const m = order.length;
    order = order.flatMap((seed) => [seed, 2 * m + 1 - seed]);
  }
  return order;
}

// Name of a knockout round by the number of bracket slots in it.
export function roundName(slots) {
  if (slots === 2) return "Final";
  if (slots === 4) return "Semi-finals";
  if (slots === 8) return "Quarter-finals";
  return `Round of ${slots}`;
}

// Missing, late or unfinished results count as score 0 and time Infinity.
export function normalizeResult(result) {
  const ok =
    result && Number.isFinite(result.score) && Number.isFinite(result.timeMs);
  return ok
    ? { score: result.score, timeMs: result.timeMs }
    : { score: 0, timeMs: Infinity };
}

const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

// entries: [{ key, name, score, timeMs }] (score/timeMs may be null for a
// player who did not finish). Returns the entries sorted by score desc,
// timeMs asc, name asc (then key, so the order is total), each with a seed.
export function rankWarmUp(entries) {
  return entries
    .map((entry) => ({ ...entry, ...normalizeResult(entry) }))
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.timeMs - b.timeMs ||
        byText(a.name, b.name) ||
        byText(a.key, b.key),
    )
    .map((entry, i) => ({
      key: entry.key,
      name: entry.name,
      seed: i + 1,
      score: entry.score,
      timeMs: entry.timeMs,
    }));
}

const emptyMatch = (a, b) => ({
  a,
  b,
  winner: null,
  aScore: null,
  bScore: null,
  aTimeMs: null,
  bTimeMs: null,
});

// seededKeys[i] has seed i + 1. Returns round 1: { roundNo: 1, name, matches }.
// Byes (b null) go to the top seeds and are already decided.
export function buildFirstRound(seededKeys) {
  const n = seededKeys.length;
  if (!Number.isInteger(n) || n < MIN_PLAYERS || n > MAX_PLAYERS)
    throw new RangeError(`bad player count ${n}`);
  if (new Set(seededKeys).size !== n) throw new RangeError("duplicate player");
  const size = bracketSize(n);
  const order = seedOrder(size);
  const at = (seed) => (seed <= n ? seededKeys[seed - 1] : null);
  const matches = [];
  for (let i = 0; i < size; i += 2) {
    const match = emptyMatch(at(order[i]), at(order[i + 1]));
    if (match.b === null) match.winner = match.a;
    matches.push(match);
  }
  return { roundNo: 1, name: roundName(size), matches };
}

// Decides a two-player match. results: { [key]: { score, timeMs } | undefined }.
// seedOf: key -> seed number. Higher score, then lower time, then better seed.
// A bye match is returned unchanged.
export function decideMatch(match, results, seedOf) {
  if (match.b === null) return { ...match, winner: match.a };
  const a = normalizeResult(results[match.a]);
  const b = normalizeResult(results[match.b]);
  const aWins =
    a.score !== b.score
      ? a.score > b.score
      : a.timeMs !== b.timeMs
        ? a.timeMs < b.timeMs
        : seedOf(match.a) < seedOf(match.b);
  const time = (t) => (Number.isFinite(t) ? t : null); // Infinity is not JSON
  return {
    ...match,
    winner: aWins ? match.a : match.b,
    aScore: a.score,
    bScore: b.score,
    aTimeMs: time(a.timeMs),
    bTimeMs: time(b.timeMs),
  };
}

export const loserOf = (match) =>
  match.b === null || match.winner === null
    ? null
    : match.winner === match.a
      ? match.b
      : match.a;

// Winners of adjacent matches meet next. Returns null when the round given
// was the final (one match): its winner is the champion.
export function nextRound(round) {
  const { matches } = round;
  if (matches.some((match) => match.winner === null))
    throw new Error("undecided match");
  if (matches.length === 1) return null;
  const next = [];
  for (let i = 0; i < matches.length; i += 2)
    next.push(emptyMatch(matches[i].winner, matches[i + 1].winner));
  return {
    roundNo: round.roundNo + 1,
    name: roundName(matches.length),
    matches: next,
  };
}

// Keys that play in a knockout round (both players of every two-player match).
export const roundPlayers = (round) =>
  round.matches
    .filter((match) => match.b !== null)
    .flatMap((match) => [match.a, match.b]);
