import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanTyping, gameReducer, INITIAL_PHASE, isValidName, normaliseAnswer, pollDelay, remainingMs, withRetries } from "./game.ts";
import { everyoneElse, formatClock, formatTime, keyFromHash, statusLine, topRows } from "./board.ts";

const questions = [{ id: 10, text: "1 + 1" }, { id: 11, text: "2 + 2" }, { id: 12, text: "3 + 3" }];
const attempt = { attemptId: "a", roundId: "r1", questions, durationMs: 60000 };
const run = (phase, ...events) => events.reduce(gameReducer, phase);
const state = (open, played = null, roundId = "r1") => ({ type: "state", state: { open, roundId, played } });
const playing = run(INITIAL_PHASE, state(true), { type: "count", count: 3 }, { type: "count", count: 2 }, { type: "starting" }, { type: "started", attempt, now: 1000 });

test("answers are normalised without guessing", () => {
  for (const [raw, expected] of [["85", "85"], [" 8 5 ", "85"], ["\u22127", "-7"], ["\u20137", "-7"], ["3,5", "3.5"], ["0,125", "0.125"], ["1,200", "1200"], ["1,20,000", "120000"], ["12.", "12"], [".5", ".5"], ["3/4", "3/4"], ["-", ""], ["", ""], ["abc", ""]]) {
    assert.equal(normaliseAnswer(raw), expected, raw);
  }
  assert.equal(cleanTyping("a1b2e"), "12");
  assert.equal(cleanTyping("9".repeat(50)).length, 16);
});

test("names are 2 to 40 characters after trimming", () => {
  assert(!isValidName(" a "));
  assert(isValidName("Jo"));
  assert(isValidName("x".repeat(40)));
  assert(!isValidName("x".repeat(41)));
});

test("a closed page moves to the name form when the round opens", () => {
  const closed = run(INITIAL_PHASE, state(false));
  assert.equal(closed.name, "closed");
  assert.equal(run(closed, { type: "stateFailed" }).trouble, true);
  assert.equal(run(closed, state(true)).name, "name");
  assert.equal(pollDelay("closed"), 3000);
  assert.equal(pollDelay("playing"), 0);
});

test("a used device sees its score, or that the attempt was lost", () => {
  const done = run(INITIAL_PHASE, state(true, { status: "done", score: 41, attempted: 44, total: 60 }));
  assert.deepEqual([done.name, done.already, done.score], ["result", true, { score: 41, attempted: 44, total: 60 }]);
  assert.equal(run(INITIAL_PHASE, state(true, { status: "playing" })).name, "lost");
});

test("the result stays until a different round opens", () => {
  const done = run(INITIAL_PHASE, state(true, { status: "done", score: 1, attempted: 1, total: 60 }));
  assert.equal(run(done, state(true)), done);
  assert.equal(run(done, state(false, null, "r2")), done);
  assert.equal(run(done, state(true, null, "r2")).name, "name");
});

test("start refusals go to the right screen", () => {
  const starting = run(INITIAL_PHASE, state(true), { type: "count", count: 1 }, { type: "starting" });
  assert.equal(run(starting, { type: "nameProblem", problem: "taken" }).problem, "taken");
  assert.equal(run(starting, { type: "roundClosed" }).name, "closed");
  assert.equal(run(starting, { type: "deviceUsed", status: "playing", score: null }).name, "lost");
  assert.equal(run(starting, { type: "deviceUsed", status: "done", score: 0 }).score.score, 0);
});

test("answers and skips advance, blanks do not, and the last one submits", () => {
  assert.equal(playing.endsAt, 61000);
  assert.equal(run(playing, { type: "answer", value: "" }), playing);
  const end = run(playing, { type: "answer", value: "2" }, { type: "skip" }, { type: "answer", value: "6" });
  assert.equal(end.name, "submitting");
  assert.deepEqual(end.answers, [{ id: 10, value: "2" }, { id: 12, value: "6" }]);
  assert.equal(run(end, { type: "expired" }), end);
});

