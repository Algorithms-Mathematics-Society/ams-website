import styles from "./Visuals.module.css";

interface Row { name: string; score: number; mine?: boolean }

/** Two scores as bars out of 60, yours in gold. */
export function ScoreBars({ rows, total = 60 }: { rows: Row[]; total?: number }) {
  return (
    <div className={styles.bars}>
      {rows.map(row => (
        <div key={row.name} className={styles.barRow} data-mine={row.mine || undefined}>
          <span className={styles.barName}>{row.name}</span>
          <span className={styles.barTrack}><span style={{ width: `${Math.min(100, (row.score / total) * 100)}%` }} /></span>
          <span className={styles.barScore}>{row.score}</span>
        </div>
      ))}
    </div>
  );
}
