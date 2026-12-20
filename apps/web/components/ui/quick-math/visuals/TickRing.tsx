import type { ReactNode } from "react";
import styles from "./Visuals.module.css";

interface Props { states: ("waiting" | "playing" | "done")[]; children?: ReactNode; label: string }

/** A ring of ticks, one per item, as on the "60 seconds" slide. */
export function TickRing({ states, children, label }: Props) {
  const count = Math.max(states.length, 1);
  return (
    <div className={styles.ring} role="img" aria-label={label}>
      <svg viewBox="-100 -100 200 200" aria-hidden="true">
        {states.map((state, index) => {
          const angle = (index / count) * Math.PI * 2 - Math.PI / 2;
          const [c, s] = [Math.cos(angle), Math.sin(angle)];
          return <line key={index} x1={c * (count < 20 ? 70 : 78)} y1={s * (count < 20 ? 70 : 78)} x2={c * 96} y2={s * 96} data-state={state} strokeWidth={Math.min(12, 300 / count)} strokeLinecap="round" />;
        })}
      </svg>
      <div className={styles.ringCentre}>{children}</div>
    </div>
  );
}
