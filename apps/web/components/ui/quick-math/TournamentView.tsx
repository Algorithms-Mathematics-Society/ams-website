import type { CSSProperties } from "react";
import type { BoardPlayer } from "@/lib/quickmath/board";
import { finalLine, readyLine, realMatches, roundLayout, seedOf, waitingForGo, warmupStatuses, type BoardTournament, type Match } from "@/lib/quickmath/tournament";
import { QUICK_MATH_BOARD } from "@/content/quickMath";
import { Bracket } from "./Bracket";
import { JoinAddress } from "./JoinAddress";
import { LobbyChips } from "./LobbyChips";
import { MatchCard } from "./MatchCard";
import { PairCard } from "./PairCard";
import { SeatDots } from "./visuals/SeatDots";
import { TickRing } from "./visuals/TickRing";
import styles from "./Board.module.css";

interface Props { t: BoardTournament; players: BoardPlayer[]; total: number; busy: boolean; onRemove: (name: string) => void }
const COPY = QUICK_MATH_BOARD.tournament;

/** The big picture for each tournament phase: one headline, one visual. */
export function TournamentView({ t, players, total, busy, onRemove }: Props) {
  if (t.phase === "lobby") {
    return (
      <div className={styles.stack} data-view="lobby">
        <div className={styles.lobbyHead}>
          <JoinAddress lead={COPY.joinLead} />
          <div className={styles.hall}>
            <SeatDots count={Math.max(t.joined.length, 1)} muted={t.joined.length ? 0 : 1} newest={t.joined.at(-1)} label={COPY.joined(t.joined.length)} />
            <p className={styles.hallCount}>{COPY.joined(t.joined.length)}</p>
          </div>
        </div>
        <LobbyChips names={t.joined.map(name => ({ name, status: null }))} busy={busy} onRemove={onRemove} />
      </div>
    );
  }
  if (t.phase === "done") {
    return (
      <div className={styles.champion} data-view="done">
        <span className={styles.championDot} />
        <p className={styles.championLabel}>{COPY.champion}</p>
        <p className={styles.championName}>{t.champion}</p>
        {finalLine(t) && <p className={styles.finalLine}>{COPY.final} · {finalLine(t)}</p>}
      </div>
    );
  }
  if (t.phase === "round" && t.roundNo === 0) {
    const names = warmupStatuses(t.joined, players.map(player => ({ name: player.name, status: player.status })));
    const finished = names.filter(name => name.status === "done").length;
    return (
      <div className={styles.stack} data-view="warmup">
        <h2 className={styles.headline}>{t.roundName}{waitingForGo(t) && ` · ${readyLine(t)}`}</h2>
        <div className={styles.warmup}>
          <TickRing states={names.map(name => name.status)} label={COPY.finished(finished, names.length)}>
            <strong>{finished}</strong><span>{COPY.ofFinished(names.length)}</span>
          </TickRing>
          <LobbyChips names={names} busy={busy} narrow />
        </div>
      </div>
    );
  }
  if (t.phase === "between" && t.roundNo === 0) {
    const upcoming: Match[] = t.upcoming.map(pair => ({
      a: { name: pair.a, seed: seedOf(t, pair.a), score: null, timeMs: null, status: "waiting" },
      b: pair.b === null ? null : { name: pair.b, seed: seedOf(t, pair.b), score: null, timeMs: null, status: "waiting" },
      winner: null,
    }));
    return (
      <div className={styles.stack} data-view="seeded">
        <h2 className={styles.headline}>{COPY.seeded}</h2>
        {upcoming.length <= 8 ? <Bracket matches={upcoming} mode="seed" /> : <Rows matches={upcoming} result={false} />}
        <p className={styles.next}>{COPY.next(t.nextRoundName ?? "")}</p>
      </div>
    );
  }
  const result = t.phase === "between";
  const layout = roundLayout(t.matches);
  const shown = layout === "tree" ? t.matches : realMatches(t.matches);
  return (
    <div className={styles.stack} data-view={result ? "result" : "live"} data-layout={layout}>
      <h2 className={styles.headline}>{t.roundName}{waitingForGo(t) && ` · ${readyLine(t)}`}</h2>
      {layout === "tree" ? <Bracket matches={shown} mode={result ? "result" : "live"} />
        : layout === "rows" ? <Rows matches={shown} result={result} />
        : (
          <ol className={styles.pairs} data-layout={layout} data-count={shown.length}
            style={{ "--rows": layout === "big" ? shown.length : Math.ceil(shown.length / 2) } as CSSProperties}>
            {shown.map((match, index) => <PairCard key={index} match={match} result={result} total={total} />)}
          </ol>
        )}
      {result && t.nextRoundName && <p className={styles.next}>{COPY.next(t.nextRoundName)}</p>}
    </div>
  );
}

function Rows({ matches, result }: { matches: Match[]; result: boolean }) {
  return (
    <ol className={styles.rows} style={{ "--rows": Math.ceil(matches.length / 3) } as CSSProperties}>
      {matches.map((match, index) => <MatchCard key={index} match={match} variant={result ? "result" : "upcoming"} compact />)}
    </ol>
  );
}
