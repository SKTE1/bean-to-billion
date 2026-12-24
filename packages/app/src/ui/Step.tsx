import { useEffect, useRef, type ReactNode } from "react";

/** How long to hold before the button starts to repeat, and the pauses between steps: slow first, then faster. */
const WAIT = 380, PAUSES = [150, 120, 100, 80, 65, 50], FASTEST = 38;

/** A round − or + button. One tap is one step; hold it to keep going, faster and faster. */
export function Step({ onStep, disabled, big, label, children }: { onStep: () => void; disabled?: boolean; big?: boolean; label?: string; children: ReactNode }) {
  const step = useRef(onStep), off = useRef(disabled), timer = useRef(0), held = useRef(false), end = useRef(() => {});
  useEffect(() => { step.current = onStep; off.current = disabled; });
  useEffect(() => () => end.current(), []);

  const start = () => {
    end.current();
    held.current = false;
    let n = 0;
    const stop = () => {
      clearTimeout(timer.current);
      for (const e of ["pointerup", "pointercancel", "blur"]) window.removeEventListener(e, stop);
      end.current = () => {};
    };
    const next = () => {
      if (off.current) return stop();
      held.current = true;
      step.current();
      timer.current = window.setTimeout(next, PAUSES[n++] ?? FASTEST);
    };
    // The finger may be lifted anywhere, also after the button switched itself off at the limit.
    for (const e of ["pointerup", "pointercancel", "blur"]) window.addEventListener(e, stop);
    end.current = stop;
    timer.current = window.setTimeout(next, WAIT);
  };

  return (
    <button className={`step ${big ? "big" : ""}`} aria-label={label} disabled={disabled}
      onPointerDown={(e) => { if (e.button === 0) start(); }} onContextMenu={(e) => e.preventDefault()}
      // The click at the end of a long press is not one more step; a click from the keyboard always counts.
      onClick={(e) => { if (!held.current || e.detail === 0) onStep(); held.current = false; }}>{children}</button>
  );
}
