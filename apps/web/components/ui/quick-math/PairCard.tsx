import type { Match, MatchSide } from "@/lib/quickmath/tournament";
import { QUICK_MATH_BOARD } from "@/content/quickMath";
import styles from "./Board.module.css";

interface Props { match: Match; result: boolean; total: number }

/** Two player cards facing each other, as on the head to head slide. */
export function PairCard({ match, result, total }: Props) {
  const card = (who: "a" | "b", side: MatchSide | null) => {
    if (!side) return <div className={styles.card} data-bye><span className={styles.cardName}>{QUICK_MATH_BOARD.tournament.bye}</span></div>;
    const outcome = result && match.winner ? (match.winner === who ? "win" : "lose") : undefined;
    return (
      <div className={styles.card} data-outcome={outcome}>
        <span className={styles.dot} data-status={result ? (outcome === "win" ? "done" : "lose") : side.status} />
        <span className={styles.cardName}>{side.name}</span>
        {result && <span className={styles.cardScore}>{side.score ?? 0}</span>}
        {result && <span className={styles.cardBar}><span style={{ width: `${Math.min(100, ((side.score ?? 0) / total) * 100)}%` }} /></span>}
      </div>
    );
  };
  return <li className={styles.pair}>{card("a", match.a)}<em className={styles.vs}>{QUICK_MATH_BOARD.tournament.vs}</em>{card("b", match.b)}</li>;
}
