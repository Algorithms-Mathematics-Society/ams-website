import type { FormEvent } from "react";
import { QUICK_MATH_BOARD } from "@/content/quickMath";
import styles from "./Board.module.css";

interface Props { wrong: boolean; onKey: (key: string) => void }

export function BoardKeyForm({ wrong, onKey }: Props) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const key = String(new FormData(event.currentTarget).get("key") || "").trim();
    if (key) onKey(key);
  }
  return (
    <form className={styles.keyForm} onSubmit={submit}>
      <label htmlFor="quick-math-key">{QUICK_MATH_BOARD.key.label}</label>
      <input id="quick-math-key" name="key" type="password" autoComplete="off" autoFocus required />
      <button type="submit">{QUICK_MATH_BOARD.key.submit}</button>
      {wrong && <p role="alert">{QUICK_MATH_BOARD.key.wrong}</p>}
    </form>
  );
}
