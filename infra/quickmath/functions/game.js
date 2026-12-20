// Pure rules: input normalisation, answer parsing, scoring and board order.
export const DURATION_MS = 60_000;
export const GRACE_MS = 20_000;

// Returns { name, nameKey } or null. Letters and combining marks of any script
// are allowed, which covers the Indian scripts.
export function normalizeName(value) {
  if (typeof value !== "string" || value.length > 200 || /\p{Cc}/u.test(value)) return null;
  const name = value.normalize("NFKC")
    .replace(/[\u200c\u200d]/g, "") // invisible joiners typed by Indic keyboards
    .replace(/\u2019/g, "'") // iOS smart punctuation
    .replace(/\s+/g, " ").trim();
  const length = [...name].length;
  if (length < 2 || length > 40) return null;
  if (!/^[\p{L}\p{M}\p{Nd} .'-]+$/u.test(name) || !/[\p{L}\p{Nd}]/u.test(name)) return null;
  return { name, nameKey: name.toLowerCase().normalize("NFKC") };
}

export const isDeviceId = value => typeof value === "string" && /^[A-Za-z0-9-]{8,64}$/.test(value);

// Returns a finite number, or null for anything that is not a plain decimal.
export function parseAnswer(value) {
  const text = String(value ?? "").trim();
  if (text.length > 32 || !/^-?(\d+([.,]\d*)?|[.,]\d+)$/.test(text)) return null;
  return Number(text.replace(",", "."));
}

// Structure must be valid; a mistyped value is only a wrong answer, never a
// reason to reject the whole submission.
export function validAnswers(answers) {
  return Array.isArray(answers) && answers.length <= 200 && answers.every(item =>
    item && typeof item === "object" && !Array.isArray(item) &&
    Number.isInteger(item.id) &&
    (item.value == null || typeof item.value === "string" || typeof item.value === "number"));
}

// expected[i] is the answer to question id i + 1.
export function scoreAnswers(submitted, expected) {
  const kept = new Map();
  for (const { id, value } of submitted) {
    if (id < 1 || id > expected.length || kept.has(id)) continue;
    kept.set(id, String(value ?? "").trim().slice(0, 32));
  }
  let score = 0;
  const answers = [];
  for (const [id, value] of kept) {
    if (!value) continue;
    answers.push({ id, value });
    const given = parseAnswer(value);
    if (given !== null && Math.abs(given - Math.round(expected[id - 1] * 100) / 100) < 1e-9) score += 1;
  }
  return { score, attempted: answers.length, answers };
}

export function sortPlayers(players) {
  const done = player => player.status === "done";
  return [...players].sort((a, b) =>
    done(b) - done(a) ||
    (done(a) ? b.score - a.score || a.timeMs - b.timeMs : 0) ||
    a.name.localeCompare(b.name));
}
