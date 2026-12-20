import test from "node:test";
import assert from "node:assert/strict";
import { generateQuestions, TOTAL } from "./questions.js";

const SEEDS = Array.from({ length: 500 }, (_, i) => i * 7919);

// Independent check: work the answer out from the text the player sees.
function solve(text) {
  const [, a, op, b] = /^([\d.]+) ([+−×÷%]) ([\d.]+)$/.exec(text.replace("% of", " %"));
  const x = Number(a), y = Number(b);
  return { "+": x + y, "−": x - y, "×": x * y, "÷": x / y, "%": x * y / 100 }[op];
}

test("exactly 60 unique questions with ids 1 to 60", () => {
  for (const seed of SEEDS) {
    const { questions, answers } = generateQuestions(seed);
    assert.equal(questions.length, TOTAL);
    assert.equal(answers.length, 60);
    assert.deepEqual(questions.map(q => q.id), Array.from({ length: 60 }, (_, i) => i + 1));
    assert.equal(new Set(questions.map(q => q.text)).size, 60);
    assert.ok(questions.every(q => Object.keys(q).join() === "id,text"), "no answers leak into questions");
  }
});
test("every answer matches its text, is exact, non-negative and has at most 2 decimals", () => {
  for (const seed of SEEDS) {
    const { questions, answers } = generateQuestions(seed);
    questions.forEach(({ text }, i) => {
      const answer = answers[i];
      assert.ok(Number.isFinite(answer) && answer >= 0 && answer < 1000, `${text} = ${answer}`);
      assert.match(String(answer), /^\d+(\.\d{1,2})?$/, text);
      assert.ok(Math.abs(solve(text) - answer) < 1e-9, `${text} = ${answer}`);
      if (text.includes("÷")) assert.ok(Number.isInteger(answer), text);
    });
  }
});
test("deterministic per seed and different across seeds", () => {
  assert.deepEqual(generateQuestions(42), generateQuestions(42));
  assert.notDeepEqual(generateQuestions(42), generateQuestions(43));
});
test("difficulty ramps and every kind appears", () => {
  for (const seed of SEEDS) {
    const texts = generateQuestions(seed).questions.map(q => q.text);
    assert.ok(texts.slice(0, 10).every(text => /^\d+ [+−] \d+$/.test(text)));
    assert.ok(texts.slice(0, 20).every(text => !/[.%]/.test(text)));
    const hardProducts = texts.map((text, i) => (/^\d\d × \d\d$/.test(text) ? i : -1)).filter(i => i >= 0);
    assert.ok(Math.min(...hardProducts) >= 30);
    for (const symbol of ["+", "−", "×", "÷", "% of", "."]) assert.ok(texts.some(text => text.includes(symbol)), symbol);
  }
});
