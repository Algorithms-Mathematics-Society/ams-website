import type { BoardRow } from "@/lib/quickmath/board";
import { QUICK_MATH_BOARD } from "@/content/quickMath";
import styles from "./Board.module.css";

interface Props { rows: BoardRow[]; total: number }

export function Leaderboard({ rows, total }: Props) {
  const { columns } = QUICK_MATH_BOARD;
  return (
    <table className={styles.table}>
      <thead>
        <tr><th scope="col">{columns.rank}</th><th scope="col">{columns.name}</th><th scope="col">{columns.score}</th><th scope="col">{columns.time}</th></tr>
      </thead>
      <tbody>
        {rows.map(row => (
          <tr key={row.rank} data-first={row.rank === 1 || undefined}>
            <td>{row.rank}</td><td className={styles.player}>{row.name}</td>
            <td><strong>{row.score}</strong><span> / {total}</span></td><td>{row.time}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
