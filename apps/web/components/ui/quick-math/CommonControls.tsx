import { useSyncExternalStore } from "react";
import { QUICK_MATH_BOARD } from "@/content/quickMath";

export type BoardMode = "free" | "tournament";
interface Props { mode: BoardMode; onMode: (mode: BoardMode) => void }

const COPY = QUICK_MATH_BOARD;
const subscribe = (onChange: () => void) => {
  document.addEventListener("fullscreenchange", onChange);
  return () => document.removeEventListener("fullscreenchange", onChange);
};

function toggleFullscreen() {
  const change = document.fullscreenElement ? document.exitFullscreen?.() : document.documentElement.requestFullscreen?.();
  change?.catch(() => { /* The browser said no: the board still works. */ });
}

/** The mode switch and full screen button, shown in both modes. */
export function CommonControls({ mode, onMode }: Props) {
  const fullscreen = useSyncExternalStore(subscribe, () => Boolean(document.fullscreenElement), () => false);
  return (
    <>
      <span role="group" aria-label="Mode" data-switch>
        {(["free", "tournament"] as const).map(value => (
          <button key={value} type="button" aria-pressed={mode === value} onClick={() => onMode(value)}>
            {value === "free" ? COPY.tournament.modeFree : COPY.tournament.modeTournament}
          </button>
        ))}
      </span>
      <button type="button" onClick={toggleFullscreen}>{fullscreen ? COPY.controls.exitFullscreen : COPY.controls.fullscreen}</button>
    </>
  );
}
