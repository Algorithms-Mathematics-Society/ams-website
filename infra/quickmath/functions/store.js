import { createHash, randomBytes, randomInt, randomUUID } from "node:crypto";
import { DURATION_MS, GRACE_MS, scoreAnswers, sortPlayers } from "./game.js";
import { generateQuestions, TOTAL } from "./questions.js";
import {
  buildFirstRound, decideMatch, loserOf, MAX_PLAYERS, MIN_PLAYERS, nextRound, rankWarmUp, roundPlayers, WARM_UP,
} from "./tournament.js";

const BOARD_CAP = 500;
const ATTEMPT_ID = /^(r[a-z0-9]{10,30})_[a-f0-9-]{36}$/;
// finishRound waits for anyone who started less than this long ago (60 s + 20 s grace + 5 s).
export const STILL_PLAYING_MS = 85_000;
// A tournament round starts for everyone at once, this long after the go signal.
export const GO_LEAD_MS = 5_000;

// An expected outcome with an HTTP status and a JSON body.
export class GameError extends Error {
  constructor(status, body) { super(body.error); this.status = status; this.body = body; }
}
const fail = (status, error, extra = {}) => { throw new GameError(status, { error, ...extra }); };

const summary = attempt => ({ status: attempt.status, score: attempt.score, attempted: attempt.attempted, total: TOTAL });
const result = attempt => ({
  score: attempt.score, attempted: attempt.attempted, total: TOTAL, late: attempt.late,
  timeMs: attempt.submittedAt - attempt.startedAt,
});

// Tournament helpers on the stored document (see TOURNAMENT-CONTRACT.md).
// bracket is stored as [{ roundNo, name, gameRoundId, matches }] because
// Firestore cannot store an array directly inside an array.
const activeTournament = data => (data?.active ? data : null);
const byJoinOrder = (a, b) => a.joinedAt - b.joinedAt || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
// The knockout round being played, or the one that comes next while "between".
function knockoutNow(t) {
  if (t.phase === "round" && t.roundNo >= 1) return t.bracket[t.roundNo - 1];
  if (t.phase === "between") return t.bracket[t.roundNo] ?? null;
  return null;
}
// Knockout rounds already scored by finishRound.
function finishedRounds(t) {
  if (t.phase === "round") return t.bracket.slice(0, Math.max(0, t.roundNo - 1));
  if (t.phase === "between" || t.phase === "done") return t.bracket.slice(0, t.roundNo);
  return [];
}
function nextRoundName(t) {
  if (t.phase === "lobby") return WARM_UP;
  if (t.phase === "between") return t.bracket[t.roundNo]?.name ?? null;
  return null;
}
// Keys allowed to start the game round of the current tournament round.
const eligibleKeys = t => (t.roundNo === 0 ? t.players.map(player => player.key) : roundPlayers(t.bracket[t.roundNo - 1]));
// Only a finished, on-time attempt counts; everything else is a no-show.
const outcome = attempt => (attempt?.status === "done" && !attempt.late
  ? { score: attempt.score, timeMs: attempt.submittedAt - attempt.startedAt } : undefined);
const finite = value => (Number.isFinite(value) ? value : null);

