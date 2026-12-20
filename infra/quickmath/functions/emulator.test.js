// Drives the real HTTP function against the Firestore emulator.
// Run with: npm run test:emulator
import test from "node:test";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const projectId = "demo-quickmath";
if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error("Run only via the Firebase emulator");
initializeApp({ projectId });
const db = getFirestore();
const endpoint = `http://127.0.0.1:5002/${projectId}/asia-south1/quickMath`;
const KEY = process.env.QUICKMATH_ADMIN_KEY ?? "local-admin-key";
const Origin = "http://localhost:3000";
const device = n => `emulator-device-${n}`;

async function read(response) { return { status: response.status, headers: response.headers, body: await response.json() }; }
const get = async (query, headers = {}) => read(await fetch(`${endpoint}?${new URLSearchParams(query)}`, { headers: { Origin, ...headers } }));
const post = async (body, headers = {}) => read(await fetch(endpoint, { method: "POST", headers: { Origin, "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) }));
const admin = action => post({ action }, { "X-Admin-Key": KEY });
const start = (name, n) => post({ action: "start", name, deviceId: device(n) });
const submit = (attemptId, n, answers) => post({ action: "submit", attemptId, deviceId: device(n), answers });

test("a full live round with 45 simultaneous players", async () => {
  assert.equal((await post({ action: "newRound" })).status, 401);
  assert.equal((await post({ action: "newRound" }, { "X-Admin-Key": "wrong" })).status, 401);
  const { roundId } = (await admin("newRound")).body;
  assert.equal((await start("Early", 0)).body.error, "closed");
  assert.equal((await admin("open")).body.open, true);

  const started = await Promise.all(Array.from({ length: 45 }, (_, i) => start(`Player ${i}`, i)));
  assert.deepEqual([...new Set(started.map(r => r.status))], [200]);
  assert.equal(new Set(started.map(r => r.body.attemptId)).size, 45);
  assert.equal(started[7].body.questions.length, 60);

  const sameDevice = await Promise.all(Array.from({ length: 10 }, (_, i) => start(`Racer ${i}`, "race")));
  assert.deepEqual(sameDevice.map(r => r.status).sort(), [200, ...Array(9).fill(409)]);
  assert.equal(sameDevice.filter(r => r.body.error === "device_used").length, 9);
  const sameName = await Promise.all(Array.from({ length: 10 }, (_, i) => start("One Name", `name-${i}`)));
  assert.deepEqual(sameName.map(r => r.status).sort(), [200, ...Array(9).fill(409)]);
  assert.equal(sameName.filter(r => r.body.error === "name_taken").length, 9);

  const expected = (await db.doc(`quickmath_rounds/${roundId}`).get()).data().answers;
  const solution = expected.map((value, i) => ({ id: i + 1, value: String(value) }));
  assert.equal((await submit(started[0].body.attemptId, 1, solution)).status, 403);
  await db.doc(`quickmath_rounds/${roundId}/attempts/${started[44].body.attemptId}`).update({ startedAt: Date.now() - 90_000 });
  await admin("close");
  assert.equal((await start("Too Slow", "slow")).body.error, "closed");
  const submitted = await Promise.all(started.map((r, i) => submit(r.body.attemptId, i, solution.slice(0, i))));
  submitted.slice(0, 44).forEach(({ status, body }, i) => {
    assert.equal(status, 200);
    assert.deepEqual([body.score, body.attempted, body.late], [i, i, false]);
  });
  assert.deepEqual([submitted[44].status, submitted[44].body.score, submitted[44].body.late], [200, 0, true]);
  const again = await submit(started[5].body.attemptId, 5, solution);
  assert.deepEqual([again.status, again.body.error, again.body.score], [409, "already_submitted", 5]);

  const state = await get({ action: "state", deviceId: device(5) });
  assert.deepEqual(state.body, { open: false, roundId, durationMs: 60000, total: 60, played: { status: "done", score: 5, attempted: 5, total: 60 }, tournament: null });
  const board = (await get({ action: "board" }, { "X-Admin-Key": KEY })).body;
  assert.deepEqual(board.counts, { playing: 2, done: 45 });
  assert.deepEqual(board.players.slice(0, 3).map(p => p.name), ["Player 43", "Player 42", "Player 41"]);

  await admin("newRound");
  await admin("open");
  assert.equal((await start("Player 5", 5)).status, 200);
  assert.equal((await db.collection(`quickmath_rounds/${roundId}/attempts`).get()).size, 47);
});
test("a full knockout tournament with 23 players", async () => {
  const dev = n => `tour-device-${n}`;
  const keyOf = n => createHash("sha256").update(dev(n)).digest("hex");
  const join = (name, n) => post({ action: "join", name, deviceId: dev(n) });
  const raw = (action, extra = {}) => post({ action, ...extra }, { "X-Admin-Key": KEY });
  // The go signal follows startRound at once, then the shared start is 5 s later.
  const act = async (action, extra = {}) => {
    const reply = await raw(action, extra);
    if (action === "startRound" && reply.status === 200) {
      await raw("go");
      await new Promise(resolve => setTimeout(resolve, 5200));
    }
    return reply;
  };
  const play = n => post({ action: "start", deviceId: dev(n) });
  const tsubmit = (attemptId, n, answers) => post({ action: "submit", attemptId, deviceId: dev(n), answers });
  const me = async n => (await get({ action: "state", deviceId: dev(n) })).body.tournament;
  const tdoc = async () => (await db.doc("quickmath_meta/tournament").get()).data();
  const answersOf = async roundId => (await db.doc(`quickmath_rounds/${roundId}`).get()).data().answers.map((value, i) => ({ id: i + 1, value: String(value) }));
  const deviceOf = new Map(Array.from({ length: 23 }, (_, n) => [keyOf(n), n]));

  assert.equal((await post({ action: "newTournament" })).status, 401);
  const created = await act("newTournament");
  assert.deepEqual([created.status, created.body.ok, created.body.tournament.phase], [200, true, "lobby"]);

  // 23 players join at once, with a name race and a device race alongside.
  const joins = await Promise.all([
    ...Array.from({ length: 23 }, (_, n) => join(`Player ${n}`, n)),
    ...Array.from({ length: 5 }, (_, i) => join("Twin Name", 100 + i)),
    ...Array.from({ length: 5 }, (_, i) => join(`Racer ${i}`, 200)),
  ]);
  assert.ok(joins.slice(0, 23).every(r => r.status === 200), JSON.stringify(joins.map(r => r.body)));
  assert.deepEqual(joins.slice(23, 28).map(r => r.status).sort(), [200, 409, 409, 409, 409]);
  assert.equal(joins.slice(23, 28).filter(r => r.body.error === "name_taken").length, 4);
  assert.ok(joins.slice(28).every(r => r.status === 200));
  const racerName = joins[28].body.name;
  assert.ok(joins.slice(28).every(r => r.body.name === racerName), "one name per device");
  assert.equal((await me(0)).joinedCount, 25);
  assert.equal((await act("removePlayer", { name: "Twin Name" })).body.tournament.joined.length, 24);
  const removed = await act("removePlayer", { name: racerName });
  assert.deepEqual([...removed.body.tournament.joined].sort(), Array.from({ length: 23 }, (_, n) => `Player ${n}`).sort());
  assert.equal(removed.body.tournament.joined.length, 23);
  assert.equal((await me(200)).me, null);
  assert.equal((await act("removePlayer", { name: racerName })).status, 404);

  // Warm-up: seeds by score; Player 22 never shows up and is seeded last.
  const warm = await Promise.all([act("startRound"), act("startRound")]);
  assert.deepEqual(warm.map(r => r.status).sort(), [200, 409], "double click");
  let t = await tdoc();
  assert.equal(t.players.length, 23);
  const warmAnswers = await answersOf(t.gameRoundId);
  assert.equal((await play(200)).body.error, "not_eligible", "removed in the lobby");
  assert.equal((await play(999)).body.error, "not_eligible", "never joined");
  const warmStarts = await Promise.all(Array.from({ length: 22 }, (_, n) => play(n)));
  assert.ok(warmStarts.every(r => r.status === 200), JSON.stringify(warmStarts.map(r => r.body.error)));
  assert.equal((await play(0)).body.attemptId, warmStarts[0].body.attemptId, "a reload gets its own attempt back");
  const live = (await get({ action: "board" }, { "X-Admin-Key": KEY })).body;
  assert.ok(live.players.every(p => p.score === null), "no scores during the warm-up");
  await Promise.all(warmStarts.map((r, n) => tsubmit(r.body.attemptId, n, warmAnswers.slice(0, 40 - n))));
  const seeded = (await act("finishRound")).body.tournament;
  assert.deepEqual([seeded.phase, seeded.roundNo, seeded.nextRoundName], ["between", 0, "Round of 32"]);
  assert.deepEqual(seeded.seeds.map(s => s.name), Array.from({ length: 23 }, (_, n) => `Player ${n}`));
  assert.deepEqual(seeded.seeds[22], { seed: 23, name: "Player 22", score: 0, timeMs: null });
  assert.equal(seeded.upcoming.length, 16);
  assert.deepEqual(seeded.upcoming.filter(m => m.b === null).map(m => m.a).sort(), Array.from({ length: 9 }, (_, n) => `Player ${n}`).sort());
  const top = await me(0);
  assert.deepEqual([top.me.seed, top.me.bye, top.me.opponent], [1, true, null]);
  assert.equal((await me(9)).me.opponent, "Player 22");

  // Knockout rounds. Default: the better seed scores more. Overrides by seed:
  // { skip } = no-show, { score, ageMs } = fixed score and time.
  async function knockout(name, overrides = {}, checks = async () => {}) {
    const startedRound = await act("startRound");
    assert.equal(startedRound.status, 200, JSON.stringify(startedRound.body));
    t = await tdoc();
    assert.equal(t.roundName, name);
    const answers = await answersOf(t.gameRoundId);
    const seed = new Map(t.players.map(p => [p.key, p.seed]));
    const plan = t.bracket[t.roundNo - 1].matches.filter(m => m.b !== null)
      .flatMap(m => [m.a, m.b]).map(key => ({ n: deviceOf.get(key), seed: seed.get(key), score: 50 - seed.get(key), ...overrides[seed.get(key)] }))
      .filter(p => !p.skip);
    const starts = await Promise.all(plan.map(p => play(p.n)));
    assert.ok(starts.every(r => r.status === 200), JSON.stringify(starts.map(r => r.body)));
    const board = (await get({ action: "board" }, { "X-Admin-Key": KEY })).body.tournament;
    assert.ok(board.matches.every(m => m.a.score === null && (m.b === null || m.b.score === null)), "no scores in a live round");
    await checks();
    // Everyone shares one start, so time is decided by who sends first: ageMs gives the order.
    await Promise.all(plan.map((p, i) => (p.ageMs ? null : tsubmit(starts[i].body.attemptId, p.n, answers.slice(0, p.score)))));
    for (const p of plan.filter(entry => entry.ageMs).sort((a, b) => a.ageMs - b.ageMs)) {
      await tsubmit(starts[plan.indexOf(p)].body.attemptId, p.n, answers.slice(0, p.score));
      await new Promise(resolve => setTimeout(resolve, 300));
    }
    const finished = await Promise.all([act("finishRound"), act("finishRound")]);
    assert.deepEqual(finished.map(r => r.status).sort(), [200, 409], "double click");
    assert.equal(finished.find(r => r.status === 409).body.error, "wrong_phase");
    return finished.find(r => r.status === 200).body.tournament;
  }

  // Round of 32: seed 1 has a bye and is refused; seed 11 (Player 10) is a no-show and loses to seed 22.
  const r32 = await knockout("Round of 32", { 11: { skip: true }, 22: { score: 1 } }, async () => {
    assert.equal((await play(0)).body.error, "not_eligible", "bye round");
    assert.equal((await me(0)).me.canPlay, false);
  });
  const noShow = r32.matches.find(m => m.a.name === "Player 10");
  assert.deepEqual([noShow.winner, noShow.a.status, noShow.a.score, noShow.b.name, noShow.b.score], ["b", "waiting", 0, "Player 21", 1]);
  assert.equal(r32.matches.filter(m => m.b === null).length, 9);
  assert.equal(r32.remaining, 16);
  assert.deepEqual((await me(10)).me.last, { roundName: "Round of 32", won: false, bye: false, myScore: 0, oppScore: 1, oppName: "Player 21" });
  assert.equal((await me(0)).me.last.bye, true);

  // Round of 16: seed 1 v seed 16 tie on score, seed 16 faster; the knocked-out Player 10 is refused.
  const r16 = await knockout("Round of 16", { 1: { score: 30, ageMs: 40_000 }, 16: { score: 30, ageMs: 10_000 } }, async () => {
    assert.equal((await play(10)).body.error, "not_eligible", "knocked out");
  });
  const tie = r16.matches.find(m => m.a.name === "Player 0");
  assert.equal(tie.winner, "b");
  assert.equal(tie.a.score, tie.b.score);
  assert.ok(tie.b.timeMs < tie.a.timeMs);
  assert.equal((await me(0)).me.alive, false);

  // Quarter-finals: one player keeps playing, finishRound waits for them.
  const qfStart = await act("startRound");
  assert.equal(qfStart.body.tournament.roundName, "Quarter-finals");
  t = await tdoc();
  const qfAnswers = await answersOf(t.gameRoundId);
  const qfPlayers = t.bracket[2].matches.flatMap(m => [m.a, m.b]).map(key => deviceOf.get(key));
  const seedOfDevice = n => t.players.find(p => p.key === keyOf(n)).seed;
  const qfStarts = await Promise.all(qfPlayers.map(play));
  await Promise.all(qfPlayers.slice(1).map((n, i) => tsubmit(qfStarts[i + 1].body.attemptId, n, qfAnswers.slice(0, 50 - seedOfDevice(n)))));
  assert.deepEqual((await act("finishRound")).body, { error: "still_playing", playing: 1 });
  await tsubmit(qfStarts[0].body.attemptId, qfPlayers[0], qfAnswers.slice(0, 50 - seedOfDevice(qfPlayers[0])));
  const qf = (await act("finishRound")).body.tournament;
  assert.equal(qf.nextRoundName, "Semi-finals");

  await knockout("Semi-finals");
  const between = await me(1);
  assert.deepEqual([between.nextRoundName, between.me.opponent], ["Final", "Player 3"]);
  const final = await knockout("Final");
  assert.deepEqual([final.phase, final.champion, final.remaining], ["done", "Player 1", 1]);
  t = await tdoc();
  assert.equal(t.bracket.length, 5, "ceil(log2 23) knockout rounds");
  const champ = await me(1);
  assert.deepEqual([champ.champion, champ.me.champion], ["Player 1", true]);
  assert.equal((await act("startRound")).body.error, "wrong_phase");

  // Back to free play.
  const ended = await act("endTournament");
  assert.deepEqual([ended.status, ended.body.tournament], [200, null]);
  const { roundId } = (await admin("newRound")).body;
  await admin("open");
  const free = await post({ action: "start", name: "Free Player", deviceId: dev(0) });
  assert.equal(free.status, 200);
  const freeAnswers = await answersOf(roundId);
  assert.equal((await tsubmit(free.body.attemptId, 0, freeAnswers.slice(0, 7))).body.score, 7);
  assert.equal((await get({ action: "state", deviceId: dev(0) })).body.tournament, null);
});
test("HTTP edge: CORS, body limit, bad input", async () => {
  const preflight = await fetch(endpoint, { method: "OPTIONS", headers: { Origin, "Access-Control-Request-Method": "GET", "Access-Control-Request-Headers": "x-admin-key" } });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get("access-control-allow-origin"), Origin);
  assert.match(preflight.headers.get("access-control-allow-headers"), /X-Admin-Key/);
  const refused = await get({ action: "state" }, { Origin: "https://evil.example" });
  assert.equal(refused.status, 403);
  assert.equal(refused.headers.get("access-control-allow-origin"), null);
  const ok = await get({ action: "state" });
  assert.equal(ok.headers.get("cache-control"), "no-store");
  assert.equal((await post({ action: "start", name: "x".repeat(40_000) })).status, 413);
  assert.equal((await post({ action: "nope" })).status, 400);
  assert.equal((await start("<script>", 99)).body.error, "invalid_name");
  await db.terminate();
});
