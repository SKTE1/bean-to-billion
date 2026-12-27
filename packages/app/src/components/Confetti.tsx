import { useMemo, type CSSProperties } from "react";

const COLORS = ["#e2674c", "#f0b24d", "#3f8f86", "#5b86b8", "#e88aa0", "#fffaf0"];
/** Paper that falls down when there is something to celebrate; `wait` and `over` in seconds. */
export function Confetti({ count, wait = 0, over = 0.9 }: { count: number; wait?: number; over?: number }) {
  const bits = useMemo(() => Array.from({ length: count }, (_, i) => ({ left: `${(i * 61.8) % 100}%`, background: COLORS[i % COLORS.length], borderRadius: i % 4 ? 2 : 9, animationDelay: `${wait + ((i * 37) % Math.max(1, Math.round(over * 100))) / 100}s`, "--x": `${((i * 53) % 90) - 45}px`, "--r": `${(i * 97) % 720}deg` }) as CSSProperties), [count, wait, over]);
  return <div className="cafe-confetti" aria-hidden>{bits.map((s, i) => <i key={i} style={s} />)}</div>;
}
