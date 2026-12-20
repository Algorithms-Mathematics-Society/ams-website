import styles from "./Visuals.module.css";

interface Props { total: number; filled: number; gold?: boolean; label?: string }

/** A row of ticks: the timer draining, or a score out of 60. */
export function TickBar({ total, filled, gold = false, label }: Props) {
  return (
    <div className={styles.tickBar} data-gold={gold || undefined} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {Array.from({ length: total }, (_, index) => <span key={index} data-on={index < filled || undefined} />)}
    </div>
  );
}
