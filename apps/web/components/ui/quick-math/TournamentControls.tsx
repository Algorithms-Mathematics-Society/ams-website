import { useState, type ReactNode } from "react";
import type { ActionReply, BoardAction } from "@/lib/quickmath/api";
import { waitingForGo, type BoardTournament } from "@/lib/quickmath/tournament";
import { QUICK_MATH_BOARD } from "@/content/quickMath";
import styles from "./Board.module.css";

interface Props {
  t: BoardTournament | null; busy: boolean; common: ReactNode;
  onAction: (action: BoardAction, extra?: Record<string, unknown>) => Promise<ActionReply | null>;
}
type Ask = null | "new" | "end" | { playing: number };
const COPY = QUICK_MATH_BOARD.tournament;

export function TournamentControls({ t, busy, common, onAction }: Props) {
  const [ask, setAsk] = useState<Ask>(null);
  const [error, setError] = useState("");
  async function run(action: BoardAction, extra?: Record<string, unknown>) {
    setAsk(null);
    setError("");
    const reply = await onAction(action, extra);
    if (reply && !reply.ok) {
      if (reply.error === "still_playing") setAsk({ playing: reply.playing ?? 0 });
      // A double click or a stale view gets wrong_phase; the board re-fetches, so stay quiet.
      else if (reply.error !== "wrong_phase") setError(COPY.errors[reply.error] ?? QUICK_MATH_BOARD.controls.failed);
    }
  }
  if (ask) {
    const [text, yes, action, extra] = ask === "new" ? [COPY.confirmNew, COPY.confirmNewYes, "newTournament", undefined] as const
      : ask === "end" ? [COPY.confirmEnd, COPY.confirmEndYes, "endTournament", undefined] as const
      : [COPY.stillPlaying(ask.playing), COPY.finishAnyway, "finishRound", { force: true }] as const;
    return (
      <div className={styles.controls} role="group">
        <p>{text}</p>
        <button type="button" autoFocus onClick={() => setAsk(null)}>{QUICK_MATH_BOARD.controls.confirmNo}</button>
        <button type="button" data-strong disabled={busy} onClick={() => void run(action, extra)}>{yes}</button>
      </div>
    );
  }
  const live = t?.phase === "round";
  const startable = t?.phase === "lobby" || t?.phase === "between";
  const next = t?.nextRoundName ?? (t?.phase === "lobby" ? "Warm-up" : "round");
  return (
    <div className={styles.controls}>
      {error && <p role="alert">{error}</p>}
      <button type="button" disabled={busy} onClick={() => setAsk("new")}>{COPY.newTournament}</button>
      {startable && <button type="button" data-strong disabled={busy} onClick={() => void run("startRound")}>{COPY.startRound(next)}</button>}
      {live && t && waitingForGo(t) && <button type="button" data-strong disabled={busy} onClick={() => void run("go")}>{COPY.startNow}</button>}
      {live && t && !waitingForGo(t) && <button type="button" data-strong disabled={busy} onClick={() => void run("finishRound")}>{COPY.finishRound}</button>}
      {t && <button type="button" disabled={busy} onClick={() => setAsk("end")}>{COPY.end}</button>}
      {common}
    </div>
  );
}
