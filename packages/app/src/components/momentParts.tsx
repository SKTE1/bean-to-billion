import { useEffect, useState, type ReactNode } from "react";
import type { Show } from "@b2b/engine";
import { usdShort } from "../places/parts";
import { Icon } from "../ui/Icon";
import { Confetti } from "./Confetti";

/** What all big moments share: a number that runs up, and the page with what came of it. */
export type Of<K extends Show["kind"]> = Extract<Show, { kind: K }>;
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A number that runs up to where it ends. */
export function useCount(to: number, ms = 1500, go = true): number {
  const [v, set] = useState(() => (calm() ? to : 0));
  useEffect(() => {
    if (!go || calm()) { if (go) set(to); return; }
    let raf = 0; const from = performance.now();
    const step = (t: number) => { const k = Math.min(1, (t - from) / ms); set(to * (1 - Math.pow(1 - k, 3))); if (k < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to, ms, go]);
  return v;
}
export const Money = ({ to, ms, sign }: { to: number; ms?: number; sign?: boolean }) => { const v = useCount(Math.abs(to), ms); return <>{sign ? (to < 0 ? "−" : "+") : ""}{usdShort(Math.round(v))}</>; };

/** What came of it. */
export function End({ done, close, children, after = 0, hush, icon, button = "Back to work", quiet }: { /** There is more to see: the way out is no longer the big button. */ quiet?: boolean; done: NonNullable<Show["done"]>; close: () => void; children?: ReactNode; /** First it is quiet for a moment, with these words. */ after?: number; hush?: [icon: string, text: string]; icon?: string; button?: string }) {
  const [show, set] = useState(after === 0 || calm());
  useEffect(() => { if (show) return; const t = setTimeout(() => set(true), after); return () => clearTimeout(t); }, [show, after]);
  if (!show) return <div className={`mom-hush ${hush ? "h-other" : ""}`}><Icon name={hush?.[0] ?? "gavel"} size={96} /><p>{hush?.[1] ?? "The judge comes back…"}</p></div>;
  return (
    <div className={`mom-end ${done.good === false ? "bad" : done.good ? "good" : ""}`}>
      {done.good && (done.sum ?? 1) >= 0 && <Confetti count={34} over={1.1} />}
      <i><Icon name={icon ?? (done.good === false ? "thumb_down" : done.good ? "check" : "handshake")} size={40} /></i>
      <h2>{done.head}</h2>
      {!!done.sum && <strong className={done.sum > 0 ? "pos" : "neg"}><Money to={done.sum} sign /></strong>}
      <p>{done.text}</p>{children}
      <button className={quiet ? "mom-quiet" : "btn primary"} onClick={close}>{button}</button>
    </div>
  );
}
