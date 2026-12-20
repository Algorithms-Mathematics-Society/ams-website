import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createFakeFirestore } from "./fake-firestore.js";
import { adminKeyMatches, createHandler } from "./handler.js";
import { createStore } from "./store.js";

const KEY = "test-admin-key";
const ORIGIN = "https://amshq.in";
const device = n => `device-${String(n).padStart(6, "0")}`;

function setup() {
  const db = createFakeFirestore();
  const clock = { time: 1_800_000_000_000 };
  let seed = 0;
  const store = createStore({ db, now: () => clock.time, newSeed: () => ++seed, goLeadMs: 0 });
  const handler = createHandler({ store, adminKey: () => `${KEY}\n`, allowedOrigins: () => [ORIGIN] });
  async function call({ method = "POST", body, query = {}, headers = {}, origin = ORIGIN, size, json = true }) {
    const result = { status: 200, headers: {} };
    const all = Object.fromEntries(Object.entries({ origin, ...headers }).map(([k, v]) => [k.toLowerCase(), v]));
    const res = {
      set(k, v) { result.headers[k] = v; return this; },
      status(code) { result.status = code; return this; },
      json(value) { result.body = value; return this; },
      send(value) { result.body = value; return this; },
    };
    await handler({ method, body, query, rawBody: { length: size ?? JSON.stringify(body ?? "").length }, is: () => json, get: name => all[name.toLowerCase()] }, res);
    return result;
  }
  const post = (body, headers) => call({ body, headers });
  const admin = action => post({ action }, { "X-Admin-Key": KEY });
  const start = (name, n) => post({ action: "start", name, deviceId: device(n) });
  const submit = (attemptId, n, answers = []) => post({ action: "submit", attemptId, deviceId: device(n), answers });
  const state = n => call({ method: "GET", query: { action: "state", deviceId: device(n) } });
  const board = () => call({ method: "GET", query: { action: "board" }, headers: { "X-Admin-Key": KEY } });
  const solution = roundId => db.docs.get(`quickmath_rounds/${roundId}`).data.answers.map((value, i) => ({ id: i + 1, value: String(value) }));
  const openRound = async () => { const { body } = await admin("newRound"); await admin("open"); return body.roundId; };
  return { db, clock, call, post, admin, start, submit, state, board, solution, openRound };
}

