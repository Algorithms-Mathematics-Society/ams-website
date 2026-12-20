import { useState, type ReactNode } from "react";
import type { NameProblem, Phase } from "@/lib/quickmath/game";
import { playerView, stepper, throughTo, type TournamentState } from "@/lib/quickmath/tournament";
import { QUICK_MATH, QUICK_MATH_TOURNAMENT as COPY } from "@/content/quickMath";
import { NameForm } from "./NameForm";
import { Glyph } from "./visuals/Glyph";
import { ScoreBars } from "./visuals/ScoreBars";
import { SeatDots } from "./visuals/SeatDots";
import styles from "./Player.module.css";

interface Props {
  phase: Extract<Phase, { name: "tournament" }>;
  name: string;
  onName: (name: string) => void;
  joinProblem: NameProblem | "closed" | null;
  onJoin: () => void;
  onStart: (name: string) => void;
}

/** One instruction and one picture per tournament state. */
export function TournamentPanel({ phase, name, onName, joinProblem, onJoin, onStart }: Props) {
  const [tapped, setTapped] = useState<string | null>(null);
  const t = phase.t;
  if (!t) return <Panel title={phase.answersIn ? COPY.answersIn : QUICK_MATH.loading} body={phase.answersIn ? COPY.watch : undefined} visual={phase.answersIn ? <Glyph kind="tick" /> : null} />;
  const view = playerView(t);
  const steps = t.me ? <Stepper t={t} /> : null;
  const seats = (gold: number | null, muted: number) => (
    <div className={styles.seatBox}><SeatDots count={Math.max(t.joinedCount, 1)} gold={gold} muted={muted} label={COPY.joinedCount(t.joinedCount)} /></div>
  );
  switch (view.kind) {
    case "join":
      return <NameForm name={name} onName={onName} problem={joinProblem} onStart={onJoin} submitLabel={COPY.join} />;
    case "joined":
      return <Panel steps={steps} visual={seats(Math.floor(Math.min(t.joinedCount, 8) / 2), 0)} title={COPY.joined(view.name)} body={`${COPY.watch} ${COPY.joinedCount(view.count)}`} />;
    case "late":
      return <Panel visual={seats(null, t.joinedCount)} title={COPY.late} body={COPY.now(view.roundName)} />;
    case "play": {
      // One tap only: the round marks this round as started from this page.
      const key = `${t.id}:${t.roundNo}`;
      return (
        <div className={styles.panel}>
          {steps}
          <p className={styles.round}>{view.roundName}</p>
          {view.opponent ? <Versus me={COPY.you} other={view.opponent} /> : <p className={styles.title}>{COPY.warmup}</p>}
          <button type="button" className={`${styles.primary} ${styles.start}`} disabled={tapped === key}
            onClick={() => { setTapped(key); onStart(t.me?.name ?? ""); }}>{QUICK_MATH.name.submit}</button>
          <p className={styles.note}>{QUICK_MATH.name.stay}</p>
        </div>
      );
    }
    case "lost":
      return <Panel steps={steps} title={QUICK_MATH.lost.title} body={COPY.now(view.roundName)} />;
    case "answersIn":
      return <Panel steps={steps} visual={<Glyph kind="tick" />} title={COPY.answersIn} body={COPY.watch} />;
    case "bye":
      return <Panel steps={steps} visual={<Glyph kind="bye" />} title={COPY.bye} body={COPY.now(view.roundName)} />;
    case "wait":
      return <Panel steps={steps} title={COPY.watch} body={COPY.now(view.roundName)} />;
    case "seeded":
      return <Panel steps={steps} visual={view.bye ? <Glyph kind="bye" /> : view.opponent ? <Versus me={COPY.you} other={view.opponent} /> : null}
        title={view.seed ? COPY.seed(view.seed) : COPY.watch}
        body={view.bye ? COPY.nextBye(throughTo(view.next)) : view.opponent ? COPY.nextOpponent(throughTo(view.next), view.opponent) : undefined} />;
    case "through": {
      const { last } = view;
      const bars = !last.bye && last.myScore !== null
        ? <ScoreBars rows={[{ name: COPY.you, score: last.myScore, mine: true }, { name: last.oppName ?? "", score: last.oppScore ?? 0 }]} />
        : <Glyph kind="bye" />;
      return <Panel steps={steps} visual={bars} title={COPY.through(throughTo(view.next))} body={last.bye ? COPY.hadBye : undefined} />;
    }
    case "out": {
      const last = view.last;
      const line = last && !last.bye && last.myScore !== null ? `${COPY.you} ${last.myScore} · ${last.oppName ?? ""} ${last.oppScore ?? 0}` : "";
      return <Panel steps={steps} visual={seats(Math.floor(Math.min(t.joinedCount, 8) / 2), t.joinedCount)} title={COPY.out}
        body={[line, view.next ? COPY.next(view.next) : COPY.now(view.roundName)].filter(Boolean).join(". ")} />;
    }
    case "champion":
      return <Panel steps={steps} visual={<Glyph kind="champion" />} title={COPY.champion} body={COPY.championBody} />;
    case "winner":
      return <Panel steps={steps} title={view.name ? COPY.winner(view.name) : COPY.over} body={view.name ? undefined : COPY.onScreen} />;
  }
}

function Stepper({ t }: { t: TournamentState }) {
  return (
    <ol className={styles.stepper} aria-label="Rounds">
      {stepper(t).map(step => <li key={step.name} data-state={step.state} aria-current={step.state === "current" ? "step" : undefined}>{step.short}</li>)}
    </ol>
  );
}

function Versus({ me, other }: { me: string; other: string }) {
  return <div className={styles.versus}><div><span>{me}</span></div><em>{COPY.vs}</em><div><span>{other}</span></div></div>;
}

function Panel({ title, body, visual, steps }: { title: string; body?: string; visual?: ReactNode; steps?: ReactNode }) {
  return (
    <div className={styles.panel} role="status" data-quick-math-tournament>
      {steps}
      {visual && <div className={styles.visual}>{visual}</div>}
      <h2 className={styles.title}>{title}</h2>
      {body && <p className={styles.body}>{body}</p>}
    </div>
  );
}
