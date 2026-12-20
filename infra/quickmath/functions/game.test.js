import test from "node:test";
import assert from "node:assert/strict";
import { isDeviceId, normalizeName, parseAnswer, scoreAnswers, sortPlayers, validAnswers } from "./game.js";

test("parses plain decimals only", () => {
  for (const [text, expected] of [["85", 85], [" 85 ", 85], ["6,25", 6.25], ["6.25", 6.25], ["-4", -4], [".5", 0.5], ["5.", 5], ["007", 7], [12, 12], [6.25, 6.25]]) {
    assert.equal(parseAnswer(text), expected, String(text));
  }
  for (const text of ["", " ", "-", ".", ",", "--4", "+4", "4-", "1e3", "0x10", "1 2", "1.2.3", "1,2,3", "abc", "Infinity", "NaN", "٣", "9".repeat(40), null, undefined, NaN, Infinity]) {
    assert.equal(parseAnswer(text), null, String(text));
  }
});
test("scores against expected, first duplicate wins, unknown ids and blanks are ignored", () => {
  const scored = scoreAnswers([
    { id: 1, value: "85" }, { id: 1, value: "1" }, { id: 2, value: "1" }, { id: 2, value: "84" },
    { id: 3, value: " 6,250 " }, { id: 4, value: "" }, { id: 5, value: null }, { id: 6, value: "junk" },
    { id: 0, value: "1" }, { id: 99, value: "1" }, { id: -1, value: "1" },
  ], [85, 84, 6.25, 4, 5, 6]);
  assert.equal(scored.score, 2);
  assert.equal(scored.attempted, 4);
  assert.deepEqual(scored.answers[2], { id: 3, value: "6,250" });
  assert.equal(scoreAnswers([{ id: 1, value: "0.3" }], [0.1 + 0.2]).score, 1);
});
test("answer structure is validated but mistyped values are not rejected", () => {
  assert.ok(validAnswers([]));
  assert.ok(validAnswers([{ id: 1, value: "9".repeat(500) }, { id: 2 }, { id: 3, value: null }]));
  for (const bad of [null, {}, "x", [null], [[]], [{ value: "1" }], [{ id: "1", value: "1" }], [{ id: 1.5 }], [{ id: 1, value: {} }], Array(201).fill({ id: 1, value: "1" })]) {
    assert.equal(Boolean(validAnswers(bad)), false, JSON.stringify(bad)?.slice(0, 40));
  }
});
test("names are normalised, keyed and validated", () => {
  assert.deepEqual(normalizeName("  Asha   RAO "), { name: "Asha RAO", nameKey: "asha rao" });
  assert.equal(normalizeName("Ａsha").nameKey, "asha");
  assert.equal(normalizeName("O\u2019Brien").name, "O'Brien");
  for (const name of ["J. D'Souza-Rao", "आशा राव", "தமிழ் செல்வன்", "ಕನ್ನಡ", "Player 7", "José", "Al", "a".repeat(40)]) assert.ok(normalizeName(name), name);
  for (const name of ["", "A", " A ", "a".repeat(41), "A\nB", "A\u0000B", "A\tB", "<b>hi</b>", "a/b", "..", "--", "hi 😀", "a\u202eb", 5, null, undefined, {}]) {
    assert.equal(normalizeName(name), null, String(name));
  }
});
test("device ids", () => {
  assert.ok(isDeviceId("3f2b8c1e-0000-4000-8000-000000000001"));
  for (const id of ["short", "a".repeat(65), "has space", "has/slash", "", null, 12345678, ["aaaaaaaa"]]) assert.equal(isDeviceId(id), false);
});
test("board order: done by score, time, name; then playing by name", () => {
  const p = (name, status, score, timeMs) => ({ name, status, score, timeMs });
  const order = sortPlayers([p("Zed", "playing", null, null), p("C", "done", 10, 5000), p("B", "done", 10, 5000), p("Amy", "playing", null, null), p("D", "done", 10, 4000), p("E", "done", 20, 60000), p("F", "done", 0, 1)]);
  assert.deepEqual(order.map(x => x.name), ["E", "D", "B", "C", "F", "Amy", "Zed"]);
});
