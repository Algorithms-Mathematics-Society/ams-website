import { useState, type CSSProperties } from "react";
import { chipLayout, type DotStatus } from "@/lib/quickmath/tournament";
import { QUICK_MATH_BOARD } from "@/content/quickMath";
import styles from "./Board.module.css";

interface Props { names: { name: string; status: DotStatus | null }[]; busy: boolean; onRemove?: (name: string) => void; narrow?: boolean }
const COPY = QUICK_MATH_BOARD.tournament;

/** Names in a grid sized to fit the screen; a status dot when a round is live. */
export function LobbyChips({ names, busy, onRemove, narrow = false }: Props) {
  const [removing, setRemoving] = useState<string | null>(null);
  const { cols, font } = chipLayout(names.length, narrow);
  return (
    <ul className={styles.chips} style={{ "--cols": cols, "--f": font } as CSSProperties}>
      {names.map(({ name, status }) => (
        <li key={name} data-status={status ?? undefined} data-removing={removing === name || undefined}>
          {status && <span className={styles.dot} data-status={status} aria-label={status} />}
          <span className={styles.chipName}>{name}</span>
          {onRemove && (removing === name ? (
            <span className={styles.chipConfirm}>
              {COPY.confirmRemove}
              <button type="button" disabled={busy} onClick={() => { setRemoving(null); onRemove(name); }}>{COPY.yes}</button>
              <button type="button" onClick={() => setRemoving(null)}>{COPY.no}</button>
            </span>
          ) : <button type="button" className={styles.remove} aria-label={COPY.remove(name)} onClick={() => setRemoving(name)}>×</button>)}
        </li>
      ))}
    </ul>
  );
}
