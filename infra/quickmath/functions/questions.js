// Pure question generator. All arithmetic is done in whole hundredths, so every
// answer is exact with at most 2 decimals. Answers are never negative: phone
// decimal keypads have no minus key. Answers also stay below 1000.
export const TOTAL = 60;

// mulberry32: small seeded PRNG returning [0, 1).
function prng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const show = hundredths => String(hundredths / 100);
const question = (text, hundredths) => ({ text, hundredths });

// Each kind takes int(lo, hi) (inclusive) and pick(list).
const KINDS = {
  addEasy: ({ int }) => { const a = int(11, 59), b = int(11, 39); return question(`${a} + ${b}`, (a + b) * 100); },
  subEasy: ({ int }) => { const b = int(11, 39), a = b + int(11, 59); return question(`${a} − ${b}`, (a - b) * 100); },
  addMid: ({ int }) => { const a = int(101, 399), b = int(21, 99); return question(`${a} + ${b}`, (a + b) * 100); },
  subMid: ({ int }) => { const b = int(21, 99), a = b + int(51, 299); return question(`${a} − ${b}`, (a - b) * 100); },
  addHard: ({ int }) => { const a = int(125, 599), b = int(125, 399); return question(`${a} + ${b}`, (a + b) * 100); },
  subHard: ({ int }) => { const b = int(125, 499), a = b + int(101, 499); return question(`${a} − ${b}`, (a - b) * 100); },
  mulEasy: ({ int }) => { const a = int(3, 9), b = int(11, 19); return question(`${a} × ${b}`, a * b * 100); },
  mulMid: ({ int }) => { const a = int(21, 89), b = int(3, 9); return question(`${a} × ${b}`, a * b * 100); },
  mulHard: ({ int }) => { const a = int(12, 25), b = int(12, 25); return question(`${a} × ${b}`, a * b * 100); },
  divEasy: ({ int }) => { const b = int(3, 9), q = int(4, 12); return question(`${b * q} ÷ ${b}`, q * 100); },
  divHard: ({ int }) => { const b = int(6, 16), q = int(13, 29); return question(`${b * q} ÷ ${b}`, q * 100); },
  percentEasy: ({ int, pick }) => { const p = pick([10, 20, 25, 50]), n = int(2, 12) * 20; return question(`${p}% of ${n}`, p * n); },
  percentHard: ({ int, pick }) => { const p = pick([5, 15, 30, 35, 40, 45, 60, 75]), n = int(3, 20) * 20; return question(`${p}% of ${n}`, p * n); },
  decimalAdd: ({ int }) => { const a = quarter(int, 1, 5), b = quarter(int, 1, 5); return question(`${show(a)} + ${show(b)}`, a + b); },
  decimalSub: ({ int }) => { const b = quarter(int, 1, 5), a = b + quarter(int, 1, 6); return question(`${show(a)} − ${show(b)}`, a - b); },
  decimalMulEasy: ({ int, pick }) => { const a = pick([20, 50, 150, 250]), b = int(3, 14) * 2; return question(`${show(a)} × ${b}`, a * b); },
  decimalMulHard: ({ int, pick }) => { const a = pick([120, 130, 140, 160, 180, 220, 240, 260, 320, 350]), b = int(4, 12); return question(`${show(a)} × ${b}`, a * b); },
  square: ({ int }) => { const a = int(12, 25); return question(`${a} × ${a}`, a * a * 100); },
};
// A non-integer multiple of 0.25, in hundredths.
const quarter = (int, lo, hi) => int(lo, hi) * 100 + int(1, 3) * 25;

// One kind per position, so every round has the same mix and the same ramp.
const PLAN = [
  "addEasy", "addEasy", "subEasy", "addEasy", "subEasy", "addMid", "subEasy", "addMid", "subMid", "subMid",
  "mulEasy", "divEasy", "addMid", "mulEasy", "divEasy", "subMid", "mulEasy", "divEasy", "addHard", "mulEasy",
  "percentEasy", "mulMid", "decimalMulEasy", "subMid", "percentEasy", "divEasy", "decimalAdd", "mulMid", "addHard", "percentEasy",
  "decimalMulEasy", "mulMid", "subHard", "decimalAdd", "divHard", "square", "percentEasy", "mulMid", "decimalSub", "addHard",
  "percentHard", "divHard", "mulHard", "decimalMulHard", "subHard", "percentHard", "square", "divHard", "decimalSub", "mulHard",
  "decimalMulHard", "percentHard", "mulHard", "divHard", "square", "decimalMulHard", "mulHard", "percentHard", "subHard", "mulHard",
];

export function generateQuestions(seed) {
  const random = prng(seed);
  const int = (lo, hi) => lo + Math.floor(random() * (hi - lo + 1));
  const pick = list => list[int(0, list.length - 1)];
  const seen = new Set();
  const questions = [];
  const answers = [];
  for (const kind of PLAN) {
    let next;
    do next = KINDS[kind]({ int, pick }); while (seen.has(next.text));
    seen.add(next.text);
    questions.push({ id: questions.length + 1, text: next.text });
    answers.push(next.hundredths / 100);
  }
  return { questions, answers };
}
