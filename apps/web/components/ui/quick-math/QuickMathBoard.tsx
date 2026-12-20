"use client";

import { useState } from "react";
import { getQuickMathEndpoint } from "@/lib/quickmath/api";
import { tournamentStatus } from "@/lib/quickmath/tournament";
import { QUICK_MATH, QUICK_MATH_BOARD as COPY } from "@/content/quickMath";
import { BoardKeyForm } from "./BoardKeyForm";
import { CommonControls, type BoardMode } from "./CommonControls";
import { FreePlayBoard } from "./FreePlayBoard";
import { TournamentControls } from "./TournamentControls";
import { TournamentView } from "./TournamentView";
import { useBoard } from "./useBoard";
import { Crowd } from "./Crowd";
import styles from "./Board.module.css";

export function QuickMathBoard() {
  const { view, applyKey, act, busy, failed } = useBoard();
  const [chosen, setChosen] = useState<BoardMode | null>(null);
  const { board } = view;
  if (!getQuickMathEndpoint()) return <p className={styles.center}>{QUICK_MATH.unavailable}</p>;
  if (view.ready && !view.key) return <BoardKeyForm wrong={view.wrongKey} onKey={applyKey} />;
  if (!board) return <p className={styles.center} role="status">{view.stale ? COPY.stale : COPY.loading}</p>;

  const t = board.tournament ?? null;
  const mode = chosen ?? (t ? "tournament" : "free");
  const common = <CommonControls mode={mode} onMode={setChosen} />;
  const updated = <p data-stale={view.stale || undefined}>{view.stale && `${COPY.stale} · `}{COPY.updated} {view.updated}</p>;
  if (mode === "free") {
    return <FreePlayBoard paused={Boolean(t)} board={board} busy={busy} failed={failed} onAction={action => void act(action)} common={common} updated={updated} />;
  }
  return (
    <>
      <p className={styles.status} data-open={t?.phase === "round" || undefined} role="status">{t && t.phase !== "lobby" ? tournamentStatus(t) : ""}</p>
      <TournamentControls t={t} busy={busy} common={common} onAction={act} />
      {t ? <TournamentView t={t} players={board.players} total={board.total} busy={busy} onRemove={name => void act("removePlayer", { name })} />
        : <p className={styles.center}>{COPY.tournament.none}</p>}
      <div className={styles.foot}>{t && t.phase !== "lobby" ? <Crowd joined={t.joined.length} remaining={t.remaining} /> : <p />}{updated}</div>
    </>
  );
}
