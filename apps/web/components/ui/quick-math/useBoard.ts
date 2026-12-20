import { useCallback, useEffect, useRef, useState } from "react";
import { fetchBoard, runBoardAction, WrongKeyError, type ActionReply, type BoardAction } from "@/lib/quickmath/api";
import { formatClock, keyFromHash, type BoardData } from "@/lib/quickmath/board";
import { readAdminKey, saveAdminKey } from "@/lib/quickmath/storage";

const POLL_MS = 2000;
interface View { key: string | null; ready: boolean; wrongKey: boolean; board: BoardData | null; updated: string; stale: boolean }

/** Holds the host key and keeps the board fresh while the tab is visible. */
export function useBoard() {
  const [view, setView] = useState<View>({ key: null, ready: false, wrongKey: false, board: null, updated: "", stale: false });
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const refresh = useRef<() => void>(() => {});

  const applyKey = useCallback((key: string | null, wrongKey = false) => {
    saveAdminKey(key);
    setView({ key, ready: true, wrongKey, board: null, updated: "", stale: false });
  }, []);

  useEffect(() => {
    const read = () => {
      const fromHash = keyFromHash(window.location.hash);
      // Take the key out of the address bar: this window is projected.
      if (fromHash) window.history.replaceState(window.history.state, "", window.location.pathname);
      applyKey(fromHash ?? readAdminKey());
    };
    const timer = setTimeout(read, 0);
    const onHash = () => { if (keyFromHash(window.location.hash)) read(); };
    window.addEventListener("hashchange", onHash);
    return () => { clearTimeout(timer); window.removeEventListener("hashchange", onHash); };
  }, [applyKey]);

  const { key } = view;
  useEffect(() => {
    if (!key) return;
    let stopped = false;
    let running = false;
    let again = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const poll = async () => {
      if (stopped || document.hidden) return;
      // Never overlap: a refresh asked for mid-request runs straight after it.
      if (running) { again = true; return; }
      clearTimeout(timer);
      running = true;
      again = false;
      try {
        const board = await fetchBoard(key);
        if (!stopped) setView(old => ({ ...old, board, updated: formatClock(new Date()), stale: false }));
      } catch (error) {
        if (!stopped && error instanceof WrongKeyError) { applyKey(null, true); return; }
        if (!stopped) setView(old => ({ ...old, stale: true }));
      } finally { running = false; }
      if (!stopped) timer = setTimeout(poll, again ? 0 : POLL_MS);
    };
    refresh.current = () => void poll();
    const onVisible = () => { if (!document.hidden) void poll(); };
    document.addEventListener("visibilitychange", onVisible);
    void poll();
    return () => { stopped = true; clearTimeout(timer); document.removeEventListener("visibilitychange", onVisible); };
  }, [key, applyKey]);

  /** Resolves to the server's answer, or null when the request itself failed. */
  const act = useCallback(async (action: BoardAction, extra?: Record<string, unknown>): Promise<ActionReply | null> => {
    if (!key) return null;
    setBusy(true);
    setFailed(false);
    try { return await runBoardAction(key, action, extra); }
    catch (error) { if (error instanceof WrongKeyError) applyKey(null, true); else setFailed(true); return null; }
    finally { setBusy(false); refresh.current(); }
  }, [key, applyKey]);

  return { view, applyKey, act, busy, failed };
}