test("start and submit happy path", async () => {
  const t = setup();
  const roundId = await t.openRound();
  const before = await t.state(1);
  assert.deepEqual(before.body, { open: true, roundId, durationMs: 60000, total: 60, played: null, tournament: null });
  const started = await t.start(" Asha  Rao", 1);
  assert.equal(started.status, 200);
  assert.deepEqual(Object.keys(started.body).sort(), ["attemptId", "durationMs", "questions", "roundId", "serverNow"]);
  assert.equal(started.body.questions.length, 60);
  assert.equal(started.body.serverNow, t.clock.time);
  assert.deepEqual((await t.state(1)).body.played, { status: "playing", score: null, attempted: 0, total: 60 });
  t.clock.time += 42_000;
  const answers = t.solution(roundId).slice(0, 12);
  answers[3].value = "nope";
  const submitted = await t.submit(started.body.attemptId, 1, answers);
  assert.equal(submitted.status, 200);
  assert.deepEqual(submitted.body, { score: 11, attempted: 12, total: 60, late: false, timeMs: 42_000 });
  assert.deepEqual((await t.state(1)).body.played, { status: "done", score: 11, attempted: 12, total: 60 });
  const full = await t.start("Full Marks", 2);
  assert.equal((await t.submit(full.body.attemptId, 2, t.solution(roundId))).body.score, 60);
  assert.deepEqual(full.body.questions, started.body.questions);
});
test("one go per device, even when never submitted", async () => {
  const t = setup();
  const roundId = await t.openRound();
  const first = await t.start("Asha", 1);
  const playing = await t.start("Other", 1);
  assert.equal(playing.status, 409);
  assert.deepEqual(playing.body, { error: "device_used", status: "playing", score: null, attempted: 0, total: 60 });
  await t.submit(first.body.attemptId, 1, t.solution(roundId).slice(0, 5));
  assert.deepEqual((await t.start("Other", 1)).body, { error: "device_used", status: "done", score: 5, attempted: 5, total: 60 });
  assert.equal((await t.start("Other", 2)).status, 200, "a rejected start must not reserve the name");
});
test("names are unique per round, ignoring case and spacing", async () => {
  const t = setup();
  await t.openRound();
  await t.start("Asha Rao", 1);
  const taken = await t.start(" ASHA   rao ", 2);
  assert.equal(taken.status, 409);
  assert.deepEqual(taken.body, { error: "name_taken" });
  assert.equal((await t.start("Asha R", 2)).status, 200, "the device can try another name");
});
test("concurrent starts: one winner per device and per name", async () => {
  const t = setup();
  await t.openRound();
  const sameDevice = await Promise.all(Array.from({ length: 8 }, (_, i) => t.start(`Player ${i}`, 1)));
  assert.equal(sameDevice.filter(r => r.status === 200).length, 1);
  assert.equal(sameDevice.filter(r => r.body.error === "device_used").length, 7);
  const sameName = await Promise.all(Array.from({ length: 8 }, (_, i) => t.start("Same Name", 10 + i)));
  assert.equal(sameName.filter(r => r.status === 200).length, 1);
  assert.equal(sameName.filter(r => r.body.error === "name_taken").length, 7);
  assert.ok(t.db.stats.retries > 0, "the fake must really have produced conflicts");
  assert.equal((await t.board()).body.players.length, 2);
});
test("a commit that landed but was retried still returns the questions", async () => {
  const t = setup();
  await t.openRound();
  const run = t.db.runTransaction;
  t.db.runTransaction = async fn => { await run(fn); return run(fn); };
  assert.equal((await t.start("Asha", 1)).status, 200);
  t.db.runTransaction = run;
  assert.equal((await t.board()).body.players.length, 1);
});
test("submitting twice scores once", async () => {
  const t = setup();
  const roundId = await t.openRound();
  const { attemptId } = (await t.start("Asha", 1)).body;
  t.clock.time += 30_000;
  await t.submit(attemptId, 1, t.solution(roundId).slice(0, 3));
  t.clock.time += 5_000;
  const again = await t.submit(attemptId, 1, t.solution(roundId));
  assert.equal(again.status, 409);
  assert.deepEqual(again.body, { error: "already_submitted", score: 3, attempted: 3, total: 60, late: false, timeMs: 30_000 });
  const other = (await t.start("Ravi", 2)).body.attemptId;
  const racing = await Promise.all([1, 2, 3].map(n => t.submit(other, 2, t.solution(roundId).slice(0, n))));
  assert.deepEqual(racing.map(r => r.status).sort(), [200, 409, 409]);
  assert.equal(new Set(racing.map(r => r.body.score)).size, 1);
});
test("submit checks the attempt and its device", async () => {
  const t = setup();
  const roundId = await t.openRound();
  const { attemptId } = (await t.start("Asha", 1)).body;
  const wrong = await t.submit(attemptId, 2, t.solution(roundId));
  assert.equal(wrong.status, 403);
  assert.deepEqual(wrong.body, { error: "wrong_device" });
  for (const id of ["nope", "../../x", `${roundId}_00000000-0000-0000-0000-000000000000`]) assert.equal((await t.submit(id, 1)).status, 404, id);
  assert.equal((await t.submit(attemptId, 1)).status, 200, "still playable by its own device");
});
test("late is strictly after 60 s plus 20 s grace and scores 0", async () => {
  const t = setup();
  const roundId = await t.openRound();
  const a = (await t.start("On Time", 1)).body.attemptId;
  const b = (await t.start("Too Late", 2)).body.attemptId;
  t.clock.time += 80_000;
  const onTime = await t.submit(a, 1, t.solution(roundId));
  assert.deepEqual([onTime.body.score, onTime.body.late], [60, false]);
  t.clock.time += 1;
  const late = await t.submit(b, 2, t.solution(roundId));
  assert.equal(late.status, 200);
  assert.deepEqual(late.body, { score: 0, attempted: 60, total: 60, late: true, timeMs: 80_001 });
});
test("closing, or replacing, the round does not destroy attempts in flight", async () => {
  const t = setup();
  const roundId = await t.openRound();
  const a = (await t.start("Asha", 1)).body.attemptId;
  const b = (await t.start("Ravi", 2)).body.attemptId;
  assert.deepEqual((await t.admin("close")).body, { roundId, open: false });
  t.clock.time += 60_500;
  assert.equal((await t.submit(a, 1, t.solution(roundId))).body.score, 60);
  await t.openRound();
  assert.equal((await t.submit(b, 2, t.solution(roundId))).body.score, 60, "scored against its own round");
});
test("starting needs an open round", async () => {
  const t = setup();
  assert.deepEqual((await t.state(1)).body, { open: false, roundId: null, durationMs: 60000, total: 60, played: null, tournament: null });
  assert.deepEqual((await t.board()).body.players, []);
  assert.deepEqual((await t.admin("open")).body, { error: "no_round" });
  assert.deepEqual((await t.start("Asha", 1)).body, { error: "closed" });
  await t.admin("newRound");
  const closed = await t.start("Asha", 1);
  assert.equal(closed.status, 409);
  assert.deepEqual(closed.body, { error: "closed" });
  await t.admin("open");
  assert.equal((await t.start("Asha", 1)).status, 200);
});
test("a new round isolates devices, names and questions", async () => {
  const t = setup();
  const first = await t.openRound();
  const one = await t.start("Asha", 1);
  const second = await t.openRound();
  assert.notEqual(first, second);
  assert.equal((await t.state(1)).body.played, null);
  const two = await t.start("Asha", 1);
  assert.equal(two.status, 200);
  assert.notDeepEqual(one.body.questions, two.body.questions);
  assert.ok(t.db.docs.has(`quickmath_rounds/${first}/attempts/${one.body.attemptId}`));
});
test("admin actions need the key", async () => {
  const t = setup();
  for (const headers of [{}, { "X-Admin-Key": "" }, { "X-Admin-Key": "x" }, { "X-Admin-Key": "test-admin-kez" }]) {
    for (const action of ["newRound", "open", "close"]) assert.equal((await t.post({ action }, headers)).status, 401);
    const board = await t.call({ method: "GET", query: { action: "board" }, headers });
    assert.equal(board.status, 401);
    assert.deepEqual(board.body, { error: "unauthorized" });
  }
  assert.equal(t.db.docs.size, 0);
  assert.equal(adminKeyMatches(KEY, KEY), true);
  for (const [given, expected] of [["longer-than-expected", "short"], ["a", "bb"], ["", ""], [undefined, KEY], ["x", ""]]) assert.equal(adminKeyMatches(given, expected), false);
});
test("board shape and order", async () => {
  const t = setup();
  const roundId = await t.openRound();
  const ids = [];
  for (const [i, name] of ["Low", "High", "Still Playing", "Slow High"].entries()) ids.push((await t.start(name, i)).body.attemptId);
  t.clock.time += 10_000;
  await t.submit(ids[0], 0, t.solution(roundId).slice(0, 2));
  await t.submit(ids[1], 1, t.solution(roundId).slice(0, 9));
  t.clock.time += 10_000;
  await t.submit(ids[3], 3, t.solution(roundId).slice(0, 9));
  const { body } = await t.board();
  assert.deepEqual(body, {
    open: true, roundId, total: 60, durationMs: 60000, counts: { playing: 1, done: 3 },
    players: [
      { name: "High", score: 9, attempted: 9, timeMs: 10_000, status: "done", late: false },
      { name: "Slow High", score: 9, attempted: 9, timeMs: 20_000, status: "done", late: false },
      { name: "Low", score: 2, attempted: 2, timeMs: 10_000, status: "done", late: false },
      { name: "Still Playing", score: null, attempted: 0, timeMs: null, status: "playing", late: false },
    ],
    tournament: null,
  });
});
test("malformed requests", async () => {
  const t = setup();
  await t.openRound();
  const error = async (body, status, code) => {
    const result = await t.post(body);
    assert.deepEqual([result.status, result.body.error], [status, code], JSON.stringify(body));
  };
  for (const body of [undefined, null, [], "start"]) await error(body, 400, "invalid_request");
  for (const action of [undefined, "nope", "constructor", "state", ["start"]]) await error({ action }, 400, "unknown_action");
  await error({ action: "start", name: "Asha", deviceId: "x" }, 400, "invalid_device");
  await error({ action: "start", name: "A", deviceId: device(1) }, 400, "invalid_name");
  await error({ action: "submit", deviceId: device(1), answers: [] }, 400, "invalid_attempt");
  await error({ action: "submit", deviceId: device(1), attemptId: "x" }, 400, "invalid_answers");
  for (const action of [undefined, "nope", ["state", "board"]]) assert.equal((await t.call({ method: "GET", query: { action } })).status, 400);
  assert.equal((await t.call({ method: "GET", query: { action: "state", deviceId: "!" } })).status, 400);
  assert.equal((await t.call({ body: { action: "start" }, json: false })).status, 415);
  assert.equal((await t.call({ method: "PUT" })).status, 405);
});
test("bodies over 32 KB are refused", async () => {
  const t = setup();
  assert.deepEqual((await t.call({ body: { action: "start" }, size: 32 * 1024 + 1 })).body, { error: "too_large" });
  assert.equal((await t.call({ body: { action: "nope" }, size: 32 * 1024 })).status, 400);
});
test("CORS allowlist, preflight and no-store", async () => {
  const t = setup();
  const query = { action: "state" };
  const allowed = await t.call({ method: "GET", query });
  assert.equal(allowed.headers["Access-Control-Allow-Origin"], ORIGIN);
  assert.equal(allowed.headers["Cache-Control"], "no-store");
  for (const origin of ["https://evil.example", "https://amshq.in.evil.example", "http://amshq.in", "null"]) {
    const refused = await t.call({ method: "GET", query, origin });
    assert.equal(refused.status, 403);
    assert.equal(refused.headers["Access-Control-Allow-Origin"], undefined);
  }
  assert.equal((await t.call({ method: "GET", query, origin: undefined, headers: { origin: undefined } })).status, 200);
  const preflight = await t.call({ method: "OPTIONS" });
  assert.equal(preflight.status, 204);
  assert.match(preflight.headers["Access-Control-Allow-Headers"], /X-Admin-Key/);
});
test("storage failures become a plain 503", async t => {
  const s = setup();
  t.mock.method(console, "error", () => {});
  s.db.runTransaction = async () => { throw new Error("private SDK details"); };
  const result = await s.start("Asha", 1);
  assert.equal(result.status, 503);
  assert.deepEqual(result.body, { error: "unavailable" });
});

