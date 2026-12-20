import styles from "./Visuals.module.css";

type Kind = "tick" | "bye" | "champion";

/** Small single-purpose drawings: answers in, a bye, the champion's dot. */
export function Glyph({ kind }: { kind: Kind }) {
  if (kind === "champion") return <span className={styles.bigDot} aria-hidden="true" />;
  if (kind === "tick") {
    return (
      <svg className={styles.glyph} viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r="54" className={styles.navyFill} />
        <path d="M36 62 L53 78 L86 44" className={styles.tickPath} />
      </svg>
    );
  }
  return (
    <svg className={styles.glyphWide} viewBox="0 0 300 80" aria-hidden="true">
      <circle cx="24" cy="40" r="14" className={styles.navyFill} />
      <path d="M38 40 H262" className={styles.passLine} />
      <circle cx="140" cy="40" r="9" className={styles.ghost} />
      <circle cx="276" cy="40" r="14" className={styles.goldFill} />
    </svg>
  );
}
