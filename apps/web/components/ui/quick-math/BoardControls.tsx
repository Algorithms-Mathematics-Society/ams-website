import { useState, type ReactNode } from "react";
import type { BoardAction } from "@/lib/quickmath/api";
import { QUICK_MATH_BOARD } from "@/content/quickMath";
import styles from "./Board.module.css";

interface Props { paused: boolean; open: boolean; hasRound: boolean; busy: boolean; failed: boolean; onAction: (action: BoardAction) => void; common: ReactNode }

const COPY = QUICK_MATH_BOARD.controls;

export function BoardControls({ paused, open, hasRound, busy, failed, onAction, common }: Props) {
  const [confirming, setConfirming] = useState(false);
  if (confirming) {
    return (
      <div className={styles.controls} role="group" aria-label={COPY.newRound}>
        <p>{COPY.confirm}</p>
        <button type="button" autoFocus onClick={() => setConfirming(false)}>{COPY.confirmNo}</button>
        <button type="button" data-strong disabled={busy} onClick={() => { setConfirming(false); onAction("newRound"); }}>{COPY.confirmYes}</button>
      </div>
    );
  }
  return (
    <div className={styles.controls}>
      {failed && <p role="alert">{COPY.failed}</p>}
      {paused && <p>{QUICK_MATH_BOARD.tournament.running}</p>}
      <button type="button" disabled={busy} onClick={() => setConfirming(true)}>{COPY.newRound}</button>
      <button type="button" disabled={busy || open || !hasRound} onClick={() => onAction("open")}>{COPY.open}</button>
      <button type="button" disabled={busy || !open} onClick={() => onAction("close")}>{COPY.close}</button>
      {common}
    </div>
  );
}