// ---- Tournament mode ----
function tsetup() {
  const t = setup();
  const join = (name, n) => t.post({ action: "join", name, deviceId: device(n) });
  const raw = (action, extra = {}) => t.post({ action, ...extra }, { "X-Admin-Key": KEY });
  // Most tests do not care about the ready step: the go signal follows startRound at once.
  const act = async (action, extra = {}) => {
    const reply = await raw(action, extra);
    if (action === "startRound" && reply.status === 200) await raw("go");
    return reply;
  };
  const play = n => t.post({ action: "start", deviceId: device(n) });
  const doc = () => t.db.docs.get("quickmath_meta/tournament").data;
  // results: { n: { score, timeMs } }. Everyone listed starts at once; submits
  // arrive in time order. A null score means started but never submitted.
  async function playRound(results) {
    const roundId = doc().gameRoundId;
    const t0 = t.clock.time;
    const attempts = {};
    for (const n of Object.keys(results)) {
      const started = await play(Number(n));
      assert.equal(started.status, 200, `start ${n}: ${JSON.stringify(started.body)}`);
      attempts[n] = started.body.attemptId;
    }
    const order = Object.entries(results).filter(([, r]) => r.score !== null).sort((a, b) => a[1].timeMs - b[1].timeMs);
    for (const [n, { score, timeMs }] of order) {
      t.clock.time = t0 + timeMs;
      const sent = await t.submit(attempts[n], Number(n), t.solution(roundId).slice(0, score));
      assert.equal(sent.body.score, timeMs > 80_000 ? 0 : score);
    }
    t.clock.time = t0 + 90_000;
    return attempts;
  }
  return { ...t, join, act, raw, play, doc, playRound };
}
const keyOf = n => createHash("sha256").update(device(n)).digest("hex");

