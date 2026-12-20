// Run the local game server: node apps/web/scripts/quickmath-mock.mjs
// Then start the site with: NEXT_PUBLIC_QUICKMATH_ENDPOINT=http://localhost:5099 pnpm dev
// Host key: "dev" (open http://localhost:3000/quick-math/board#key=dev).
// Optional: QUICKMATH_MOCK_DURATION_MS=8000 shortens rounds, QUICKMATH_MOCK_PORT changes the port.
// Tournament mode follows TOURNAMENT-CONTRACT.md, plus two optional state fields
// the player page uses when present: tournament.nextRoundName and tournament.champion.
// In-memory test double only. The real game server lives in infra/quickmath.
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";

const PORT = Number(process.env.QUICKMATH_MOCK_PORT || 5099);
const DURATION = Number(process.env.QUICKMATH_MOCK_DURATION_MS || 60000);
const ADMIN_KEY = "dev";
const QUESTIONS = Array.from({ length: 60 }, (_, index) => {
  const a = 12 + ((index * 17) % 80);
  const b = 3 + ((index * 7) % 60);
  return [
    { text: `${a} + ${b}`, answer: a + b },
    { text: `${a + b} \u2212 ${b}`, answer: a },
    { text: `${a} × ${(b % 8) + 2}`, answer: a * ((b % 8) + 2) },
  ][index % 3];
}).map((question, id) => ({ id, ...question }));

let round = { id: null, open: false, attempts: [], eligible: null };
let tour = null;
const byDevice = deviceId => round.attempts.find(attempt => attempt.deviceId === deviceId);
const scoreOf = ({ score, attempted }) => ({ score, attempted, total: QUESTIONS.length });

const actions = {
  start({ name, deviceId }) {
    const registered = tour?.active ? tour.players.find(player => player.key === deviceId) : null;
    const clean = String(registered?.name ?? name ?? "").trim().replace(/\s+/g, " ");
    if (!round.open) return [409, { error: "closed" }];
    const used = byDevice(deviceId);
    if (used) return [409, { error: "device_used", status: used.status, ...(used.status === "done" ? { score: used.score } : {}) }];
    if (tour?.active && !round.eligible?.includes(deviceId)) return [409, { error: "not_eligible" }];
    if (clean.length < 2 || clean.length > 40 || !deviceId) return [400, { error: "invalid_name" }];
    if (!tour?.active && round.attempts.some(attempt => attempt.name.toLowerCase() === clean.toLowerCase())) return [409, { error: "name_taken" }];
    const attempt = { id: randomUUID(), deviceId, name: clean, status: "playing", startedAt: Date.now(), score: 0, attempted: 0, timeMs: null, late: false };
    round.attempts.push(attempt);
    return [200, { attemptId: attempt.id, roundId: round.id, questions: QUESTIONS.map(({ id, text }) => ({ id, text })), durationMs: DURATION, serverNow: Date.now(), goInMs: 0 }];
  },
  submit({ attemptId, deviceId, answers }) {
    const attempt = round.attempts.find(item => item.id === attemptId);
    if (!attempt) return [404, { error: "not_found" }];
    if (attempt.deviceId !== deviceId) return [403, { error: "forbidden" }];
    if (attempt.status === "done") return [409, { error: "already_submitted", ...scoreOf(attempt) }];
    const given = new Map((answers ?? []).map(answer => [answer.id, answer.value]));
    const timeMs = Date.now() - attempt.startedAt;
    Object.assign(attempt, {
      status: "done", timeMs, late: timeMs > DURATION + 5000, attempted: given.size,
      score: QUESTIONS.filter(question => given.has(question.id) && Number(given.get(question.id)) === question.answer).length,
    });
    return [200, { ...scoreOf(attempt), late: attempt.late, timeMs }];
  },
  join({ name, deviceId }) {
    if (!tour?.active) return [409, { error: "no_tournament" }];
    const clean = String(name ?? "").trim().replace(/\s+/g, " ");
    if (!deviceId) return [400, { error: "invalid_device" }];
    const mine = tour.players.find(player => player.key === deviceId);
    if (mine) return [200, { ok: true, name: mine.name }];
    if (tour.phase !== "lobby") return [409, { error: "not_lobby" }];
    if (clean.length < 2 || clean.length > 40) return [400, { error: "invalid_name" }];
    if (tour.players.some(player => player.name.toLowerCase() === clean.toLowerCase())) return [409, { error: "name_taken" }];
    if (tour.players.length >= 256) return [409, { error: "full" }];
    tour.players.push({ key: deviceId, name: clean, seed: null, alive: true });
    return [200, { ok: true, name: clean }];
  },
};

