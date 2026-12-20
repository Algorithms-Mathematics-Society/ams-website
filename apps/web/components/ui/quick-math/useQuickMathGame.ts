import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { fetchRoundState, joinTournament, startAttempt, submitAttempt } from "@/lib/quickmath/api";
import { gameReducer, INITIAL_PHASE, isValidName, pollDelay, withRetries, type NameProblem, type Submission } from "@/lib/quickmath/game";
import { getDeviceId, readPending, savePending } from "@/lib/quickmath/storage";

const sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

/** Connects the pure game rules to the clock, the network and browser storage. */
export function useQuickMathGame() {
  const [phase, dispatch] = useReducer(gameReducer, INITIAL_PHASE);
  const starting = useRef(false);
  const sending = useRef(false);
  const pending = useRef<Submission | null>(null);
  const delay = pollDelay(phase.name);
  // Bumped to ask for fresh state at once, for example right after joining.
  const [nudge, setNudge] = useState(0);
  const [joinProblem, setJoinProblem] = useState<NameProblem | "closed" | null>(null);
  const joining = useRef(false);

  // Answers that were being sent when the page reloaded are sent again first.
  useEffect(() => {
    pending.current ??= readPending();
    if (pending.current) dispatch({ type: "resend" });
  }, []);

  useEffect(() => {
    if (!delay) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const state = await fetchRoundState(getDeviceId());
        if (!stopped) dispatch({ type: "state", state });
      } catch {
        if (!stopped) dispatch({ type: "stateFailed" });
      }
      if (!stopped) timer = setTimeout(poll, delay);
    };
    timer = setTimeout(poll, delay > 3000 && nudge === 0 ? delay : 0);
    return () => { stopped = true; clearTimeout(timer); };
  }, [delay, nudge]);

  // The only place answers are sent. `sending` and the phase make it run once.
  useEffect(() => {
    if (phase.name !== "submitting" || sending.current) return;
    sending.current = true;
    if (phase.attempt) {
      pending.current = {
        attemptId: phase.attempt.attemptId, roundId: phase.attempt.roundId, deviceId: getDeviceId(),
        total: phase.attempt.questions.length, answers: phase.answers,
      };
      savePending(pending.current);
    }
    const submission = pending.current;
    if (!submission) return;
    withRetries(() => submitAttempt(submission), sleep).then(score => {
      pending.current = null;
      savePending(null);
      dispatch(score ? { type: "scored", roundId: submission.roundId, score } : { type: "rejected", roundId: submission.roundId });
    }, () => dispatch({ type: "unsent" })).finally(() => { sending.current = false; });
  }, [phase]);

  const start = useCallback(async (rawName: string) => {
    const name = rawName.trim().replace(/\s+/g, " ");
    if (starting.current || !isValidName(name)) return;
    starting.current = true;
    try {
      // Count down before asking for questions, so the full time is for playing
      // and the server clock starts when the player's clock does.
      for (const count of [3, 2, 1]) {
        dispatch({ type: "count", count });
        await sleep(1000);
      }
      dispatch({ type: "starting" });
      const reply = await startAttempt(name, getDeviceId());
      if (reply.ok) dispatch({ type: "started", attempt: reply.attempt, now: Date.now() });
      else if (reply.error === "closed") dispatch({ type: "roundClosed" });
      else if (reply.error === "device_used") dispatch({ type: "deviceUsed", status: reply.status, score: reply.score });
      else dispatch({ type: "nameProblem", problem: reply.error === "name_taken" ? "taken" : reply.error === "invalid_name" ? "invalid" : "network" });
    } catch {
      dispatch({ type: "nameProblem", problem: "network" });
    } finally { starting.current = false; }
  }, []);

  const join = useCallback(async (rawName: string) => {
    const name = rawName.trim().replace(/\s+/g, " ");
    if (joining.current || !isValidName(name)) return;
    joining.current = true;
    setJoinProblem(null);
    try {
      const reply = await joinTournament(name, getDeviceId());
      if (!reply.ok) {
        setJoinProblem(reply.error === "name_taken" ? "taken" : reply.error === "invalid_name" ? "invalid"
          : reply.error === "not_lobby" || reply.error === "no_tournament" || reply.error === "full" ? "closed" : "network");
      }
    } catch { setJoinProblem("network"); }
    finally { joining.current = false; setNudge(value => value + 1); }
  }, []);

  return { phase, dispatch, start, join, joinProblem };
}
