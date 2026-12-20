import { garamond } from "@/components/ui/quick-math/font";
import { DeckChrome } from "@/components/ui/quick-math/DeckChrome";
import { QuickMathBoard } from "@/components/ui/quick-math/QuickMathBoard";
import styles from "@/components/ui/quick-math/Board.module.css";
import { QUICK_MATH, QUICK_MATH_BOARD } from "@/content/quickMath";

export function QuickMathPresenter() {
  return (
    <section className={`${styles.screen} ${garamond.variable}`} aria-labelledby="quick-math-board-heading">
      <DeckChrome />
      <div className={styles.brand}><h1 id="quick-math-board-heading">{QUICK_MATH_BOARD.heading}</h1></div>
      <QuickMathBoard />
      <noscript><p>{QUICK_MATH.noScript}</p></noscript>
    </section>
  );
}
