import test from "node:test";
import assert from "node:assert/strict";
import {
  bracketSize, buildFirstRound, decideMatch, knockoutRounds, loserOf, nextRound, rankWarmUp,
  roundName, roundPlayers, seedOrder,
} from "./tournament.js";

const SIZES = [2, 3, 4, 5, 7, 8, 9, 23, 26, 32, 45];
const keys = n => Array.from({ length: n }, (_, i) => `k${i + 1}`); // k1 has seed 1
const seedOf = key => Number(key.slice(1));

// Plays a whole tournament. pick(match, roundNo) returns results for the match.
function simulate(n, pick) {
  const rounds = [buildFirstRound(keys(n))];
  const out = new Set();
  for (;;) {
    const round = rounds.at(-1);
    const results = {};
    for (const match of round.matches) if (match.b !== null) Object.assign(results, pick(match, round.roundNo));
    round.matches = round.matches.map(match => decideMatch(match, results, seedOf));
    for (const match of round.matches) {
      const loser = loserOf(match);
      if (loser) { assert.ok(!out.has(loser)); out.add(loser); }
      assert.ok(!out.has(match.winner), "a knocked-out player never wins again");
    }
    const next = nextRound(round);
    if (!next) return { rounds, champion: round.matches[0].winner, out };
    rounds.push(next);
  }
}

test("bracket size, round count and round names", () => {
  assert.deepEqual(SIZES.map(bracketSize), [2, 4, 4, 8, 8, 8, 16, 32, 32, 32, 64]);
  assert.deepEqual(SIZES.map(knockoutRounds), SIZES.map(n => Math.ceil(Math.log2(n))));
  assert.equal(bracketSize(256), 256);
  assert.deepEqual([2, 4, 8, 16, 32, 64, 128, 256].map(roundName),
    ["Final", "Semi-finals", "Quarter-finals", "Round of 16", "Round of 32", "Round of 64", "Round of 128", "Round of 256"]);
});

test("standard seed positions", () => {
  assert.deepEqual(seedOrder(2), [1, 2]);
  assert.deepEqual(seedOrder(4), [1, 4, 2, 3]);
  assert.deepEqual(seedOrder(8), [1, 8, 4, 5, 2, 7, 3, 6]);
  for (const size of [2, 4, 8, 16, 32, 64, 128, 256]) {
    const order = seedOrder(size);
    assert.deepEqual([...order].sort((a, b) => a - b), Array.from({ length: size }, (_, i) => i + 1));
    for (let i = 0; i < size; i += 2) assert.equal(order[i] + order[i + 1], size + 1, "1 v lowest, 2 v second lowest, ...");
    if (size > 2) {
      const half = size / 2;
      assert.ok(order.indexOf(1) < half && order.indexOf(2) >= half, "1 and 2 in opposite halves");
      // seeds 1..4 each in a different quarter
      if (size >= 4) assert.equal(new Set([1, 2, 3, 4].map(seed => Math.floor(order.indexOf(seed) / (size / 4)))).size, 4);
    }
  }
});

test("first round: byes go to the top seeds and are already won", () => {
  for (let n = 2; n <= 256; n++) {
    const round = buildFirstRound(keys(n));
    const size = bracketSize(n);
    assert.equal(round.matches.length, size / 2);
    assert.equal(round.name, roundName(size));
    const byes = round.matches.filter(match => match.b === null);
    assert.equal(byes.length, size - n, `n=${n}`);
    assert.deepEqual(byes.map(match => seedOf(match.a)).sort((a, b) => a - b), Array.from({ length: size - n }, (_, i) => i + 1));
    for (const match of byes) assert.equal(match.winner, match.a);
    for (const match of round.matches) {
      assert.notEqual(match.a, null);
      if (match.b !== null) { assert.ok(seedOf(match.a) < seedOf(match.b)); assert.equal(match.winner, null); }
    }
    const placed = round.matches.flatMap(match => [match.a, match.b]).filter(Boolean);
    assert.deepEqual(placed.sort(), keys(n).sort(), "everyone placed exactly once");
    assert.equal(roundPlayers(round).length, 2 * (n - size / 2));
  }
});

test("concrete brackets for small n", () => {
  const pairs = n => buildFirstRound(keys(n)).matches.map(m => [m.a, m.b]);
  assert.deepEqual(pairs(2), [["k1", "k2"]]);
  assert.deepEqual(pairs(3), [["k1", null], ["k2", "k3"]]);
  assert.deepEqual(pairs(4), [["k1", "k4"], ["k2", "k3"]]);
  assert.deepEqual(pairs(5), [["k1", null], ["k4", "k5"], ["k2", null], ["k3", null]]);
  assert.deepEqual(pairs(7), [["k1", null], ["k4", "k5"], ["k2", "k7"], ["k3", "k6"]]);
  assert.deepEqual(pairs(8), [["k1", "k8"], ["k4", "k5"], ["k2", "k7"], ["k3", "k6"]]);
  assert.equal(buildFirstRound(keys(2)).name, "Final");
  assert.equal(buildFirstRound(keys(3)).name, "Semi-finals");
  assert.equal(buildFirstRound(keys(9)).name, "Round of 16");
  assert.throws(() => buildFirstRound(keys(1)), RangeError);
  assert.throws(() => buildFirstRound(keys(257)), RangeError);
  assert.throws(() => buildFirstRound(["a", "a"]), RangeError);
});

