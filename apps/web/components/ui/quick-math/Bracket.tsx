import type { Match, MatchSide } from "@/lib/quickmath/tournament";
import styles from "./Board.module.css";

interface Props { matches: Match[]; mode: "seed" | "live" | "result" }

const W = 1600, H = 700, LABEL_X = 600, LEAF_X = 630, END_X = 1540;

/** The knockout as a tree, as on the bracket slide. Byes pass straight through. */
export function Bracket({ matches, mode }: Props) {
  const leaves = matches.length * 2;
  const rounds = Math.max(1, Math.log2(leaves));
  const rowH = H / leaves;
  const step = (END_X - LEAF_X) / rounds;
  const font = Math.min(46, rowH * .8);
  const leafY = (index: number) => (index + .5) * rowH;
  const lines: React.ReactNode[] = [];
  // Later rounds: plain joins between the first-round nodes and the final dot.
  let nodes = matches.map((_, index) => (leafY(index * 2) + leafY(index * 2 + 1)) / 2);
  for (let round = 1; round < rounds; round += 1) {
    const x1 = LEAF_X + round * step, x2 = x1 + step, mid = (x1 + x2) / 2;
    const next: number[] = [];
    for (let index = 0; index < nodes.length; index += 2) {
      const y = (nodes[index] + nodes[index + 1]) / 2;
      next.push(y);
      for (const from of [nodes[index], nodes[index + 1]]) lines.push(<path key={`${round}-${from}`} d={`M${x1} ${from} H${mid} V${y} H${x2}`} className={styles.treeLine} />);
    }
    nodes = next;
  }
  const leaf = (side: MatchSide | null, y: number, node: number, won: boolean | null, bye: boolean) => {
    if (!side) return null;
    const mid = (LEAF_X + LEAF_X + step) / 2;
    const state = mode === "live" ? side.status : mode === "result" ? (won ? "win" : bye ? "seed" : "lose") : "seed";
    return (
      <g key={side.name} data-state={state} data-bye={bye || undefined}>
        <path d={`M${LEAF_X} ${y} H${mid} V${node} H${LEAF_X + step}`} className={styles.treeLine} data-gold={mode === "result" && won && !bye ? true : undefined} />
        <circle cx={LEAF_X} cy={y} r={font * .28} className={styles.treeDot} />
        <text x={LABEL_X} y={y} fontSize={font} textAnchor="end" dominantBaseline="central" className={styles.treeText}>
          {side.seed !== null && <tspan className={styles.treeSeed}>{side.seed}  </tspan>}
          {side.name.length > 24 ? `${side.name.slice(0, 23)}…` : side.name}
          {mode === "result" && !bye && <tspan className={styles.treeScore}>  {side.score ?? 0}</tspan>}
        </text>
      </g>
    );
  };
  return (
    <svg className={styles.tree} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Bracket">
      {lines}
      {matches.map((match, index) => {
        const node = nodes.length && rounds === 1 ? nodes[0] : (leafY(index * 2) + leafY(index * 2 + 1)) / 2;
        const bye = !match.b;
        return (
          <g key={index}>
            {leaf(match.a, leafY(index * 2), node, match.winner === "a", bye)}
            {leaf(match.b, leafY(index * 2 + 1), node, match.winner === "b", bye)}
            {!bye && <circle cx={LEAF_X + step} cy={node} r={font * .22} className={styles.treeNode} data-gold={mode === "result" && match.winner ? true : undefined} />}
          </g>
        );
      })}
      <circle cx={END_X} cy={nodes[0] ?? H / 2} r={font * .42} className={styles.treeEnd} />
    </svg>
  );
}
