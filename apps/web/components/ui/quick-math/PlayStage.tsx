import { useState, type CSSProperties, type Dispatch, type FormEvent, type PointerEvent, type MouseEvent, type RefObject } from "react";
import { cleanTyping, normaliseAnswer, TOTAL_QUESTIONS, type GameEvent, type Phase } from "@/lib/quickmath/game";
import { QUICK_MATH, QUICK_MATH_TOURNAMENT } from "@/content/quickMath";
import { RoundClock } from "./RoundClock";
import { CountdownDots } from "./visuals/CountdownDots";
import styles from "./Player.module.css";

interface Props {
  phase: Extract<Phase, { name: "countdown" | "starting" | "playing" }>;
  inputRef: RefObject<HTMLInputElement | null>;
  dispatch: Dispatch<GameEvent>;
}

/** Taps on the buttons must not take focus, or phones would hide the keyboard. */
const keepFocus = (event: PointerEvent | MouseEvent) => event.preventDefault();

export function PlayStage({ phase, inputRef, dispatch }: Props) {
  const [typed, setTyped] = useState("");
  const playing = phase.name === "playing";
  const total = playing ? phase.attempt.questions.length : TOTAL_QUESTIONS;
  const text = playing ? phase.attempt.questions[phase.index].text
    : phase.name === "countdown" ? String(phase.count) : phase.waiting ? QUICK_MATH_TOURNAMENT.waiting : QUICK_MATH.play.starting;

  function move(event: GameEvent) {
    setTyped("");
    dispatch(event);
    inputRef.current?.focus({ preventScroll: true });
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (playing && normaliseAnswer(typed)) move({ type: "answer", value: typed });
    else inputRef.current?.focus({ preventScroll: true });
  }

  return (
    <form className={styles.stage} onSubmit={submit} data-quick-math-stage={phase.name}>
      <div className={styles.topline}>
        <p className={styles.counter}>{playing ? `${phase.index + 1} / ${total}` : QUICK_MATH.play.ready}</p>
        {playing && <RoundClock endsAt={phase.endsAt} durationMs={phase.attempt.durationMs} onExpire={() => dispatch({ type: "expired" })} />}
      </div>
      {phase.name === "countdown" ? <div className={styles.question}><CountdownDots count={phase.count} /></div>
        : <p className={styles.question} aria-live="polite" style={{ "--chars": Math.max(5, text.length) } as CSSProperties}>{text}</p>}
      <input
        ref={inputRef} className={styles.answer} type="text" inputMode="decimal" enterKeyHint="next" autoComplete="off"
        autoCorrect="off" spellCheck={false} aria-label={QUICK_MATH.play.answer} value={typed}
        onChange={event => { if (playing) setTyped(cleanTyping(event.target.value)); }}
      />
      <div className={styles.actions}>
        <button type="button" className={styles.secondary} aria-disabled={!playing} onPointerDown={keepFocus} onMouseDown={keepFocus}
          onClick={() => { if (playing) move({ type: "skip" }); }}>{QUICK_MATH.play.skip}</button>
        <button type="submit" className={styles.primary} aria-disabled={!playing} onPointerDown={keepFocus} onMouseDown={keepFocus}>{QUICK_MATH.play.next}</button>
      </div>
    </form>
  );
}