// Tournament rules, kept simple and in memory.
const nameFor = slots => slots === 2 ? "Final" : slots === 4 ? "Semi-finals" : slots === 8 ? "Quarter-finals" : `Round of ${slots}`;
const roundName = number => number === 0 ? "Warm-up" : nameFor(tour.bracket[number - 1].length * 2);
const player = key => tour.players.find(item => item.key === key);
/** Standard seed order: 1 and 2 can only meet in the final. */
function seedOrder(size) {
  let order = [1, 2];
  while (order.length < size) order = order.flatMap(seed => [seed, order.length * 2 + 1 - seed]);
  return order;
}
function outcome(key) {
  const attempt = round.attempts.find(item => item.deviceId === key);
  return attempt?.status === "done" && !attempt.late ? { score: attempt.score, timeMs: attempt.timeMs } : { score: 0, timeMs: Infinity };
}
function decide(match) {
  if (!match.b) return match.a;
  if (!match.a) return match.b;
  const [a, b] = [outcome(match.a), outcome(match.b)];
  Object.assign(match, { aScore: a.score, bScore: b.score, aTimeMs: a.timeMs, bTimeMs: b.timeMs });
  if (a.score !== b.score) return a.score > b.score ? match.a : match.b;
  if (a.timeMs !== b.timeMs) return a.timeMs < b.timeMs ? match.a : match.b;
  return player(match.a).seed < player(match.b).seed ? match.a : match.b;
}
const pairUp = keys => Array.from({ length: keys.length / 2 }, (_, index) => ({ a: keys[index * 2], b: keys[index * 2 + 1], winner: null }));
function openGameRound(eligible) {
  round = { id: randomUUID(), open: true, attempts: [], eligible };
}
function finishRound(force) {
  const playing = round.attempts.filter(attempt => attempt.status === "playing" && Date.now() - attempt.startedAt < 85000);
  if (playing.length && !force) return [409, { error: "still_playing", playing: playing.length }];
  round.open = false;
  if (tour.roundNo === 0) {
    const ranked = [...tour.players].sort((x, y) => outcome(y.key).score - outcome(x.key).score || outcome(x.key).timeMs - outcome(y.key).timeMs || x.name.localeCompare(y.name));
    ranked.forEach((item, index) => { item.seed = index + 1; });
    let size = 2;
    while (size < ranked.length) size *= 2;
    const keys = seedOrder(size).map(seed => ranked[seed - 1]?.key ?? null);
    tour.bracket = [pairUp(keys)];
    tour.bracket[0].forEach(match => { if (!match.a || !match.b) match.winner = match.a ?? match.b; });
    tour.seeds = ranked.map(item => ({ seed: item.seed, name: item.name, ...outcome(item.key) }));
    tour.phase = "between";
  } else {
    const matches = tour.bracket[tour.roundNo - 1];
    for (const match of matches) {
      if (match.a && match.b) {
        match.winner = decide(match);
        player(match.a === match.winner ? match.b : match.a).alive = false;
      }
    }
    const winners = matches.map(match => match.winner);
    if (winners.length === 1) { tour.phase = "done"; tour.championKey = winners[0]; }
    else { tour.bracket.push(pairUp(winners)); tour.phase = "between"; }
  }
  return null;
}
const tourActions = {
  newTournament() {
    round.open = false;
    tour = { id: randomUUID(), active: true, phase: "lobby", roundNo: 0, players: [], bracket: [], seeds: [], championKey: null };
  },
  removePlayer({ name }) {
    const index = tour?.players.findIndex(item => item.name === name) ?? -1;
    if (index < 0 || tour.phase !== "lobby") return [404, { error: "not_found" }];
    tour.players.splice(index, 1);
  },
  startRound() {
    if (!tour?.active) return [409, { error: "no_tournament" }];
    if (tour.phase === "lobby") {
      if (tour.players.length < 2) return [409, { error: "too_few" }];
      openGameRound(tour.players.map(item => item.key));
    } else if (tour.phase === "between") {
      tour.roundNo += 1;
      openGameRound(tour.bracket[tour.roundNo - 1].filter(match => match.a && match.b).flatMap(match => [match.a, match.b]));
    } else return [409, { error: "wrong_phase" }];
    tour.phase = "round";
  },
  finishRound({ force }) {
    if (tour?.phase !== "round") return [409, { error: "wrong_phase" }];
    return finishRound(force === true);
  },
  endTournament() { if (tour) tour.active = false; round.open = false; },
};
const sideOf = (key, score, timeMs, showScores) => {
  const item = player(key);
  const attempt = round.attempts.find(entry => entry.deviceId === key);
  return { name: item.name, seed: item.seed, score: showScores ? score ?? 0 : null, timeMs: showScores && Number.isFinite(timeMs) ? timeMs : null, status: attempt?.status ?? "waiting" };
};
function tourBoard() {
  if (!tour?.active) return null;
  const current = tour.phase === "round" ? tour.roundNo - 1 : tour.phase === "lobby" ? -1 : tour.roundNo - 1;
  const showScores = tour.phase !== "round";
  const matches = current >= 0 ? tour.bracket[current].map(match => ({
    a: match.a ? sideOf(match.a, match.aScore, match.aTimeMs, showScores) : null,
    b: match.b ? sideOf(match.b, match.bScore, match.bTimeMs, showScores) : null,
    winner: match.b && match.a && match.winner ? (match.winner === match.a ? "a" : "b") : null,
  })).map(match => match.a ? match : { a: match.b, b: null, winner: null }) : [];
  const upcoming = tour.phase === "between" ? tour.bracket[tour.roundNo].map(match => {
    const [a, b] = [match.a, match.b].map(key => key && player(key).name);
    return a ? { a, b } : { a: b, b: null };
  }) : [];
  const done = round.attempts.filter(attempt => attempt.status === "done").length;
  return {
    id: tour.id, phase: tour.phase, roundNo: tour.roundNo, roundName: tour.phase === "lobby" ? "Lobby" : roundName(tour.roundNo),
    nextRoundName: tour.phase === "between" ? roundName(tour.roundNo + 1) : null,
    joined: tour.players.map(item => item.name), remaining: tour.players.filter(item => item.alive).length,
    playing: round.attempts.length - done, done, matches, upcoming,
    seeds: tour.roundNo === 0 && tour.phase === "between" ? tour.seeds.map(({ seed, name, score, timeMs }) => ({ seed, name, score, timeMs: Number.isFinite(timeMs) ? timeMs : null })) : [],
    champion: tour.championKey ? player(tour.championKey).name : null,
  };
}
function tourState(deviceId) {
  if (!tour?.active) return null;
  const me = player(deviceId);
  const base = {
    id: tour.id, phase: tour.phase, roundNo: tour.roundNo, roundName: tour.phase === "lobby" ? "Lobby" : roundName(tour.roundNo),
    joinedCount: tour.players.length, nextRoundName: tour.phase === "between" ? roundName(tour.roundNo + 1) : null,
    champion: tour.championKey ? player(tour.championKey).name : null, me: null,
  };
  if (!me) return base;
  const upcomingIndex = tour.phase === "round" ? tour.roundNo - 1 : tour.phase === "between" ? tour.roundNo : -1;
  const match = upcomingIndex >= 0 ? tour.bracket[upcomingIndex]?.find(item => item.a === deviceId || item.b === deviceId) : null;
  const opponentKey = match ? (match.a === deviceId ? match.b : match.a) : null;
  const lastMatch = tour.phase !== "round" && tour.roundNo >= 1 ? tour.bracket[tour.roundNo - 1].find(item => item.a === deviceId || item.b === deviceId) : null;
  const attempt = tour.phase === "round" ? byDevice(deviceId) : null;
  const mine = lastMatch && (lastMatch.a === deviceId ? "a" : "b");
  return {
    ...base,
    me: {
      name: me.name, seed: me.seed, alive: me.alive, bye: Boolean(match && me.alive && !opponentKey),
      opponent: opponentKey && me.alive ? player(opponentKey).name : null,
      canPlay: tour.phase === "round" && Boolean(round.eligible?.includes(deviceId)) && !attempt,
      played: attempt ? { status: attempt.status, ...scoreOf(attempt) } : null,
      last: lastMatch ? {
        roundName: roundName(tour.roundNo), won: lastMatch.winner === deviceId, bye: !lastMatch.a || !lastMatch.b,
        myScore: lastMatch.a && lastMatch.b ? lastMatch[`${mine}Score`] : null,
        oppScore: lastMatch.a && lastMatch.b ? lastMatch[`${mine === "a" ? "b" : "a"}Score`] : null,
        oppName: lastMatch.a && lastMatch.b ? player(mine === "a" ? lastMatch.b : lastMatch.a).name : null,
      } : null,
      champion: tour.championKey === deviceId,
    },
  };
}
const adminActions = {
  newRound() { round = { id: randomUUID(), open: false, attempts: [] }; },
  open() { round.id ??= randomUUID(); round.open = true; },
  close() { round.open = false; },
};