test("tournament: full flow with 5 players, byes, a tie and a no-show", async () => {
  const t = tsetup();
  assert.deepEqual((await t.join("Asha", 1)).body, { error: "no_tournament" });
  const created = await t.act("newTournament");
  assert.equal(created.status, 200);
  assert.equal(created.body.ok, true);
  assert.deepEqual(created.body.tournament, {
    id: created.body.tournament.id, phase: "lobby", roundNo: 0, roundName: "Warm-up", nextRoundName: "Warm-up",
    joined: [], remaining: 0, playing: 0, done: 0, eligible: 0, goInMs: null, matches: [], upcoming: [], seeds: [], champion: null,
  });
  const names = ["Asha", "Ravi", "Meera", "Kabir", "Zoya"];
  for (const [i, name] of names.entries()) {
    t.clock.time += 1;
    assert.deepEqual((await t.join(name, i + 1)).body, { ok: true, name });
  }
  assert.deepEqual((await t.join("Another Name", 1)).body, { ok: true, name: "Asha" }, "same device: stored name kept");
  const lobby = (await t.state(1)).body.tournament;
  assert.deepEqual(lobby, {
    id: lobby.id, phase: "lobby", roundNo: 0, roundName: "Warm-up", nextRoundName: "Warm-up", joinedCount: 5, champion: null, goInMs: null,
    me: { name: "Asha", seed: null, alive: true, bye: false, opponent: null, canPlay: false, ready: false, played: null, last: null, champion: false },
  });
  assert.equal((await t.state(99)).body.tournament.me, null);
  assert.equal((await t.play(1)).body.error, "closed", "no round to play in the lobby");

  // Warm-up: everyone eligible, name taken from the registration.
  const warm = await t.act("startRound");
  assert.deepEqual([warm.body.tournament.phase, warm.body.tournament.roundNo, warm.body.tournament.roundName, warm.body.open], ["round", 0, "Warm-up", true]);
  assert.equal((await t.state(1)).body.tournament.me.canPlay, true);
  assert.equal((await t.play(99)).body.error, "not_eligible", "not joined");
  // Seeds: Meera 1 (30), Asha 2 (20, 30 s), Ravi 3 (20, 40 s), Zoya 4 (5), Kabir 5 (never submits)
  await t.playRound({ 1: { score: 20, timeMs: 30_000 }, 2: { score: 20, timeMs: 40_000 }, 3: { score: 30, timeMs: 50_000 }, 5: { score: 5, timeMs: 10_000 }, 4: { score: null } });
  const live = (await t.board()).body;
  assert.ok(live.players.every(p => p.score === null && p.timeMs === null && p.attempted === null), "no scores during a live round");
  assert.deepEqual(live.players.map(p => p.name), ["Asha", "Kabir", "Meera", "Ravi", "Zoya"]);
  assert.deepEqual([live.tournament.playing, live.tournament.done], [1, 4]);
  assert.equal((await t.state(1)).body.tournament.me.canPlay, false, "already started");
  assert.deepEqual((await t.state(1)).body.tournament.me.played, { status: "done", score: 20, attempted: 20, total: 60 });

  const seeded = (await t.act("finishRound")).body;
  assert.equal(seeded.open, false, "game round closed");
  const tb = seeded.tournament;
  assert.deepEqual([tb.phase, tb.roundNo, tb.roundName, tb.nextRoundName], ["between", 0, "Warm-up", "Quarter-finals"]);
  assert.deepEqual(tb.seeds, [
    { seed: 1, name: "Meera", score: 30, timeMs: 50_000 }, { seed: 2, name: "Asha", score: 20, timeMs: 30_000 },
    { seed: 3, name: "Ravi", score: 20, timeMs: 40_000 }, { seed: 4, name: "Zoya", score: 5, timeMs: 10_000 },
    { seed: 5, name: "Kabir", score: 0, timeMs: null },
  ]);
  assert.deepEqual(tb.upcoming, [{ a: "Meera", b: null }, { a: "Zoya", b: "Kabir" }, { a: "Asha", b: null }, { a: "Ravi", b: null }]);
  assert.deepEqual(tb.matches, []);
  assert.equal(seeded.players[0].name, "Meera", "warm-up scores are shown after finishRound");
  const zoya = (await t.state(5)).body.tournament;
  assert.deepEqual([zoya.nextRoundName, zoya.me.seed, zoya.me.bye, zoya.me.opponent, zoya.me.canPlay], ["Quarter-finals", 4, false, "Kabir", false]);
  const meera = (await t.state(3)).body.tournament.me;
  assert.deepEqual([meera.bye, meera.opponent, meera.last], [true, null, null], "between rounds: bye describes the upcoming round");
  assert.equal((await t.play(1)).body.error, "device_used", "the finished warm-up is still the current game round");

  // Quarter-finals: only Zoya v Kabir play. Kabir does not show up.
  const qf = (await t.act("startRound")).body.tournament;
  assert.deepEqual([qf.phase, qf.roundNo, qf.roundName], ["round", 1, "Quarter-finals"]);
  assert.deepEqual(qf.matches[1], {
    a: { name: "Zoya", seed: 4, score: null, timeMs: null, status: "waiting" },
    b: { name: "Kabir", seed: 5, score: null, timeMs: null, status: "waiting" }, winner: null,
  });
  assert.deepEqual(qf.matches[0].b, null);
  assert.equal(qf.matches[0].winner, "a", "a bye is already won");
  assert.equal((await t.play(3)).body.error, "not_eligible", "bye player during the bye round");
  assert.equal((await t.state(3)).body.tournament.me.canPlay, false);
  assert.equal((await t.state(5)).body.tournament.me.canPlay, true);
  await t.playRound({ 5: { score: 0, timeMs: 20_000 } });
  const qfLive = (await t.board()).body.tournament.matches[1];
  assert.deepEqual([qfLive.a.status, qfLive.a.score, qfLive.b.status, qfLive.winner], ["done", null, "waiting", null]);
  const afterQf = (await t.act("finishRound")).body.tournament;
  assert.deepEqual(afterQf.matches[1], {
    a: { name: "Zoya", seed: 4, score: 0, timeMs: 20_000, status: "done" },
    b: { name: "Kabir", seed: 5, score: 0, timeMs: null, status: "waiting" }, winner: "a",
  });
  assert.deepEqual([afterQf.remaining, afterQf.nextRoundName], [4, "Semi-finals"]);
  assert.deepEqual(afterQf.upcoming, [{ a: "Meera", b: "Zoya" }, { a: "Asha", b: "Ravi" }]);
  const kabir = (await t.state(4)).body.tournament.me;
  assert.deepEqual([kabir.alive, kabir.last], [false, { roundName: "Quarter-finals", won: false, bye: false, myScore: 0, oppScore: 0, oppName: "Zoya" }]);
  assert.deepEqual((await t.state(3)).body.tournament.me.last, { roundName: "Quarter-finals", won: true, bye: true, myScore: null, oppScore: null, oppName: null });

  // Semi-finals: Asha v Ravi tie on score, Ravi faster.
  await t.act("startRound");
  assert.equal((await t.play(4)).body.error, "not_eligible", "knocked out");
  await t.playRound({ 3: { score: 25, timeMs: 50_000 }, 5: { score: 10, timeMs: 50_000 }, 1: { score: 15, timeMs: 45_000 }, 2: { score: 15, timeMs: 44_000 } });
  const sf = (await t.act("finishRound")).body.tournament;
  assert.deepEqual(sf.matches.map(m => m.winner), ["a", "b"]);
  assert.deepEqual(sf.upcoming, [{ a: "Meera", b: "Ravi" }]);
  assert.equal(sf.nextRoundName, "Final");
  assert.equal((await t.state(3)).body.tournament.me.opponent, "Ravi");

  // Final: both no-show, better seed (Meera, 1) wins.
  const final = (await t.act("startRound")).body.tournament;
  assert.deepEqual([final.roundName, final.roundNo], ["Final", 3]);
  const done = (await t.act("finishRound")).body.tournament;
  assert.deepEqual([done.phase, done.champion, done.remaining, done.nextRoundName, done.upcoming], ["done", "Meera", 1, null, []]);
  const champ = (await t.state(3)).body.tournament;
  assert.deepEqual([champ.champion, champ.me.champion, champ.me.alive, champ.me.last.won], ["Meera", true, true, true]);
  assert.equal((await t.state(2)).body.tournament.me.champion, false);
  assert.equal((await t.act("startRound")).body.error, "wrong_phase");
  assert.equal((await t.act("finishRound")).body.error, "wrong_phase");

  // Back to free play.
  const ended = await t.act("endTournament");
  assert.deepEqual([ended.status, ended.body.ok, ended.body.tournament], [200, true, null]);
  assert.equal((await t.state(1)).body.tournament, null);
  assert.equal((await t.act("endTournament")).status, 200, "ending twice is harmless");
  await t.openRound();
  assert.equal((await t.play(1)).body.error, "invalid_name", "free play needs a name again");
  assert.equal((await t.start("Asha", 1)).status, 200);
});

