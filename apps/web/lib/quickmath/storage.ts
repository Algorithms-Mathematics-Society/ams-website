import type { Submission } from "./game";

/** Browser storage can be blocked or full. Every access falls back to memory. */
const DEVICE_KEY = "ams.quickmath.device";
const PENDING_KEY = "ams.quickmath.pending";
const ADMIN_KEY = "ams.quickmath.admin";
let memoryDevice = "";

function randomId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  // randomUUID needs a secure context; this builds the same shape without one.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  return [...bytes].map((byte, index) => ([4, 6, 8, 10].includes(index) ? "-" : "") + byte.toString(16).padStart(2, "0")).join("");
}

export function getDeviceId(): string {
  if (memoryDevice) return memoryDevice;
  try { memoryDevice = localStorage.getItem(DEVICE_KEY) || ""; } catch { /* blocked */ }
  if (!memoryDevice) {
    memoryDevice = randomId();
    try { localStorage.setItem(DEVICE_KEY, memoryDevice); } catch { /* blocked */ }
  }
  return memoryDevice;
}

function write(key: string, value: string | null) {
  try { if (value === null) sessionStorage.removeItem(key); else sessionStorage.setItem(key, value); } catch { /* blocked */ }
}
function read(key: string): string | null {
  try { return sessionStorage.getItem(key); } catch { return null; }
}

export const savePending = (pending: Submission | null) => write(PENDING_KEY, pending && JSON.stringify(pending));
export function readPending(): Submission | null {
  try {
    const saved = JSON.parse(read(PENDING_KEY) || "null");
    return saved && typeof saved.attemptId === "string" && Array.isArray(saved.answers) ? saved : null;
  } catch { return null; }
}

export const saveAdminKey = (key: string | null) => write(ADMIN_KEY, key);
export const readAdminKey = () => read(ADMIN_KEY);