test("time running out submits the answers given so far, once", () => {
  const ended = run(playing, { type: "answer", value: "2" }, { type: "expired" });
  assert.deepEqual([ended.name, ended.answers.length], ["submitting", 1]);
  assert.equal(run(ended, { type: "expired" }), ended);
  assert.equal(run(ended, { type: "answer", value: "4" }), ended);
  const result = run(ended, { type: "scored", roundId: "r1", score: { score: 1, attempted: 1, total: 60 } });
  assert.equal(run(result, { type: "resend" }), result);
  assert.equal(run(ended, { type: "unsent" }, { type: "resend" }).name, "submitting");
  assert.equal(remainingMs(61000, 60500), 500);
  assert.equal(remainingMs(61000, 99000), 0);
});

test("sending retries three times, and never after a success", async () => {
  const waits = [];
  let calls = 0;
  const wait = async ms => { waits.push(ms); };
  assert.equal(await withRetries(async () => { calls += 1; if (calls < 3) throw new Error("offline"); return "ok"; }, wait), "ok");
  assert.deepEqual([calls, waits], [3, [1000, 2000]]);
  calls = 0;
  await assert.rejects(withRetries(async () => { calls += 1; throw new Error("offline"); }, wait));
  assert.equal(calls, 4);
});

test("the board formats times, status and the top ten", () => {
  assert.deepEqual([47999, 0, 60000, 9000, null].map(formatTime), ["0:47", "0:00", "1:00", "0:09", ""]);
  assert.equal(formatClock(new Date(2026, 0, 1, 18, 5, 9)), "18:05:09");
  const players = Array.from({ length: 12 }, (_, index) => ({ name: `P${index}`, score: 50 - index, attempted: 50, timeMs: 47000, status: "done" }));
  const board = { open: true, roundId: "r", total: 60, durationMs: 60000, counts: { playing: 3, done: 12 }, players: [...players, { name: "Q", score: 0, attempted: 0, timeMs: null, status: "playing" }] };
  assert.equal(topRows(board).length, 10);
  assert.deepEqual(topRows(board)[0], { rank: 1, name: "P0", score: 50, time: "0:47" });
  assert.equal(statusLine(board), "Open: 3 playing, 12 finished");
  assert.equal(statusLine({ ...board, open: false }), "Closed");
  assert.equal(statusLine({ ...board, open: false, counts: { playing: 0, done: 0 } }), "Waiting to open");
  assert.equal(everyoneElse(board), "2 more finished · 3 still playing");
  assert.equal(everyoneElse({ ...board, counts: { playing: 0, done: 4 } }), "");
});

test("the host key is read from the hash only", () => {
  assert.equal(keyFromHash("#key=abc123"), "abc123");
  assert.equal(keyFromHash("#key="), null);
  assert.equal(keyFromHash(""), null);
});

import { chipLayout, finalLine, matchLayout, playerView, realMatches, scoreLine, seedOf, throughTo, tournamentStatus, warmupStatuses } from "./tournament.ts";

const me = (over = {}) => ({ name: "Asha", seed: 3, alive: true, bye: false, opponent: null, canPlay: false, played: null, last: null, champion: false, ...over });
const tState = (over = {}) => ({ id: "t", phase: "lobby", roundNo: 0, roundName: "Warm-up", joinedCount: 9, me: null, ...over });

test("free play is untouched while there is no tournament", () => {
  const closed = run(INITIAL_PHASE, { type: "state", state: { open: false, roundId: null, played: null, tournament: null } });
  assert.equal(closed.name, "closed");
});

test("tournament state takes over the page and hands back when it ends", () => {
  const t = tState();
  const inTour = run(INITIAL_PHASE, { type: "state", state: { open: false, roundId: null, played: null, tournament: t } });
  assert.deepEqual([inTour.name, inTour.t, pollDelay("tournament")], ["tournament", t, 2000]);
  assert.equal(run(inTour, state(false)).name, "closed");
  const done = run(INITIAL_PHASE, state(true, { status: "done", score: 1, attempted: 1, total: 60 }));
  assert.equal(run(done, { type: "state", state: { open: false, roundId: "r1", played: null, tournament: t } }).name, "tournament");
});