test("tournament: join rules", async () => {
  const t = tsetup();
  await t.act("newTournament");
  assert.deepEqual((await t.post({ action: "join", name: "Asha", deviceId: "x" })).body, { error: "invalid_device" });
  assert.deepEqual((await t.post({ action: "join", name: "A", deviceId: device(1) })).body, { error: "invalid_name" });
  assert.deepEqual((await t.post({ action: "join", deviceId: device(1) })).body, { error: "invalid_name" });
  assert.equal((await t.join("Asha Rao", 1)).status, 200);
  const taken = await t.join(" ASHA   rao ", 2);
  assert.deepEqual([taken.status, taken.body], [409, { error: "name_taken" }]);
  assert.equal((await t.join("Ravi", 2)).status, 200);
  await t.act("startRound");
  assert.deepEqual((await t.join("Late", 3)).body, { error: "not_lobby" });
  assert.deepEqual((await t.join("Other", 1)).body, { error: "not_lobby" }, "phase is checked before the idempotent answer");
});

test("tournament: 256 players max", async () => {
  const t = tsetup();
  await t.act("newTournament");
  for (let i = 0; i < 256; i++) assert.equal((await t.join(`Player ${i}`, i)).status, 200);
  const full = await t.join("One Too Many", 999);
  assert.deepEqual([full.status, full.body], [409, { error: "full" }]);
  assert.equal((await t.join("Renamed", 7)).body.name, "Player 7", "an existing player is not refused");
  const started = (await t.act("startRound")).body.tournament;
  assert.equal(started.joined.length, 256);
});

