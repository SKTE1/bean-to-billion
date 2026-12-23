import { useEffect, useMemo, useRef } from "react";
import { CityRenderer, mapGestures } from "@b2b/city";
import type { CityId, GameState } from "@b2b/engine";
import { lotById, planFor } from "@b2b/plan";
import type { Place } from "../store";
import { useTheme } from "../lib/settings";
import { Icon } from "../ui/Icon";
import { mapScene, spotOf, type At } from "./scene";

/** Height of the strip of map that stays visible above a page. */
export const bandHeight = (screen: number) => Math.round(Math.min(250, Math.max(170, screen * 0.29)));

/** The living map of one city: 3D town underneath, tappable markers on top. An open page shows its own spot in the strip above it. */
export function CityMap({ game, city, place, covered, onOpen }: { game: GameState; city: CityId; place: Place | null; /** Something hides the map: stop drawing. */ covered: boolean; onOpen: (p: Place) => void }) {
  const host = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), layer = useRef<HTMLDivElement>(null);
  const map = useRef<CityRenderer | null>(null);
  const spot = useMemo(() => spotOf(game, place, city), [game, place, city]);
  // A page about somewhere else takes the map there for as long as it is open.
  const shown = spot?.city ?? city;
  const scene = useMemo(() => mapScene(game, shown), [game, shown]);
  const latest = useRef({ scene, onOpen, shown }); latest.current = { scene, onOpen, shown };
  const now = useRef<CityId | null>(null), home = useRef<{ city: CityId; u: number; v: number; zoom: number } | null>(null);
  const theme = useTheme();

  const spotAt = (at: At, key: string, c: CityId) => {
    const plan = planFor(c), r = map.current;
    if ("landmark" in at) { const id = at.landmark, l = plan.landmarks.find((x) => x.id === id); return l ? { x: l.x, z: l.z, size: Math.max(l.w, l.d), top: r?.topOf(id) ?? 3 } : null; }
    const l = "site" in at ? plan.sites[at.site] : lotById(c, at.lot);
    return l ? { x: l.x, z: l.z, size: Math.max(l.w, l.d), top: r?.topOf("site" in at ? at.site : key) ?? 1.4 } : null;
  };
  const pins = () => {
    const r = map.current, el = layer.current;
    if (!r || !el) return;
    const { scene: sc, shown: c } = latest.current, by = new Map(sc.pins.map((p) => [p.key, p]));
    for (const n of el.children as unknown as Iterable<HTMLElement>) {
      const p = by.get(n.dataset.key!), s = p && spotAt(p.at, p.key, c);
      if (!s) { n.style.display = "none"; continue; }
      const [x, y] = r.view.toScreen(s.x, s.top + 0.1, s.z), off = x < -60 || y < -60 || x > r.view.width + 60 || y > r.view.height + 60;
      n.style.display = off ? "none" : "";
      if (!off) { n.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; n.style.zIndex = String(Math.round(y)); }
    }
  };

  useEffect(() => {
    const el = host.current!, r = (map.current = new CityRenderer(canvas.current!, { theme, motion: !matchMedia("(prefers-reduced-motion: reduce)").matches }));
    r.onView = r.onBuilt = pins;
    const fit = () => { r.resize(el.clientWidth, el.clientHeight); document.documentElement.style.setProperty("--band", `${bandHeight(el.clientHeight)}px`); };
    const ro = new ResizeObserver(fit); ro.observe(el); fit();
    const off = mapGestures(el, r, (x, y) => {
      const hit = r.pick(x, y), p = hit && latest.current.scene.pins.find((q) => (hit.kind === "landmark" ? q.key === `sight:${hit.id}` : q.key === hit.id));
      if (p) latest.current.onOpen(p.place);
    });
    r.start();
    return () => { ro.disconnect(); off(); r.dispose(); map.current = null; now.current = null; };
  }, []);

  useEffect(() => {
    const r = map.current;
    if (!r) return;
    const moved = now.current !== shown, back = home.current;
    if (spot && !back && now.current) home.current = { city: now.current, u: r.view.u, v: r.view.v, zoom: r.view.zoom };
    r.setBand(spot ? bandHeight(host.current!.clientHeight) : null);
    if (moved) { now.current = shown; void r.setCity(planFor(shown), back && !spot && back.city === shown ? back : undefined); r.setObjects(latest.current.scene.objects); }
    if (spot) {
      const s = spotAt(spot.at, spot.key, shown);
      if (s) void r.focus(s, moved ? 0 : 700);
    } else {
      home.current = null;
      if (back && !moved && back.city === shown) void r.flyBack(back);
    }
    pins();
  }, [shown, spot?.key]);
  useEffect(() => { map.current?.setObjects(scene.objects); pins(); }, [scene]);
  useEffect(() => { map.current?.setTheme(theme); }, [theme]);
  useEffect(() => { if (covered || (place && !spot)) map.current?.pause(); else map.current?.start(); }, [covered, place, spot]);

  return (
    <div className={`citymap ${place ? "peek" : ""}`} ref={host}>
      <canvas ref={canvas} />
      <div className="pins" ref={layer}>
        {scene.pins.map((p) => (
          <button key={p.key} data-key={p.key} className={`pin t-${p.tone}`} style={p.color ? { ["--pin" as string]: p.color } : undefined}
            onPointerDown={(e) => e.stopPropagation()} onClick={() => onOpen(p.place)} aria-label={p.label ?? p.icon}>
            <span className="pin-head">{p.letter ?? <Icon name={p.icon} size={18} />}{p.badge ? <i className="pin-badge">{p.badge}</i> : null}</span>
            {p.label && <span className="pin-label">{p.label}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}
