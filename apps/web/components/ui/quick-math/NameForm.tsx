import { useState, type FormEvent } from "react";
import { isValidName, type NameProblem } from "@/lib/quickmath/game";
import { QUICK_MATH } from "@/content/quickMath";
import { OperatorTiles } from "./visuals/OperatorTiles";
import styles from "./Player.module.css";

interface Props {
  name: string; onName: (name: string) => void; problem: NameProblem | "closed" | null; onStart: () => void;
  /** Tournament lobby: the same form joins instead of starting. */
  submitLabel?: string;
}

export function NameForm({ name, onName, problem, onStart, submitLabel = QUICK_MATH.name.submit }: Props) {
  const [invalid, setInvalid] = useState(false);
  const [sent, setSent] = useState(false);
  const shown = invalid ? "invalid" : problem;
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isValidName(name)) { setSent(true); onStart(); }
    else setInvalid(true);
  }
  return (
    <form className={styles.panel} onSubmit={submit} noValidate>
      <OperatorTiles />
      <p className={styles.title}>{QUICK_MATH.intro}</p>
      <label className={styles.label} htmlFor="quick-math-name">{QUICK_MATH.name.label}</label>
      <input
        id="quick-math-name" className={styles.nameInput} value={name} maxLength={40} autoComplete="off"
        autoCapitalize="words" spellCheck={false} enterKeyHint="go" aria-invalid={Boolean(shown)} aria-describedby="quick-math-problem"
        onChange={event => { onName(event.target.value); setInvalid(false); setSent(false); }}
      />
      <p id="quick-math-problem" role="alert" className={styles.problem}>{shown && QUICK_MATH.name.problems[shown]}</p>
      <button type="submit" className={styles.primary} disabled={sent && !problem}>{submitLabel}</button>
      <p className={styles.note}>{QUICK_MATH.name.note}</p>
      {submitLabel === QUICK_MATH.name.submit && <p className={styles.note}>{QUICK_MATH.name.stay}</p>}
    </form>
  );
}
