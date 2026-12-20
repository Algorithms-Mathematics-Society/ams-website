"use client";

import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { getQuickMathEndpoint } from "@/lib/quickmath/api";
import { QUICK_MATH } from "@/content/quickMath";
import { NameForm } from "./NameForm";
import { PlayStage } from "./PlayStage";
import { ResultPanel } from "./ResultPanel";
import { TournamentPanel } from "./TournamentPanel";
import { useQuickMathGame } from "./useQuickMathGame";
import { OperatorTiles } from "./visuals/OperatorTiles";
import styles from "./Player.module.css";

export function QuickMathGame() {
  if (!getQuickMathEndpoint()) return <p className={styles.body}>{QUICK_MATH.unavailable}</p>;
  return <Game />;
}

function Game() {
  const { phase, dispatch, start, ready, join, joinProblem } = useQuickMathGame();
  const answerInput = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");

  function begin(playerName = name, tournament = false) {
    // Phones only open the keyboard for a focus made inside the tap itself, so
    // the answer field is on screen and focused before the countdown starts.
    flushSync(() => { void (tournament ? ready(playerName) : start(playerName)); });
    answerInput.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  switch (phase.name) {
    case "countdown":
    case "starting":
    case "playing":
      return <PlayStage phase={phase} inputRef={answerInput} dispatch={dispatch} />;
    case "name":
      return <NameForm name={name} onName={setName} problem={phase.problem} onStart={() => begin()} />;
    case "tournament":
      return <TournamentPanel phase={phase} name={name} onName={setName} joinProblem={joinProblem} onJoin={() => void join(name)} onStart={playerName => begin(playerName, true)} />;
    case "result":
      return <ResultPanel score={phase.score} />;
    default:
      return <Message phase={phase.name} trouble={"trouble" in phase && phase.trouble} onResend={() => dispatch({ type: "resend" })} />;
  }
}

interface MessageProps { phase: "loading" | "closed" | "submitting" | "unsent" | "lost" | "rejected"; trouble: boolean; onResend: () => void }
function Message({ phase, trouble, onResend }: MessageProps) {
  const waiting = phase === "loading" ? QUICK_MATH.loading : phase === "submitting" ? QUICK_MATH.submitting : null;
  const copy = phase === "loading" || phase === "submitting" ? null : QUICK_MATH[phase];
  return (
    <div className={styles.panel} role="status">
      {phase === "closed" && <OperatorTiles />}
      {waiting && <p className={styles.waiting}>{waiting}</p>}
      {copy && <><h2 className={styles.title}>{copy.title}</h2><p className={styles.body}>{copy.body}</p></>}
      {trouble && <p className={styles.problem}>{QUICK_MATH.trouble}</p>}
      {phase === "unsent" && <button type="button" className={styles.primary} onClick={onResend}>{QUICK_MATH.unsent.action}</button>}
    </div>
  );
}