test("a tournament attempt ends with answers in, not a score", () => {
  const inTour = run(INITIAL_PHASE, { type: "state", state: { open: true, roundId: "r1", played: null, tournament: tState({ phase: "round", me: me({ canPlay: true }) }) } });
  const play = run(inTour, { type: "count", count: 3 }, { type: "starting" }, { type: "started", attempt, now: 0 });
  assert.equal(play.attempt.tournament, true);
  const after = run(play, { type: "expired" }, { type: "scored", roundId: "r1", score: { score: 0, attempted: 0, total: 60 } });
  assert.deepEqual([after.name, after.answersIn], ["tournament", true]);
  const refused = run(inTour, { type: "count", count: 1 }, { type: "starting" }, { type: "nameProblem", problem: "network" });
  assert.equal(refused.name, "tournament");
});

test("each device sees its own tournament message", () => {
  const last = { roundName: "Quarter-finals", won: true, bye: false, myScore: 30, oppScore: 25, oppName: "Dev" };
  const cases = [
    [tState(), "join"],
    [tState({ me: me() }), "joined"],
    [tState({ phase: "round" }), "late"],
    [tState({ phase: "round", me: me({ canPlay: true, opponent: "Dev" }) }), "play"],
    [tState({ phase: "round", me: me({ played: { status: "done" } }) }), "answersIn"],
    [tState({ phase: "round", me: me({ played: { status: "playing" } }) }), "lost"],
    [tState({ phase: "round", roundNo: 1, me: me({ bye: true }) }), "bye"],
    [tState({ phase: "between", me: me({ opponent: "Dev" }) }), "seeded"],
    [tState({ phase: "between", roundNo: 2, me: me({ last }) }), "through"],
    [tState({ phase: "between", roundNo: 2, me: me({ alive: false, last: { ...last, won: false } }) }), "out"],
    [tState({ phase: "done", me: me({ champion: true }) }), "champion"],
    [tState({ phase: "done", champion: "Dev", me: me({ alive: false }) }), "winner"],
    [tState({ phase: "done" }), "winner"],
  ];
  for (const [t, kind] of cases) assert.equal(playerView(t).kind, kind, kind);
  assert.equal(playerView(tState({ phase: "done", champion: "Dev" })).name, "Dev");
  assert.equal(scoreLine(last), "You 30 · Dev 25");
  assert.equal(scoreLine({ ...last, bye: true }), "");
  assert.equal(throughTo("Semi-finals"), "the Semi-finals");
  assert.equal(throughTo(null), "the next round");
});

test("the board sizes grids to fit one screen", () => {
  assert.deepEqual(chipLayout(45), { cols: 5, font: 2.8 });
  assert.equal(Math.ceil(45 / chipLayout(45).cols), 9);
  assert.deepEqual(matchLayout(1), { cols: 1, scale: 2.6, compact: false });
  assert.equal(matchLayout(16).cols * 4, 16);
  assert.equal(matchLayout(32).compact, true);
  for (let n = 1; n <= 60; n += 1) assert(chipLayout(n).font >= 2.2);
});

test("the board formats tournament rounds", () => {
  const side = (name, seed, score) => ({ name, seed, score, timeMs: 1000, status: "done" });
  const t = { id: "t", phase: "done", roundNo: 4, roundName: "Final", nextRoundName: null, joined: ["A", "B"], remaining: 1, playing: 0, done: 2,
    matches: [{ a: side("Asha", 1, 38), b: side("Dev", 2, 42), winner: "b" }], upcoming: [], seeds: [{ seed: 7, name: "Kabir", score: 3, timeMs: 1 }], champion: "Dev" };
  assert.equal(finalLine(t), "Dev 42 · 38 Asha");
  assert.equal(tournamentStatus({ ...t, phase: "lobby" }), "2 joined");
  assert.equal(tournamentStatus({ ...t, phase: "round", roundName: "Final", playing: 1, done: 1 }), "Final: 1 playing, 1 finished");
  assert.equal(seedOf(t, "Kabir"), 7);
  assert.equal(seedOf(t, null), null);
  assert.equal(realMatches([...t.matches, { a: side("Z", 3, 0), b: null, winner: null }]).length, 1);
  assert.deepEqual(warmupStatuses(["A", "B", "C"], [{ name: "B", status: "playing" }, { name: "C", status: "done" }]).map(x => x.status), ["waiting", "playing", "done"]);
});

import { roundNameFor, seatRows, shortRound, stepper } from "./tournament.ts";

