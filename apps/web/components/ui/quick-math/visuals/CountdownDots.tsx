import styles from "./Visuals.module.css";

/** 3, 2, 1 as the three circles on the "Ready?" slide, lighting in turn. */
export function CountdownDots({ count }: { count: number }) {
  return (
    <div className={styles.countdown} role="timer" aria-label={String(count)}>
      {[3, 2, 1].map(value => <span key={value} data-on={value === count || undefined} data-last={value === 1 || undefined}>{value}</span>)}
    </div>
  );
}
