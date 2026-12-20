import styles from "./Visuals.module.css";

/** The four operator tiles from the title slide. */
export function OperatorTiles() {
  return (
    <div className={styles.tiles} aria-hidden="true">
      {["+", "−", "×", "÷"].map((sign, index) => <span key={sign} data-tile={index}>{sign}</span>)}
    </div>
  );
}