test("tournament: 45 simultaneous joins, duplicate names and devices", async () => {
  const t = tsetup();
  await t.act("newTournament");
  const joins = await Promise.all([
    ...Array.from({ length: 45 }, (_, i) => t.join(`Player ${i}`, i)),
    ...Array.from({ length: 6 }, (_, i) => t.join("Same Name", 100 + i)),
    ...Array.from({ length: 6 }, (_, i) => t.join(`Device Racer ${i}`, 200)),
  ]);
  assert.ok(joins.slice(0, 45).every(r => r.status === 200));
  const same = joins.slice(45, 51);
  assert.equal(same.filter(r => r.status === 200).length, 1);
  assert.equal(same.filter(r => r.body.error === "name_taken").length, 5);
  const racers = joins.slice(51);
  assert.ok(racers.every(r => r.status === 200));
  assert.equal(new Set(racers.map(r => r.body.name)).size, 1, "one name wins for the device; the rest get it back");
  const board = (await t.board()).body.tournament;
  assert.equal(board.joined.length, 47);
  assert.equal((await t.state(0)).body.tournament.joinedCount, 47);
  assert.ok(t.db.stats.retries > 0, "the fake must really have produced conflicts");
});

test("tournament: removePlayer frees the name and the device", async () => {
  const t = tsetup();
  assert.deepEqual((await t.act("removePlayer", { name: "Asha" })).body, { error: "no_tournament" });
  await t.act("newTournament");
  await t.join("Asha", 1);
  await t.join("Ravi", 2);
  assert.deepEqual((await t.act("removePlayer", { name: "Nobody" })).body, { error: "not_found" });
  assert.equal((await t.act("removePlayer", { name: "Nobody" })).status, 404);
  assert.deepEqual((await t.act("removePlayer", { name: "x" })).body, { error: "invalid_name" });
  const removed = await t.act("removePlayer", { name: " asha " });
  assert.deepEqual([removed.status, removed.body.ok, removed.body.tournament.joined], [200, true, ["Ravi"]]);
  assert.equal((await t.state(1)).body.tournament.me, null);
  assert.equal((await t.join("Asha", 3)).status, 200, "name is free again");
  assert.deepEqual((await t.join("New Me", 1)).body, { ok: true, name: "New Me" }, "device is free again");
  await t.act("startRound");
  assert.deepEqual((await t.act("removePlayer", { name: "Ravi" })).body, { error: "not_lobby" });
});

