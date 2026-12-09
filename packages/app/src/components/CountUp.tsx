import { useEffect, useRef, useState } from "react";

/** Animates a number from 0 (or the previous value) to `value` with an ease-out curve. */
export function CountUp({ value, format, duration = 900, delay = 0 }: { value: number; format: (v: number) => string; duration?: number; delay?: number }) {
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const start = performance.now() + delay;
    const a = from.current;
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / duration));
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(Math.round(a + (value - a) * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
      else from.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration, delay]);
  return <>{format(shown)}</>;
}
