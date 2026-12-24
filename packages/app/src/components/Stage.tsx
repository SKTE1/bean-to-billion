import { useEffect, useRef, useState } from "react";
import type { Diorama, DioramaScene } from "@b2b/city";
import { useTheme } from "../lib/settings";
import { artUrl } from "../ui/Art";

export const calm = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * A little 3D stage: a café from outside or inside. Turn it with a finger. The 3D part loads when it is needed, draws only
 * while it is on screen, and gives its memory back when it goes. Use one at a time. Until it runs, `still` (a picture) shows.
 */
export function Stage({ scene, still, build = 0, onBuilt, theme, className = "" }: {
  scene: DioramaScene; still?: string; /** Put the first scene together piece by piece, in this many ms. */ build?: number; onBuilt?: () => void; theme?: "light" | "dark"; className?: string;
}) {
  const app = useTheme(), mode = theme ?? app, host = useRef<HTMLDivElement>(null), stage = useRef<Diorama | null>(null), [ready, setReady] = useState(false);
  const key = JSON.stringify(scene), latest = useRef({ scene, mode, build, onBuilt }); latest.current = { scene, mode, build, onBuilt };
  useEffect(() => {
    const box = host.current!, canvas = document.createElement("canvas"); let gone = false, stop = () => {};
    void import("@b2b/city").then(({ Diorama }) => {
      if (gone) return;
      box.append(canvas);
      const d = (stage.current = new Diorama(canvas, { theme: latest.current.mode, motion: !calm() }));
      const size = () => { if (box.clientWidth && box.clientHeight) d.resize(box.clientWidth, box.clientHeight); }; size();
      const ro = new ResizeObserver(size); ro.observe(box);
      let seen = true; const look = () => d.setSeen(seen && !document.hidden);
      const io = new IntersectionObserver(([e]) => { seen = e!.isIntersecting; look(); }); io.observe(box); document.addEventListener("visibilitychange", look);
      stop = () => { ro.disconnect(); io.disconnect(); document.removeEventListener("visibilitychange", look); d.dispose(); };
      const l = latest.current; void d.show(l.scene, calm() ? 0 : l.build).then(() => { if (!gone) latest.current.onBuilt?.(); }); setReady(true);
    }).catch(() => { if (!gone) { stop(); latest.current.onBuilt?.(); } });
    return () => { gone = true; stop(); stage.current = null; canvas.remove(); };
  }, []);
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } void stage.current?.show(latest.current.scene); }, [key]);
  useEffect(() => { stage.current?.setTheme(mode); }, [mode]);
  const drag = useRef<number | null>(null);
  return (
    <div ref={host} className={`stage ${mode === "dark" ? "evening" : ""} ${ready ? "ready" : ""} ${className}`}
      onPointerDown={(e) => { drag.current = e.clientX; }}
      onPointerMove={(e) => { if (drag.current === null || !e.buttons) return; stage.current?.turnBy(-(e.clientX - drag.current) / 160); drag.current = e.clientX; }}
      onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
      {still && !ready && <img src={artUrl(still, mode)} alt="" draggable={false} />}
    </div>
  );
}
