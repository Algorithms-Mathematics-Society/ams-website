/** Pure formatting for the projected board. */
import type { BoardTournament } from "./tournament";

export interface BoardPlayer { name: string; score: number | null; attempted: number | null; timeMs: number | null; status: "playing" | "done"; late?: boolean }
export interface BoardData {
  open: boolean;
  roundId: string | null;
  total: number;
  durationMs: number;
  counts: { playing: number; done: number };
  players: BoardPlayer[];
  tournament?: BoardTournament | null;
}
export interface BoardRow { rank: number; name: string; score: number; time: string }

export const BOARD_SIZE = 10;

/** 47000 becomes "0:47". Rounds down, so a full minute reads "1:00". */
export function formatTime(ms: number | null | undefined): string {
  if (typeof ms !== "number" || !Number.isFinite(ms) || ms < 0) return "";
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function formatClock(date: Date): string {
  return [date.getHours(), date.getMinutes(), date.getSeconds()].map(part => String(part).padStart(2, "0")).join(":");
}

/** The server already sorts finished players by score, then time. */
export function topRows(board: BoardData): BoardRow[] {
  return board.players.filter(player => player.status === "done").slice(0, BOARD_SIZE)
    .map((player, index) => ({ rank: index + 1, name: player.name, score: player.score ?? 0, time: formatTime(player.timeMs) }));
}

export function statusLine(board: BoardData): string {
  if (board.open) return `Open: ${board.counts.playing} playing, ${board.counts.done} finished`;
  return board.counts.playing + board.counts.done > 0 ? "Closed" : "Waiting to open";
}

/** A quiet line for everyone who is not in the top ten. */
export function everyoneElse(board: BoardData): string {
  const more = Math.max(0, board.counts.done - BOARD_SIZE);
  return [more > 0 ? `${more} more finished` : "", board.counts.playing > 0 ? `${board.counts.playing} still playing` : ""]
    .filter(Boolean).join(" · ");
}

/** Reads the key from "#key=...". The hash never reaches a server. */
export function keyFromHash(hash: string): string | null {
  return new URLSearchParams(hash.replace(/^#/, "")).get("key")?.trim() || null;
}