test("tournament: startRound and finishRound phases and double clicks", async () => {
  const t = tsetup();
  assert.deepEqual((await t.act("startRound")).body, { error: "no_tournament" });
  assert.deepEqual((await t.act("finishRound")).body, { error: "no_tournament" });
  assert.deepEqual((await t.act("endTournament")).body, { error: "no_tournament" });
  await t.act("newTournament");
  assert.deepEqual((await t.act("finishRound")).body, { error: "wrong_phase" });
  assert.deepEqual((await t.act("startRound")).body, { error: "too_few" });
  await t.join("Asha", 1);
  assert.equal((await t.act("startRound")).status, 409);
  await t.join("Ravi", 2);
  await t.join("Meera", 3);
  const starts = await Promise.all([1, 2, 3].map(() => t.act("startRound")));
  assert.deepEqual(starts.map(r => r.status).sort(), [200, 409, 409]);
  assert.ok(starts.filter(r => r.status === 409).every(r => r.body.error === "wrong_phase"));
  const roundId = t.doc().gameRoundId;
  assert.equal(t.db.docs.get("quickmath_meta/current").data.roundId, roundId);
  assert.deepEqual(t.db.docs.get(`quickmath_rounds/${roundId}`).data.eligible.sort(), [1, 2, 3].map(keyOf).sort());

  // Still playing: refused until force, or until 85 s have passed.
  const a = (await t.play(1)).body.attemptId;
  await t.play(2);
  t.clock.time += 30_000;
  await t.submit(a, 1, t.solution(roundId).slice(0, 4));
  const busy = await t.act("finishRound");
  assert.deepEqual([busy.status, busy.body], [409, { error: "still_playing", playing: 1 }]);
  assert.equal(t.doc().phase, "round");
  t.clock.time += 54_999; // device 2 started 84.999 s ago
  assert.equal((await t.act("finishRound")).body.error, "still_playing");
  const forced = await Promise.all([t.act("finishRound", { force: true }), t.act("finishRound", { force: true })]);
  assert.deepEqual(forced.map(r => r.status).sort(), [200, 409]);
  assert.equal(forced.find(r => r.status === 409).body.error, "wrong_phase");
  const doc = t.doc();
  assert.deepEqual([doc.phase, doc.roundNo, doc.bracket.length], ["between", 0, 1]);
  assert.deepEqual(doc.players.map(p => [p.name, p.seed]).sort((x, y) => x[1] - y[1]), [["Asha", 1], ["Meera", 2], ["Ravi", 3]]);
  assert.equal((await t.play(3)).body.error, "closed", "between rounds nobody can start");
  const twice = await Promise.all([t.act("startRound"), t.act("startRound")]);
  assert.deepEqual(twice.map(r => r.status).sort(), [200, 409]);
  assert.equal(t.doc().roundNo, 1);
  assert.equal(t.doc().roundName, "Semi-finals", "3 players: 4 bracket slots");
});

test("tournament: a late submission counts as a no-show", async () => {
  const t = tsetup();
  await t.act("newTournament");
  await t.join("Asha", 1);
  await t.join("Ravi", 2);
  await t.act("startRound");
  await t.playRound({ 1: { score: 10, timeMs: 10_000 }, 2: { score: 5, timeMs: 10_000 } });
  await t.act("finishRound");
  assert.equal((await t.act("startRound")).body.tournament.roundName, "Final");
  // Asha (seed 1) submits late with everything right; Ravi scores 1 on time.
  await t.playRound({ 1: { score: 60, timeMs: 81_000 }, 2: { score: 1, timeMs: 50_000 } });
  const done = (await t.act("finishRound")).body.tournament;
  assert.equal(done.champion, "Ravi");
  assert.deepEqual([done.matches[0].a.score, done.matches[0].a.timeMs], [0, null]);
});

test("tournament: free play is blocked while active; newTournament closes an open round", async () => {
  const t = tsetup();
  await t.openRound();
  assert.equal((await t.start("Asha", 1)).status, 200);
  const created = (await t.act("newTournament")).body;
  assert.equal(created.open, false);
  await t.openRound();
  assert.deepEqual((await t.start("Ravi", 2)).body, { error: "closed" });
  assert.equal((await t.state(2)).body.tournament.me, null);
});

