import { Container } from "@/components/ui/Container";
import { Reveal } from "@/components/ui/Reveal";
import { ASCENT_RESULTS } from "@/content/ascentResults";
import neutral from "@/components/ui/Neutral.module.css";
import styles from "./Results.module.css";

export function ResultsIntro() {
  return (
    <section className={neutral.section} aria-labelledby="ascent-results-title">
      <Container>
        <p className={neutral.eyebrow}>{ASCENT_RESULTS.eyebrow}</p>
        <h1 id="ascent-results-title" className={`${neutral.title} ${styles.pageTitle}`}>
          {ASCENT_RESULTS.title}
        </h1>
        <p className={`${neutral.body} ${styles.lede}`}>{ASCENT_RESULTS.lede}</p>
        <Reveal>
          <p className={`${neutral.body} ${styles.congrats}`}>{ASCENT_RESULTS.congratulations}</p>
        </Reveal>
      </Container>
    </section>
  );
}
