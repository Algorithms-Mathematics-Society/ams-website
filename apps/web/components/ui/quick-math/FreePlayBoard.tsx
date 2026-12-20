import type { ReactNode } from "react";
import type { BoardAction } from "@/lib/quickmath/api";
import { everyoneElse, statusLine, topRows, type BoardData } from "@/lib/quickmath/board";
import { QUICK_MATH_BOARD as COPY } from "@/content/quickMath";
import { BoardControls } from "./BoardControls";
import { JoinAddress } from "./JoinAddress";
import { Leaderboard } from "./Leaderboard";
import styles from "./Board.module.css";

interface Props { paused: boolean; board: BoardData; busy: boolean; failed: boolean; onAction: (action: BoardAction) => void; common: ReactNode; updated: ReactNode }

export function FreePlayBoard({ paused, board, busy, failed, onAction, common, updated }: Props) {
  const rows = topRows(board);
  const others = everyoneElse(board);
  return (
    <>
      <p className={styles.status} data-open={board.open || undefined} role="status">{statusLine(board)}</p>
      <BoardControls open={board.open} hasRound={Boolean(board.roundId)} busy={busy || paused} failed={failed} paused={paused} onAction={onAction} common={common} />
      <div className={styles.main} data-layout={rows.length === 0 ? "empty" : board.open ? "split" : "full"}>
        {rows.length > 0 ? <Leaderboard rows={rows} total={board.total} /> : (
          <div className={styles.empty}>
            {board.open ? <><JoinAddress /><p className={styles.first}>{COPY.empty.open}</p></>
              : board.counts.playing > 0 ? <p className={styles.emptyTitle}>{COPY.empty.closed}</p>
              : <><p className={styles.emptyTitle}>{COPY.empty.waiting.title}</p><p className={styles.first}>{COPY.empty.waiting.body}</p></>}
          </div>
        )}
        {rows.length > 0 && board.open && <JoinAddress />}
      </div>
      <div className={styles.foot}>
        <p>{rows.length > 0 && others}</p>
        {updated}
      </div>
    </>
  );
}