function state(deviceId) {
  const attempt = byDevice(deviceId);
  return [200, { open: round.open, roundId: round.id, durationMs: DURATION, total: QUESTIONS.length, played: attempt ? { status: attempt.status, ...scoreOf(attempt) } : null, tournament: tourState(deviceId) }];
}
function board() {
  const done = round.attempts.filter(attempt => attempt.status === "done").sort((a, b) => b.score - a.score || a.timeMs - b.timeMs);
  const playing = round.attempts.filter(attempt => attempt.status === "playing");
  const players = [...done, ...playing].map(({ name, score, attempted, timeMs, status, late }) =>
    status === "done" ? { name, score, attempted, timeMs, status, late } : { name, score: null, attempted: null, timeMs: null, status, late });
  return [200, { open: round.open, roundId: round.id, total: QUESTIONS.length, durationMs: DURATION, counts: { playing: playing.length, done: done.length }, players, tournament: tourBoard() }];
}

function route(request, url, body) {
  const admin = request.headers["x-admin-key"] === ADMIN_KEY;
  const action = request.method === "GET" ? url.searchParams.get("action") : body.action;
  if (request.method === "GET" && action === "state") return state(url.searchParams.get("deviceId"));
  if (request.method === "POST" && Object.hasOwn(actions, action)) return actions[action](body);
  if (action === "board" || Object.hasOwn(adminActions, action ?? "") || Object.hasOwn(tourActions, action ?? "")) {
    if (!admin) return [401, { error: "unauthorized" }];
    if (request.method === "GET") return board();
    if (Object.hasOwn(tourActions, action)) {
      const refused = tourActions[action](body);
      if (refused) return refused;
      return [200, { ok: true, ...board()[1] }];
    }
    adminActions[action]();
    return [200, { ok: true, open: round.open, roundId: round.id }];
  }
  return [400, { error: "unknown_action" }];
}

createServer(async (request, response) => {
  const headers = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type, X-Admin-Key", "Access-Control-Allow-Methods": "GET, POST", "Content-Type": "application/json" };
  if (request.method === "OPTIONS") { response.writeHead(204, headers).end(); return; }
  try {
    let text = "";
    for await (const chunk of request) text += chunk;
    const [status, body] = route(request, new URL(request.url, "http://localhost"), text ? JSON.parse(text) : {});
    response.writeHead(status, headers).end(JSON.stringify(body));
  } catch {
    response.writeHead(400, headers).end(JSON.stringify({ error: "bad_request" }));
  }
}).listen(PORT, "127.0.0.1", () => console.log(`Quick maths mock on http://localhost:${PORT} (round: ${DURATION} ms, host key: ${ADMIN_KEY})`));
