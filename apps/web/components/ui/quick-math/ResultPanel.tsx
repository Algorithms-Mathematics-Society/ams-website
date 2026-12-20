import type { Score } from "@/lib/quickmath/game";
import { QUICK_MATH } from "@/content/quickMath";
import { TickBar } from "./visuals/TickBar";
import styles from "./Player.module.css";

interface Props { score: Score }

export function ResultPanel({ score }: Props) {
  return (
    <div className={styles.panel} role="status" data-quick-math-result>
      <h2 className={styles.body}>{QUICK_MATH.result.label}</h2>
      <p className={styles.score}><strong>{score.score}</strong> / {score.total}</p>
      <div className={styles.scoreTicks}><TickBar total={score.total} filled={score.score} gold label={`${score.score} of ${score.total}`} /></div>
      {score.attempted !== null && <p className={styles.attempted}>{score.attempted} {QUICK_MATH.result.attempted}</p>}
      {score.late && <p className={styles.problem}>{QUICK_MATH.result.late}</p>}
      <p className={styles.body}>{QUICK_MATH.result.played}</p>
    </div>
  );
}