test("the stepper lists every round and marks where we are", () => {
  assert.deepEqual([2, 4, 8, 16, 64].map(roundNameFor), ["Final", "Semi-finals", "Quarter-finals", "Round of 16", "Round of 64"]);
  assert.equal(shortRound("Round of 16"), "R16");
  const steps = stepper(tState({ phase: "round", roundNo: 2, roundName: "Quarter-finals", joinedCount: 9, me: me() }));
  assert.deepEqual(steps.map(step => step.short), ["Warm-up", "R16", "QF", "SF", "Final"]);
  assert.deepEqual(steps.map(step => step.state), ["done", "done", "current", "todo", "todo"]);
  assert.equal(stepper(tState({ phase: "between", roundNo: 0, nextRoundName: "Round of 16", joinedCount: 9 }))[1].state, "current");
  assert(stepper(tState({ phase: "done", joinedCount: 3 })).every(step => step.state === "done"));
  assert.deepEqual(stepper(tState({ joinedCount: 3 })).map(step => step.name), ["Warm-up", "Semi-finals", "Final"]);
});

test("seats come in rows, one per person", () => {
  assert.equal(seatRows(45).length, 45);
  assert.equal(new Set(seatRows(45).map(seat => Math.floor(seat.y))).size, Math.ceil(45 / Math.ceil(Math.sqrt(135))));
});

import { roundLayout } from "./tournament.ts";

test("each round gets the picture that fits it", () => {
  const side = name => ({ name, seed: 1, score: null, timeMs: null, status: "waiting" });
  const pairs = (real, byes) => [...Array.from({ length: real }, (_, i) => ({ a: side(`a${i}`), b: side(`b${i}`), winner: null })), ...Array.from({ length: byes }, (_, i) => ({ a: side(`c${i}`), b: null, winner: "a" }))];
  assert.equal(roundLayout(pairs(1, 0)), "big");
  assert.equal(roundLayout(pairs(1, 7)), "big");
  assert.equal(roundLayout(pairs(4, 0)), "tree");
  assert.equal(roundLayout(pairs(8, 0)), "pairs");
  assert.equal(roundLayout(pairs(16, 0)), "pairs");
  assert.equal(roundLayout(pairs(20, 12)), "rows");
  assert.deepEqual(chipLayout(45, true), { cols: 4, font: 2.5 });
});

test("tournament ready flow: ready, waiting, shared countdown, shared clock", () => {
  const attempt = { attemptId: "a", roundId: "r", questions: [{ id: 1, text: "1 + 1" }], durationMs: 60000 };
  const lobby = { name: "tournament", roundId: "r", t: null, answersIn: false };
  const ready = gameReducer(lobby, { type: "ready" });
  assert.deepEqual(ready, { name: "starting", roundId: "r", tour: true });
  const waiting = gameReducer(ready, { type: "waiting" });
  assert.equal(waiting.waiting, true);
  const three = gameReducer(waiting, { type: "count", count: 3 });
  assert.deepEqual(three, { name: "countdown", roundId: "r", count: 3, tour: true });
  const go = gameReducer(gameReducer(three, { type: "starting" }), { type: "started", attempt, now: 5000 });
  assert.deepEqual([go.name, go.endsAt, go.attempt.tournament], ["playing", 65000, true]);
  // A late device skips the countdown and joins the running clock.
  const late = gameReducer(gameReducer(ready, { type: "starting" }), { type: "started", attempt, now: -20000 });
  assert.deepEqual([late.name, late.endsAt], ["playing", 40000]);
  assert.equal(gameReducer(waiting, { type: "roundClosed" }).name, "tournament");
  assert.equal(gameReducer({ name: "name", roundId: "r", problem: null }, { type: "ready" }).name, "name", "free play has no ready step");
  const board = { id: "t", phase: "round", roundNo: 1, roundName: "Final", nextRoundName: null, joined: [], remaining: 2, playing: 1, done: 0, eligible: 2, goInMs: null, matches: [], upcoming: [], seeds: [], champion: null };
  assert.equal(tournamentStatus(board), "Final: 1 of 2 ready");
  assert.equal(tournamentStatus({ ...board, goInMs: -1 }), "Final: 1 playing, 0 finished");
});
