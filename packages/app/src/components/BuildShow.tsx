import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { DioramaScene } from "@b2b/city";
import { Stage, calm } from "./Stage";

const MS = 4200, STEPS = [[0, "The walls go up"], [0.34, "Windows and doors"], [0.6, "Awning, tables, plants"], [0.84, "One more minute…"]] as const;
const COLORS = ["#e2674c", "#f0b24d", "#3f8f86", "#5b86b8", "#e88aa0", "#fffaf0"];

/** Watch the new café being built. Tap to skip; then it closes by itself. */
export function BuildShow({ scene, name, note, title = "Your new café", button = "Show it on the map", onDone }: { scene: DioramaScene; name: string; note: string; title?: string; button?: string; onDone: () => void }) {
  const [ready, setReady] = useState(false), [text, setText] = useState<string>(STEPS[0][1]), done = useRef(onDone); done.current = onDone;
  const bits = useMemo(() => Array.from({ length: 34 }, (_, i) => ({ left: `${(i * 61.8) % 100}%`, background: COLORS[i % COLORS.length], animationDelay: `${((i * 37) % 60) / 100}s`, "--x": `${((i * 53) % 90) - 45}px`, "--r": `${(i * 97) % 720}deg`, borderRadius: i % 3 ? 2 : 9 }) as CSSProperties), []);
  useEffect(() => { if (ready) return; const t = STEPS.slice(1).map(([at, s]) => setTimeout(() => setText(s), at * MS)); return () => t.forEach(clearTimeout); }, [ready]);
  useEffect(() => { if (!ready || calm()) return; const t = setTimeout(() => done.current(), 3600); return () => clearTimeout(t); }, [ready]);
  const [skip, setSkip] = useState(false);
  return (
    <div className={`build-show ${ready ? "ready" : ""}`} role="dialog" aria-label={title} onClick={() => (ready ? onDone() : setSkip(true))}>
      <div className="build-top"><small>{ready ? "Lights on!" : title}</small><h2>{ready ? name : text}</h2></div>
      <Stage key={skip ? "now" : "slow"} scene={scene} build={skip ? 0 : MS} theme={ready ? "dark" : "light"} onBuilt={() => setReady(true)} />
      {ready && !calm() && <div className="cafe-confetti" aria-hidden>{bits.map((s, i) => <i key={i} style={s} />)}</div>}
      <div className="build-foot">{ready ? <><p>{note}</p><button className="btn primary" onClick={onDone}>{button}</button></> : <p className="small">Tap to skip</p>}</div>
    </div>
  );
}
