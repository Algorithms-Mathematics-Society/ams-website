import { seatRows } from "@/lib/quickmath/tournament";
import styles from "./Visuals.module.css";

interface Props { count: number; gold?: number | null; muted?: number; newest?: string; label: string }

/** The hall: one dot per person in curved rows. `muted` dots (from the front) are the crowd. */
export function SeatDots({ count, gold = null, muted = 0, newest, label }: Props) {
  const seats = seatRows(count);
  const width = Math.max(...seats.map(seat => Math.abs(seat.x)), 1) * 2 + 2;
  const height = Math.max(...seats.map(seat => seat.y), 0) + 2;
  return (
    <svg className={styles.seats} viewBox={`${-width / 2} -1 ${width} ${height}`} role="img" aria-label={label}>
      {seats.map((seat, index) => (
        <circle key={index === count - 1 && newest ? newest : index} cx={seat.x} cy={seat.y} r={.32}
          data-state={index === gold ? "gold" : index >= count - muted ? "muted" : "in"}
          data-newest={index === count - 1 && newest ? true : undefined} />
      ))}
    </svg>
  );
}
