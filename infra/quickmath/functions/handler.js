import { createHash, timingSafeEqual } from "node:crypto";
import { isDeviceId, normalizeName, validAnswers } from "./game.js";
import { GameError } from "./store.js";

const MAX_BODY = 32 * 1024;
const sha256 = value => createHash("sha256").update(value).digest();

// Hashing first gives equal-length buffers, so not even the length leaks.
export function adminKeyMatches(given, expected) {
  return typeof given === "string" && given !== "" && expected !== "" && timingSafeEqual(sha256(given), sha256(expected));
}

// CORS is handled here rather than by onRequest because the extra origins are a
// runtime parameter, and so that tests cover it.
export function createHandler({ store, adminKey, allowedOrigins }) {
  async function route(req) {
    const bad = error => { throw new GameError(400, { error }); };
    const admin = () => {
      if (!adminKeyMatches(req.get("x-admin-key"), adminKey().trim())) throw new GameError(401, { error: "unauthorized" });
    };
    if (req.method === "GET") {
      const { action, deviceId } = req.query;
      switch (action) {
        case "state":
          if (deviceId !== undefined && !isDeviceId(deviceId)) bad("invalid_device");
          return store.state(deviceId);
        case "board": admin(); return store.board();
        default: return bad("unknown_action");
      }
    }
    if ((req.rawBody?.length ?? 0) > MAX_BODY) throw new GameError(413, { error: "too_large" });
    if (!req.is("application/json")) throw new GameError(415, { error: "content_type" });
    const body = req.body;
    if (!body || typeof body !== "object" || Array.isArray(body)) bad("invalid_request");
    switch (body.action) {
      case "start": {
        if (!isDeviceId(body.deviceId)) bad("invalid_device");
        // null is refused by the store in free play; a tournament ignores it.
        return store.start(normalizeName(body.name), body.deviceId);
      }
      case "join": {
        if (!isDeviceId(body.deviceId)) bad("invalid_device");
        const name = normalizeName(body.name);
        if (!name) bad("invalid_name");
        return store.join(name, body.deviceId);
      }
      case "submit":
        if (!isDeviceId(body.deviceId)) bad("invalid_device");
        if (typeof body.attemptId !== "string" || body.attemptId.length > 100) bad("invalid_attempt");
        if (!validAnswers(body.answers)) bad("invalid_answers");
        return store.submit(body.attemptId, body.deviceId, body.answers);
      case "newRound": admin(); return store.newRound();
      case "open": admin(); return store.setOpen(true);
      case "close": admin(); return store.setOpen(false);
      case "newTournament": admin(); return store.newTournament();
      case "removePlayer": {
        admin();
        const name = normalizeName(body.name);
        if (!name) bad("invalid_name");
        return store.removePlayer(name);
      }
      case "startRound": admin(); return store.startRound();
      case "go": admin(); return store.go();
      case "finishRound": admin(); return store.finishRound(body.force === true);
      case "endTournament": admin(); return store.endTournament();
      default: return bad("unknown_action");
    }
  }

  return async (req, res) => {
    res.set("Cache-Control", "no-store");
    res.set("X-Content-Type-Options", "nosniff");
    res.set("Vary", "Origin");
    // Requests without an Origin (curl) are fine: CORS is not authentication.
    const origin = req.get("origin");
    if (origin) {
      if (!allowedOrigins().includes(origin)) return res.status(403).json({ error: "forbidden_origin" });
      res.set("Access-Control-Allow-Origin", origin);
    }
    if (req.method === "OPTIONS") {
      res.set("Access-Control-Allow-Methods", "GET, POST");
      res.set("Access-Control-Allow-Headers", "Content-Type, X-Admin-Key");
      res.set("Access-Control-Max-Age", "3600");
      return res.status(204).send("");
    }
    if (req.method !== "GET" && req.method !== "POST") {
      res.set("Allow", "GET, POST, OPTIONS");
      return res.status(405).json({ error: "method" });
    }
    try {
      return res.status(200).json(await route(req));
    } catch (error) {
      if (error instanceof GameError) return res.status(error.status).json(error.body);
      console.error("quickMath failed", error?.code, error?.message);
      return res.status(503).json({ error: "unavailable" });
    }
  };
}
