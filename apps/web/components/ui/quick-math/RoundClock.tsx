import { useEffect, useEffectEvent, useState } from "react";
import { remainingMs } from "@/lib/quickmath/game";
import { QUICK_MATH } from "@/content/quickMath";
import { TickBar } from "./visuals/TickBar";
import styles from "./Player.module.css";

interface Props { endsAt: number; durationMs: number; onExpire: () => void }

/** Reads the real clock on every tick, so a slow or hidden tab never gains time. */
export function RoundClock({ endsAt, durationMs, onExpire }: Props) {
  const [left, setLeft] = useState(durationMs);
  const expire = useEffectEvent(onExpire);
  useEffect(() => {
    const timer = setInterval(() => {
      const next = remainingMs(endsAt, Date.now());
      setLeft(next);
      if (next === 0) { clearInterval(timer); expire(); }
    }, 100);
    return () => clearInterval(timer);
  }, [endsAt]);
  const seconds = Math.ceil(left / 1000);
  const total = Math.round(durationMs / 1000);
  return (
    <>
      <p className={styles.clock} role="timer" data-low={seconds <= 10 || undefined}>
        {seconds}<span className={styles.hidden}> {QUICK_MATH.play.seconds}</span>
      </p>
      <div className={styles.clockTicks}><TickBar total={total} filled={seconds} gold={seconds <= 10} /></div>
    </>
  );
}