export function createStore({ db, now = () => Date.now(), newSeed = () => randomInt(2 ** 32), goLeadMs = GO_LEAD_MS }) {
  const meta = db.doc("quickmath_meta/current");
  const tournamentDoc = db.doc("quickmath_meta/tournament");
  const round = roundId => db.doc(`quickmath_rounds/${roundId}`);
  const registrations = id => db.collection(`quickmath_tournaments/${id}/players`);
  const nameLocks = id => db.collection(`quickmath_tournaments/${id}/names`);
  const deviceKey = deviceId => createHash("sha256").update(deviceId).digest("hex");

  function freshRound() {
    const createdAt = now();
    const roundId = `r${createdAt.toString(36)}${randomBytes(4).toString("hex")}`;
    return { roundId, ...generateQuestions(newSeed()), createdAt };
  }

  async function state(deviceId) {
    const [current, t] = (await Promise.all([meta.get(), tournamentDoc.get()])).map(snapshot => snapshot.data());
    const base = { open: current?.open ?? false, roundId: current?.roundId ?? null, durationMs: DURATION_MS, total: TOTAL, played: null };
    if (current && deviceId) {
      const device = await round(current.roundId).collection("devices").doc(deviceKey(deviceId)).get();
      if (device.exists) {
        const attempt = await round(current.roundId).collection("attempts").doc(device.data().attemptId).get();
        base.played = summary(attempt.data());
      }
    }
    return { ...base, tournament: await tournamentState(activeTournament(t), current, deviceId, base.played) };
  }

  // The shared start of the tournament's live round, or null.
  const liveGoAt = (t, current) => (t?.phase === "round" && current && current.roundId === t.gameRoundId ? current.goAt ?? null : null);
  const goInMs = (t, current) => { const goAt = liveGoAt(t, current); return goAt === null ? null : goAt - now(); };

  async function tournamentState(t, current, deviceId, played) {
    if (!t) return null;
    const lobby = t.phase === "lobby";
    const names = new Map(t.players.map(player => [player.key, player.name]));
    const view = {
      id: t.id, phase: t.phase, roundNo: t.roundNo, roundName: t.roundName, nextRoundName: nextRoundName(t),
      joinedCount: lobby ? (await registrations(t.id).count().get()).data().count : t.players.length,
      champion: t.championKey ? names.get(t.championKey) ?? null : null, me: null,
      // Milliseconds until the shared start (negative once running); null before the go signal.
      goInMs: goInMs(t, current),
    };
    if (!deviceId) return view;
    const key = deviceKey(deviceId);
    let player = t.players.find(entry => entry.key === key);
    if (lobby) {
      const registration = await registrations(t.id).doc(key).get();
      player = registration.exists ? { ...registration.data(), seed: null, alive: true } : null;
    }
    if (!player) return view;
    const knockout = knockoutNow(t);
    const match = knockout?.matches.find(entry => entry.a === key || entry.b === key) ?? null;
    const bye = match !== null && match.b === null;
    const sameRound = Boolean(current) && t.gameRoundId !== null && current.roundId === t.gameRoundId;
    const myPlayed = sameRound ? played : null;
    const eligible = t.phase === "round" && (t.roundNo === 0 || (match !== null && !bye));
    let last = null;
    for (const done of finishedRounds(t).reverse()) {
      const mine = done.matches.find(entry => entry.a === key || entry.b === key);
      if (!mine) continue;
      const isA = mine.a === key;
      const wasBye = mine.b === null;
      last = {
        roundName: done.name, won: mine.winner === key, bye: wasBye,
        myScore: wasBye ? null : isA ? mine.aScore : mine.bScore,
        oppScore: wasBye ? null : isA ? mine.bScore : mine.aScore,
        oppName: wasBye ? null : names.get(isA ? mine.b : mine.a) ?? null,
      };
      break;
    }
    view.me = {
      name: player.name, seed: player.seed ?? null, alive: player.alive, bye,
      opponent: match && !bye ? names.get(match.a === key ? match.b : match.a) ?? null : null,
      // A device that is ready, or was reloaded mid-round, may come back in.
      canPlay: eligible && sameRound && current.open === true && (myPlayed === null || myPlayed.status === "playing"),
      ready: myPlayed?.status === "playing",
      played: myPlayed, last, champion: t.championKey === key,
    };
    return view;
  }

  // name is { name, nameKey } or null. With an active tournament the name is
  // ignored and taken from the registration.
  async function start(name, deviceId) {
    const deviceIdHash = deviceKey(deviceId);
    const suffix = randomUUID();
    return db.runTransaction(async tx => {
      const t = activeTournament((await tx.get(tournamentDoc)).data());
      if (!t && !name) fail(400, "invalid_name");
      const current = (await tx.get(meta)).data();
      if (!current) fail(409, "closed");
      const { roundId, questions } = current;
      // The round is part of the id, so a submit still finds its own round
      // after the admin has moved on to a new one.
      const attemptId = `${roundId}_${suffix}`;
      const attempts = round(roundId).collection("attempts");
      const deviceLock = round(roundId).collection("devices").doc(deviceIdHash);
      const started = (id = attemptId) => ({
        attemptId: id, roundId, questions, durationMs: DURATION_MS, serverNow: now(),
        ...(t ? { goInMs: goInMs(t, current) } : {}),
      });

      const device = await tx.get(deviceLock);
      if (device.exists) {
        // The SDK can retry a commit that had in fact landed: that is our own lock.
        if (device.data().attemptId === attemptId) return started();
        const attempt = (await tx.get(attempts.doc(device.data().attemptId))).data();
        // Tournament: the same device gets its own attempt back until it has submitted.
        if (t && t.phase === "round" && t.gameRoundId === roundId && current.open && attempt.status === "playing") {
          return started(device.data().attemptId);
        }
        fail(409, "device_used", summary(attempt));
      }
      let player = name;
      if (t) {
        // Eligibility is checked here, in the same transaction as the start.
        if (t.phase !== "round" || t.gameRoundId !== roundId) fail(409, "closed");
        const eligible = (await tx.get(round(roundId))).data()?.eligible ?? [];
        player = t.players.find(entry => entry.key === deviceIdHash);
        if (!eligible.includes(deviceIdHash) || !player) fail(409, "not_eligible");
      }
      if (!current.open) fail(409, "closed");
      const nameLock = round(roundId).collection("names").doc(player.nameKey);
      if ((await tx.get(nameLock)).exists) fail(409, "name_taken");

      tx.create(deviceLock, { attemptId });
      tx.create(nameLock, { attemptId });
      tx.create(attempts.doc(attemptId), {
        name: player.name, nameKey: player.nameKey, deviceId, startedAt: now(), submittedAt: null,
        answers: [], score: null, attempted: 0, late: false, status: "playing",
      });
      return started();
    });
  }

  async function submit(attemptId, deviceId, submitted) {
    const receivedAt = now(); // before any transaction retry
    const roundId = ATTEMPT_ID.exec(attemptId)?.[1];
    if (!roundId) fail(404, "not_found");
    const ref = round(roundId).collection("attempts").doc(attemptId);
    return db.runTransaction(async tx => {
      const attempt = (await tx.get(ref)).data();
      if (!attempt) fail(404, "not_found");
      if (attempt.deviceId !== deviceId) fail(403, "wrong_device");
      if (attempt.status === "done") fail(409, "already_submitted", result(attempt));
      const content = (await tx.get(round(roundId))).data();
      const expected = content.answers;
      // A tournament round runs on one shared clock that starts at goAt.
      let startedAt = attempt.startedAt;
      if (content.tournamentId) {
        if (content.goAt == null || receivedAt < content.goAt - 1500) fail(409, "not_started");
        startedAt = content.goAt;
      }
      const submittedAt = Math.max(receivedAt, startedAt);
      const late = submittedAt - startedAt > DURATION_MS + GRACE_MS;
      const { score, attempted, answers } = scoreAnswers(submitted, expected);
      const update = { startedAt, submittedAt, late, score: late ? 0 : score, attempted, answers, status: "done" };
      tx.update(ref, update);
      return result({ ...attempt, ...update });
    });
  }

  const readAttempts = async roundId => (await round(roundId).collection("attempts")
    .select("name", "score", "attempted", "startedAt", "submittedAt", "status", "late", "deviceId").limit(BOARD_CAP).get())
    .docs.map(doc => doc.data());

  async function board() {
    const [current, stored] = (await Promise.all([meta.get(), tournamentDoc.get()])).map(snapshot => snapshot.data());
    const t = activeTournament(stored);
    const base = { open: current?.open ?? false, roundId: current?.roundId ?? null, total: TOTAL, durationMs: DURATION_MS };
    if (!current) return { ...base, counts: { playing: 0, done: 0 }, players: [], tournament: await tournamentBoard(t, [], null) };
    const attempts = await readAttempts(current.roundId);
    // Everyone is ready: give the go signal. The host's board polls, so this fires within seconds.
    if (t?.phase === "round" && t.gameRoundId === current.roundId && current.goAt == null) {
      const ready = new Set(attempts.map(attempt => deviceKey(attempt.deviceId)));
      const eligible = eligibleKeys(t);
      if (eligible.length > 0 && eligible.every(key => ready.has(key))) {
        const signalled = await signalGo().then(() => true, () => false);
        if (signalled) return board();
      }
    }
    let players = sortPlayers(attempts.map(attempt => ({
      name: attempt.name, score: attempt.score, attempted: attempt.attempted,
      timeMs: attempt.submittedAt === null ? null : attempt.submittedAt - attempt.startedAt,
      status: attempt.status, late: attempt.late,
    })));
    // During a live tournament round the board shows status only, never scores.
    if (t?.phase === "round" && t.gameRoundId === current.roundId) {
      players = players.map(player => ({ ...player, score: null, attempted: null, timeMs: null }))
        .sort((a, b) => a.name.localeCompare(b.name));
    }
    const done = players.filter(player => player.status === "done").length;
    const tournamentAttempts = !t?.gameRoundId ? [] : t.gameRoundId === current.roundId ? attempts : await readAttempts(t.gameRoundId);
    return { ...base, counts: { playing: players.length - done, done }, players, tournament: await tournamentBoard(t, tournamentAttempts, current) };
  }

  async function tournamentBoard(t, attempts, current) {
    if (!t) return null;
    const lobby = t.phase === "lobby";
    const players = lobby
      ? (await registrations(t.id).get()).docs.map(doc => ({ ...doc.data(), seed: null, alive: true })).sort(byJoinOrder)
      : t.players;
    const byKey = new Map(players.map(player => [player.key, player]));
    const attemptOf = new Map(attempts.map(attempt => [deviceKey(attempt.deviceId), attempt]));
    const status = key => attemptOf.get(key)?.status ?? "waiting";
    const nameOf = key => byKey.get(key)?.name ?? null;
    // The live round, or the round finishRound just scored.
    const shown = t.roundNo >= 1 && t.phase !== "lobby" ? t.bracket[t.roundNo - 1] : null;
    const reveal = t.phase !== "round";
    const side = (match, which) => {
      const key = match[which];
      if (key === null) return null;
      return {
        name: nameOf(key), seed: byKey.get(key)?.seed ?? null,
        score: reveal ? match[`${which}Score`] : null, timeMs: reveal ? match[`${which}TimeMs`] : null,
        status: status(key),
      };
    };
    return {
      id: t.id, phase: t.phase, roundNo: t.roundNo, roundName: t.roundName, nextRoundName: nextRoundName(t),
      joined: players.map(player => player.name),
      remaining: players.filter(player => player.alive).length,
      playing: attempts.filter(attempt => attempt.status === "playing").length,
      done: attempts.filter(attempt => attempt.status === "done").length,
      // Before the go signal "playing" means ready. eligible is how many are due to play.
      eligible: t.phase === "round" ? eligibleKeys(t).length : 0,
      goInMs: goInMs(t, current),
      matches: (shown?.matches ?? []).map(match => ({
        a: side(match, "a"), b: side(match, "b"),
        winner: match.winner === null ? null : match.winner === match.a ? "a" : "b",
      })),
      upcoming: t.phase === "between" ? t.bracket[t.roundNo].matches.map(match => ({ a: nameOf(match.a), b: match.b === null ? null : nameOf(match.b) })) : [],
      seeds: t.phase === "between" && t.roundNo === 0
        ? [...players].sort((a, b) => a.seed - b.seed).map(player => ({ seed: player.seed, name: player.name, score: player.warmUpScore, timeMs: player.warmUpTimeMs }))
        : [],
      champion: t.championKey ? nameOf(t.championKey) : null,
    };
  }

  async function newRound() {
    const content = freshRound();
    const batch = db.batch();
    batch.create(round(content.roundId), content); // permanent copy, used for scoring
    batch.set(meta, { ...content, open: false, openedAt: null, closedAt: null });
    await batch.commit();
    return { roundId: content.roundId, open: false, total: TOTAL };
  }

  async function setOpen(open) {
    return db.runTransaction(async tx => {
      const current = (await tx.get(meta)).data();
      if (!current) fail(409, "no_round");
      if (current.open !== open) tx.update(meta, { open, [open ? "openedAt" : "closedAt"]: now() });
      return { roundId: current.roundId, open };
    });
  }

  // Tournament: every state change is one transaction on quickmath_meta/tournament.
  const withBoard = async change => ({ ok: true, ...(await change), ...(await board()) });

  function newTournament() {
    return withBoard(db.runTransaction(async tx => {
      const current = (await tx.get(meta)).data();
      const createdAt = now();
      tx.set(tournamentDoc, {
        id: `t${createdAt.toString(36)}${randomBytes(4).toString("hex")}`, active: true, phase: "lobby",
        roundNo: 0, roundName: WARM_UP, gameRoundId: null, players: [], bracket: [], championKey: null, createdAt,
      });
      if (current?.open) tx.update(meta, { open: false, closedAt: createdAt });
      return {};
    }));
  }

  async function join({ name, nameKey }, deviceId) {
    const key = deviceKey(deviceId);
    // The cap is counted outside the transaction, so registrations do not all
    // lock one another; startRound refuses more than MAX_PLAYERS if a race overshoots.
    const before = activeTournament((await tournamentDoc.get()).data());
    const count = before?.phase === "lobby" ? (await registrations(before.id).count().get()).data().count : 0;
    return db.runTransaction(async tx => {
      const t = activeTournament((await tx.get(tournamentDoc)).data());
      if (!t) fail(409, "no_tournament");
      if (t.phase !== "lobby") fail(409, "not_lobby");
      const mine = await tx.get(registrations(t.id).doc(key));
      if (mine.exists) return { ok: true, name: mine.data().name }; // same device again: keep its name
      if (t.id === before?.id && count >= MAX_PLAYERS) fail(409, "full");
      const lock = nameLocks(t.id).doc(nameKey);
      if ((await tx.get(lock)).exists) fail(409, "name_taken");
      tx.create(lock, { key });
      tx.create(registrations(t.id).doc(key), { key, name, nameKey, joinedAt: now() });
      return { ok: true, name };
    });
  }

  function removePlayer({ nameKey }) {
    return withBoard(db.runTransaction(async tx => {
      const t = activeTournament((await tx.get(tournamentDoc)).data());
      if (!t) fail(409, "no_tournament");
      if (t.phase !== "lobby") fail(409, "not_lobby");
      const lock = nameLocks(t.id).doc(nameKey);
      const held = await tx.get(lock);
      if (!held.exists) fail(404, "not_found");
      tx.delete(lock);
      tx.delete(registrations(t.id).doc(held.data().key));
      return {};
    }));
  }

  function startRound() {
    return withBoard(db.runTransaction(async tx => {
      const t = activeTournament((await tx.get(tournamentDoc)).data());
      if (!t) fail(409, "no_tournament");
      const update = { phase: "round" };
      if (t.phase === "lobby") {
        const joined = (await tx.get(registrations(t.id))).docs.map(doc => doc.data()).sort(byJoinOrder);
        if (joined.length < MIN_PLAYERS) fail(409, "too_few");
        if (joined.length > MAX_PLAYERS) fail(409, "full");
        update.players = joined.map(({ key, name, nameKey, joinedAt }) => ({ key, name, nameKey, joinedAt, seed: null, alive: true }));
        Object.assign(update, { roundNo: 0, roundName: WARM_UP });
      } else if (t.phase === "between") {
        const next = t.bracket[t.roundNo];
        Object.assign(update, { roundNo: next.roundNo, roundName: next.name });
      } else {
        fail(409, "wrong_phase");
      }
      const content = freshRound();
      const eligible = eligibleKeys({ ...t, ...update });
      tx.set(round(content.roundId), { ...content, eligible, tournamentId: t.id, tournamentRoundNo: update.roundNo, goAt: null });
      tx.set(meta, { ...content, open: true, openedAt: now(), closedAt: null, goAt: null });
      update.gameRoundId = content.roundId;
      if (update.roundNo >= 1) update.bracket = t.bracket.map(entry => (entry.roundNo === update.roundNo ? { ...entry, gameRoundId: content.roundId } : entry));
      tx.update(tournamentDoc, update);
      return {};
    }));
  }

  // Sets the shared start once. Safe to call again: the first signal stands.
  function signalGo() {
    return db.runTransaction(async tx => {
      const t = activeTournament((await tx.get(tournamentDoc)).data());
      if (!t) fail(409, "no_tournament");
      const current = (await tx.get(meta)).data();
      if (t.phase !== "round" || !current || current.roundId !== t.gameRoundId) fail(409, "wrong_phase");
      if (current.goAt == null) {
        const goAt = now() + goLeadMs;
        tx.update(meta, { goAt });
        tx.update(round(current.roundId), { goAt });
      }
      return {};
    });
  }
  const go = () => withBoard(signalGo());

  function finishRound(force) {
    return withBoard(db.runTransaction(async tx => {
      const t = activeTournament((await tx.get(tournamentDoc)).data());
      if (!t) fail(409, "no_tournament");
      if (t.phase !== "round") fail(409, "wrong_phase");
      const current = (await tx.get(meta)).data();
      const attempts = (await tx.get(round(t.gameRoundId).collection("attempts"))).docs.map(doc => doc.data());
      const attemptOf = new Map(attempts.map(attempt => [deviceKey(attempt.deviceId), attempt]));
      const eligible = eligibleKeys(t);
      const time = now();
      const goAt = liveGoAt(t, current);
      // Ready but not yet started also counts as playing.
      const playing = eligible.filter(key => attemptOf.get(key)?.status === "playing"
        && (goAt === null || time - goAt < STILL_PLAYING_MS)).length;
      if (playing > 0 && force !== true) fail(409, "still_playing", { playing });
      const results = Object.fromEntries(eligible.map(key => [key, outcome(attemptOf.get(key))]));

      const update = {};
      if (t.roundNo === 0) {
        const ranked = rankWarmUp(t.players.map(player => ({
          key: player.key, name: player.name, score: results[player.key]?.score ?? null, timeMs: results[player.key]?.timeMs ?? null,
        })));
        const seeds = new Map(ranked.map(entry => [entry.key, entry]));
        update.players = t.players.map(player => {
          const entry = seeds.get(player.key);
          return { ...player, seed: entry.seed, warmUpScore: entry.score, warmUpTimeMs: finite(entry.timeMs) };
        });
        update.bracket = [{ ...buildFirstRound(ranked.map(entry => entry.key)), gameRoundId: null }];
        update.phase = "between";
      } else {
        const seedOf = new Map(t.players.map(player => [player.key, player.seed]));
        const scored = t.bracket[t.roundNo - 1];
        const decided = { ...scored, matches: scored.matches.map(match => decideMatch(match, results, key => seedOf.get(key))) };
        const losers = new Set(decided.matches.map(loserOf).filter(Boolean));
        update.players = t.players.map(player => (losers.has(player.key) ? { ...player, alive: false } : player));
        update.bracket = t.bracket.map(entry => (entry.roundNo === t.roundNo ? decided : entry));
        const next = nextRound(decided);
        if (next) {
          update.bracket.push({ ...next, gameRoundId: null });
          update.phase = "between";
        } else {
          update.championKey = decided.matches[0].winner;
          update.phase = "done";
        }
      }
      if (current?.roundId === t.gameRoundId && current.open) tx.update(meta, { open: false, closedAt: time });
      tx.update(tournamentDoc, update);
      return {};
    }));
  }

  function endTournament() {
    return withBoard(db.runTransaction(async tx => {
      const stored = (await tx.get(tournamentDoc)).data();
      if (!stored) fail(409, "no_tournament");
      const current = (await tx.get(meta)).data();
      if (stored.active) {
        // Close the tournament's own game round so it cannot be played without eligibility checks.
        if (current?.open && current.roundId === stored.gameRoundId) tx.update(meta, { open: false, closedAt: now() });
        tx.update(tournamentDoc, { active: false, endedAt: now() });
      }
      return {};
    }));
  }

  return { state, start, submit, board, newRound, setOpen, newTournament, join, removePlayer, startRound, go, finishRound, endTournament };
}
