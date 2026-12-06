import { CONSTELLATIONS } from "@/content/ascentResults";

interface Props {
  team: string;
  className?: string;
}

/** The team's constellation, drawn from coordinates rather than fetched. */
export function Constellation({ team, className }: Props) {
  const figure = CONSTELLATIONS[team];
  if (!figure) return null;

  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true" focusable="false">
      {figure.lines.map(([from, to]) => {
        const a = figure.stars[from];
        const b = figure.stars[to];
        return (
          <line
            key={`${from}-${to}`}
            x1={a[0]}
            y1={a[1]}
            x2={b[0]}
            y2={b[1]}
            stroke="currentColor"
            strokeWidth="0.6"
            opacity="0.38"
          />
        );
      })}
      {figure.stars.map(([x, y, r]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill="currentColor" />
      ))}
    </svg>
  );
}
