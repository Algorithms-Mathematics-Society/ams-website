import type { Match, MatchSide } from "@/lib/quickmath/tournament";
import { QUICK_MATH_BOARD } from "@/content/quickMath";
import styles from "./Board.module.css";

interface Props { match: Match; variant: "live" | "upcoming" | "result"; compact: boolean }
const COPY = QUICK_MATH_BOARD.tournament;

/** One pairing: two stacked rows, or one line when there are many. */
export function MatchCard({ match, variant, compact }: Props) {
  const side = (who: "a" | "b", player: MatchSide | null) => {
    const outcome = variant === "result" && match.winner ? (match.winner === who ? "win" : "lose") : undefined;
    if (!player) return <span className={styles.side} data-bye><span className={styles.seed} /><span className={styles.sideName}>{COPY.bye}</span></span>;
    return (
      <span className={styles.side} data-outcome={outcome}>
        {variant === "live" ? <span className={styles.dot} data-status={player.status} aria-label={player.status} />
          : <span className={styles.seed}>{player.seed ?? ""}</span>}
        <span className={styles.sideName}>{player.name}</span>
        {variant === "result" && match.b && <span className={styles.sideScore}>{player.score ?? 0}</span>}
      </span>
    );
  };
  return (
    <li className={styles.match}>
      {side("a", match.a)}
      <em className={styles.vs}>{compact ? "v" : COPY.vs}</em>
      {side("b", match.b)}
    </li>
  );
}
