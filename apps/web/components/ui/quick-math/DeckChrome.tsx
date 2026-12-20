import Image from "next/image";
import styles from "./Deck.module.css";

// The deck's corner blocks: [column from the right, row, fill].
const BLOCKS: [number, number, string][] = [
  [0, 0, "#DFEBF3"], [0, 1, "#E3EDF5"], [0, 2, "#E6F0F6"], [1, 0, "#E3EDF5"], [1, 1, "#E5EFF5"], [1, 2, "#E8F0F6"],
  [2, 0, "#E6F0F6"], [2, 1, "#E8F0F6"], [2, 2, "#EAF2F7"], [3, 0, "#EAF2F7"], [4, 0, "#ECF3F8"], [5, 0, "#EFF5F9"],
];

/** AMS lockup top left and the pale block texture top right, as on the slides. */
export function DeckChrome() {
  return (
    <>
      <Image className={styles.lockup} src="/quick-math-lockup.svg" alt="AMS" width={171} height={70} unoptimized priority />
      <svg className={styles.texture} viewBox="0 0 326 158" aria-hidden="true">
        {BLOCKS.map(([col, row, fill]) => <rect key={`${col}-${row}`} x={280 - col * 56} y={row * 56 - 8} width="46" height="46" rx="7" fill={fill} />)}
      </svg>
    </>
  );
}