test("deciding a match: score, then time, then seed", () => {
  const match = { a: "k3", b: "k6", winner: null, aScore: null, bScore: null, aTimeMs: null, bTimeMs: null };
  const decide = results => decideMatch(match, results, seedOf);
  assert.equal(decide({ k3: { score: 10, timeMs: 60000 }, k6: { score: 11, timeMs: 60000 } }).winner, "k6");
  assert.equal(decide({ k3: { score: 10, timeMs: 50000 }, k6: { score: 10, timeMs: 40000 } }).winner, "k6", "tie on score: faster wins");
  assert.equal(decide({ k3: { score: 10, timeMs: 40000 }, k6: { score: 10, timeMs: 40000 } }).winner, "k3", "full tie: better seed");
  const reversed = decideMatch({ ...match, a: "k6", b: "k3" }, { k3: { score: 5, timeMs: 1 }, k6: { score: 5, timeMs: 1 } }, seedOf);
  assert.equal(reversed.winner, "k3", "better seed wins wherever it sits");
  const noShow = decide({ k6: { score: 0, timeMs: 59000 } });
  assert.deepEqual(noShow, { ...match, winner: "k6", aScore: 0, bScore: 0, aTimeMs: null, bTimeMs: 59000 }, "a finisher with 0 beats a no-show");
  assert.equal(decide({ k3: { score: null, timeMs: null }, k6: { score: 1, timeMs: 1 } }).winner, "k6", "unfinished counts as no-show");
  const both = decide({});
  assert.deepEqual([both.winner, both.aScore, both.bScore, both.aTimeMs, both.bTimeMs], ["k3", 0, 0, null, null], "both no-show: better seed");
  const bye = { ...match, b: null, winner: "k3" };
  assert.deepEqual(decideMatch(bye, {}, seedOf), bye);
  assert.equal(loserOf(bye), null);
  assert.equal(loserOf(decide({ k3: { score: 3, timeMs: 1 } })), "k6");
});

test("warm-up seeding: score desc, time asc, name asc; non-finishers still seeded", () => {
  const ranked = rankWarmUp([
    { key: "a", name: "Zed", score: 10, timeMs: 50000 },
    { key: "b", name: "Amy", score: 10, timeMs: 50000 },
    { key: "c", name: "Bob", score: 10, timeMs: 40000 },
    { key: "d", name: "Cat", score: null, timeMs: null },
    { key: "e", name: "Dan", score: 30, timeMs: 60000 },
    { key: "f", name: "Ann", score: 0, timeMs: 1000 },
    { key: "g", name: "Abe", score: null, timeMs: null },
  ]);
  assert.deepEqual(ranked.map(r => [r.seed, r.name]), [[1, "Dan"], [2, "Bob"], [3, "Amy"], [4, "Zed"], [5, "Ann"], [6, "Abe"], [7, "Cat"]]);
  assert.equal(ranked[5].timeMs, Infinity);
});

test("seeds 1 and 2 can only meet in the final", () => {
  for (const n of SIZES) {
    // Favourites always win: 1 and 2 must both reach the final and meet only there.
    const { rounds, champion } = simulate(n, match => ({ [match.a]: { score: 100 - seedOf(match.a), timeMs: 1 }, [match.b]: { score: 100 - seedOf(match.b), timeMs: 1 } }));
    assert.equal(champion, "k1");
    for (const round of rounds.slice(0, -1)) for (const m of round.matches) assert.notDeepEqual([m.a, m.b].sort(), ["k1", "k2"]);
    assert.deepEqual([rounds.at(-1).matches[0].a, rounds.at(-1).matches[0].b].sort(), ["k1", "k2"], `n=${n}`);
  }
});

test("full simulated tournaments always end with exactly one champion", () => {
  for (const n of [...SIZES, 6, 17, 31, 33, 64, 100, 129, 255, 256]) {
    for (let trial = 0; trial < 20; trial++) {
      let x = n * 1000 + trial; // tiny deterministic PRNG
      const rand = () => { x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648; };
      const result = () => (rand() < 0.1 ? undefined : { score: Math.floor(rand() * 5), timeMs: 1000 * Math.floor(rand() * 3) });
      const { rounds, champion, out } = simulate(n, match => ({ [match.a]: result(), [match.b]: result() }));
      assert.equal(rounds.length, Math.ceil(Math.log2(n)), `n=${n}`);
      assert.equal(rounds.at(-1).name, "Final");
      assert.equal(rounds.at(-1).matches.length, 1);
      assert.equal(out.size, n - 1);
      assert.ok(!out.has(champion));
      for (const [i, round] of rounds.entries()) {
        assert.equal(round.roundNo, i + 1);
        assert.equal(round.name, roundName(bracketSize(n) / 2 ** i));
        if (i > 0) assert.ok(round.matches.every(m => m.a && m.b), "byes only in round 1");
      }
    }
  }
});

test("next round pairs winners of adjacent matches; undecided rounds are refused", () => {
  const round = buildFirstRound(keys(8));
  assert.throws(() => nextRound(round), /undecided/);
  round.matches = round.matches.map(m => ({ ...m, winner: m.b }));
  const next = nextRound(round);
  assert.deepEqual(next.matches.map(m => [m.a, m.b]), [["k8", "k5"], ["k7", "k6"]]);
  assert.equal(next.name, "Semi-finals");
  assert.equal(next.roundNo, 2);
});
