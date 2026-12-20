import { QUICK_MATH_BOARD as COPY } from "@/content/quickMath";
import styles from "./Board.module.css";

interface Props { lead?: string }

export function JoinAddress({ lead = COPY.join.lead }: Props) {
  return (
    <div className={styles.join}>
      <p>{lead}</p>
      <p className={styles.address}>{COPY.join.host}<wbr /><span>{COPY.join.path}</span></p>
    </div>
  );
}
