import { garamond } from "@/components/ui/quick-math/font";
import { DeckChrome } from "@/components/ui/quick-math/DeckChrome";
import { QuickMathGame } from "@/components/ui/quick-math/QuickMathGame";
import styles from "@/components/ui/quick-math/Player.module.css";
import { QUICK_MATH } from "@/content/quickMath";

/** A focused game screen in the rules deck's style: no site header or footer. */
export function QuickMathRound() {
  return (
    <section className={`${styles.game} ${garamond.variable}`} aria-labelledby="quick-math-heading">
      <header className={styles.header}>
        <DeckChrome />
        <h1 id="quick-math-heading" className={styles.heading}>{QUICK_MATH.heading}</h1>
      </header>
      <div className={styles.wrap}>
        <QuickMathGame />
        <noscript><p className={styles.body}>{QUICK_MATH.noScript}</p></noscript>
      </div>
    </section>
  );
}