test("tournament: ending mid-round closes the tournament's game round", async () => {
  const t = tsetup();
  await t.act("newTournament");
  await t.join("Asha", 1);
  await t.join("Ravi", 2);
  await t.act("startRound");
  const ended = (await t.act("endTournament")).body;
  assert.deepEqual([ended.open, ended.tournament], [false, null]);
  assert.equal(t.doc().active, false);
  assert.deepEqual((await t.start("Asha", 1)).body, { error: "closed" });
});

test("tournament: eligibility is part of the start transaction", async () => {
  const t = tsetup();
  await t.act("newTournament");
  for (const n of [1, 2, 3]) await t.join(`P${n}`, n);
  await t.act("startRound");
  // A start racing with finishRound either lands before it or is refused.
  const [started, finished] = await Promise.all([t.play(1), t.act("finishRound", { force: true })]);
  assert.equal(finished.status, 200);
  if (started.status === 200) {
    assert.ok(t.db.docs.has(`quickmath_rounds/${t.doc().gameRoundId}/attempts/${started.body.attemptId}`));
  } else {
    assert.equal(started.body.error, "closed");
  }
  // Knockout round: seed 1 has a bye in a 3-player bracket.
  await t.act("startRound");
  const bye = t.doc().players.find(p => p.seed === 1);
  const n = [1, 2, 3].find(i => keyOf(i) === bye.key);
  assert.equal((await t.play(n)).body.error, "not_eligible");
});

test("tournament: new actions need the admin key", async () => {
  const t = tsetup();
  for (const action of ["newTournament", "removePlayer", "startRound", "finishRound", "endTournament"]) {
    assert.equal((await t.post({ action, name: "Asha" })).status, 401, action);
    assert.equal((await t.post({ action, name: "Asha" }, { "X-Admin-Key": "wrong" })).status, 401, action);
  }
  assert.equal(t.db.docs.size, 0);
});

test("tournament: ready, shared start, early submit refused, reload resumes", async () => {
  const t = tsetup();
  await t.raw("newTournament");
  for (const [i, name] of ["Asha", "Ravi", "Meera"].entries()) { t.clock.time += 1; await t.join(name, i + 1); }
  await t.raw("startRound");
  const roundId = t.doc().gameRoundId;
  const first = await t.play(1);
  assert.deepEqual([first.status, first.body.goInMs], [200, null], "ready, no go signal yet");
  const me = (await t.state(1)).body.tournament;
  assert.deepEqual([me.goInMs, me.me.ready, me.me.canPlay], [null, true, true]);
  const early = await t.submit(first.body.attemptId, 1, t.solution(roundId).slice(0, 5));
  assert.deepEqual([early.status, early.body.error], [409, "not_started"]);
  t.clock.time += 3_000;
  await t.play(2);
  const waiting = (await t.board()).body.tournament;
  assert.deepEqual([waiting.playing, waiting.eligible, waiting.goInMs], [2, 3, null], "two of three ready: no go");
  assert.deepEqual((await t.raw("finishRound")).body, { error: "still_playing", playing: 2 });
  t.clock.time += 2_000;
  await t.play(3);
  const go0 = t.clock.time;
  const all = (await t.board()).body.tournament;
  assert.deepEqual([all.playing, all.eligible, all.goInMs], [3, 3, 0], "all ready: the board poll gives the go signal");
  t.clock.time += 1_000;
  await t.raw("go");
  assert.equal((await t.state(2)).body.tournament.goInMs, -1_000, "a second signal does not move the start");
  const again = await t.play(1);
  assert.deepEqual([again.status, again.body.attemptId, again.body.goInMs], [200, first.body.attemptId, -1_000], "reload gets the same attempt");
  t.clock.time = go0 + 30_000;
  const sent = await t.submit(first.body.attemptId, 1, t.solution(roundId).slice(0, 12));
  assert.deepEqual([sent.status, sent.body.score, sent.body.timeMs], [200, 12, 30_000], "time counts from the shared start");
  assert.equal((await t.play(1)).body.error, "device_used", "no way back in after submitting");
  t.clock.time = go0 + 81_000;
  const late = await t.submit((await t.play(2)).body.attemptId, 2, t.solution(roundId).slice(0, 20));
  assert.deepEqual([late.body.score, late.body.late], [0, true], "late is measured from the shared start, not the ready tap");
});

test("tournament: host can give the go signal before everyone is ready", async () => {
  const t = tsetup();
  await t.raw("newTournament");
  for (const [i, name] of ["Asha", "Ravi"].entries()) { t.clock.time += 1; await t.join(name, i + 1); }
  assert.equal((await t.raw("go")).body.error, "wrong_phase");
  await t.raw("startRound");
  await t.play(1);
  assert.equal((await t.raw("go")).body.tournament.goInMs, 0);
  t.clock.time += 20_000;
  assert.equal((await t.play(2)).body.goInMs, -20_000, "a late player joins the running clock");
  assert.equal((await t.post({ action: "go" })).status, 401);
});
