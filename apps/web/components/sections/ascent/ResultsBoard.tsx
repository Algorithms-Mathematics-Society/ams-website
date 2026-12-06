import { Container } from "@/components/ui/Container";
import { Reveal } from "@/components/ui/Reveal";
import { ASCENT_RESULTS, PLATE_CREDIT } from "@/content/ascentResults";
import { Constellation } from "./Constellation";
import neutral from "@/components/ui/Neutral.module.css";
import styles from "./Results.module.css";

const [first, second, third, ...rest] = ASCENT_RESULTS.teams;
// Second, first, third: the winner sits in the middle on wide screens and
// first in source order, so the reading order stays 1, 2, 3 on a phone.
const podium = [second, first, third];

export function ResultsBoard() {
  return (
    <section className={`${neutral.section} ${neutral.subtle}`} aria-labelledby="ascent-standings">
      <Container>
        <h2 id="ascent-standings" className={neutral.title}>Final standings</h2>
        <p className={`${neutral.body} ${styles.method}`}>{ASCENT_RESULTS.method}</p>

        <ol className={styles.podium}>
          {podium.map((team) => (
            <li key={team.team} className={styles[`place${team.rank}`]}>
              <Reveal className={`${styles.card} ${team.qualified ? styles.qualified : ""}`}>
                <div className={styles.cardHead}>
                  <span className={styles.rank}>{team.rank}</span>
                  <Constellation team={team.team} className={styles.figure} displayWidth={132} />
                </div>
                <h3 className={styles.teamName}>{team.team}</h3>
                <p className={styles.time}>
                  {team.milliseconds.toFixed(2)}<span className={styles.unit}>ms</span>
                </p>
                <p className={styles.spread}>spread {team.spread.toFixed(2)} ms</p>
                <ul className={styles.members}>
                  {team.members.map((member) => <li key={member}>{member}</li>)}
                </ul>
                {team.qualified ? <p className={styles.badge}>Through to the finale</p> : null}
              </Reveal>
            </li>
          ))}
        </ol>

        <ul className={styles.rows}>
          {rest.map((team) => (
            <li key={team.team}>
              <Reveal className={`${styles.row} ${team.qualified ? styles.qualified : ""}`}>
                <span className={styles.rowRank}>{team.rank}</span>
                <Constellation team={team.team} className={styles.rowFigure} displayWidth={72} />
                <div className={styles.rowMain}>
                  <h3 className={styles.rowName}>{team.team}</h3>
                  <ul className={styles.rowMembers}>
                    {team.members.map((member) => <li key={member}>{member}</li>)}
                  </ul>
                </div>
                <div className={styles.rowTime}>
                  <span className={styles.time}>{team.milliseconds.toFixed(2)}<span className={styles.unit}>ms</span></span>
                  <span className={styles.spread}>spread {team.spread.toFixed(2)} ms</span>
                </div>
                <span className={team.qualified ? styles.rowBadge : styles.rowBadgeMuted}>
                  {team.qualified ? "Qualified" : "Qualified for individual selection"}
                </span>
              </Reveal>
            </li>
          ))}
        </ul>

        <p className={styles.note}>{ASCENT_RESULTS.qualifiedNote}</p>
        <p className={styles.credit}>{PLATE_CREDIT}</p>
      </Container>
    </section>
  );
}
