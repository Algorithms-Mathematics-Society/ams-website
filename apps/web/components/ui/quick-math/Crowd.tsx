import { QUICK_MATH_BOARD } from "@/content/quickMath";
import styles from "./Board.module.css";

/** A quiet row: navy for players still in, pale for the crowd. */
export function Crowd({ joined, remaining }: { joined: number; remaining: number }) {
  const label = QUICK_MATH_BOARD.tournament.stillIn(remaining, joined);
  return (
    <p className={styles.crowd} aria-label={label}>
      <span className={styles.crowdDots} aria-hidden="true">
        {Array.from({ length: joined }, (_, index) => <i key={index} data-in={index < remaining || undefined} />)}
      </span>
      <span>{label}</span>
    </p>
  );
}
