import { useEffect, useRef } from "react";
import { IsoBox, IsoTile, iso, shade } from "@b2b/art";
import type { Shop } from "@b2b/engine";

const W = 6; // room width (tiles, x)
const D = 5; // room depth (tiles, y)
const WALL = 54;

const THEMES = [
  { floor: "#e9e9eb", wall: "#f4f4f5", counter: "#c8c8cc", table: "#bdbdc2" },   // bare
  { floor: "#ead9c2", wall: "#f7efe3", counter: "#b98a5e", table: "#a87b52" },   // cosy
  { floor: "#dcd6cf", wall: "#3a3f43", counter: "#6b4f3a", table: "#5c4433" },   // stylish
  { floor: "#f3f3f3", wall: "#ffffff", counter: "#1c1c1e", table: "#2a2a2d" },   // designer
] as const;

type Agent = { x: number; y: number; tx: number; ty: number; phase: "in" | "queue" | "sit" | "out"; wait: number; seat: number; color: string; el: SVGGElement | null };
const SHIRTS = ["#e5604d", "#4fb395", "#7cc4e8", "#f5c84c", "#8b6fd6", "#3c4a5c", "#d97fa6"];
const DOOR: [number, number] = [W - 0.4, D - 0.6];

export function InteriorView({ shop }: { shop: Shop }) {
  const theme = THEMES[shop.decor];
  const tables = Math.min(8, Math.ceil(shop.seats / 3));
  const tablePos: [number, number][] = [];
  for (let i = 0; i < tables; i++) tablePos.push([1 + (i % 4) * 1.2, 2.3 + Math.floor(i / 4) * 1.3]);
  const last = shop.history.at(-1);
  const perDay = last ? last.visits / 7 : 0;
  const baristas = Math.max(1, Math.min(4, Math.round((shop.staff.reduce((a, b) => a + b.hoursPerWeek, 0) + shop.founderHours) / (shop.hoursPerDay * 7))));
  const layer = useRef<SVGGElement>(null);

  useEffect(() => {
    if (shop.status !== "open") return;
    const g = layer.current;
    if (!g) return;
    const agents: Agent[] = [];
    const occupied = new Set<number>();
    const maxAgents = Math.min(14, 2 + Math.round(perDay / 25));
    const spawnEvery = Math.max(500, 6000 - perDay * 18);
    let lastSpawn = 0, prev = performance.now(), raf = 0;
    const ns = "http://www.w3.org/2000/svg";

    const makeEl = (color: string) => {
      const el = document.createElementNS(ns, "g");
      el.innerHTML = `<ellipse cx="0" cy="0" rx="5" ry="2.5" fill="rgba(0,0,0,.12)"/><rect x="-3.5" y="-14" width="7" height="11" rx="3" fill="${color}"/><circle cx="0" cy="-17" r="3.6" fill="#f1c9a5"/>`;
      g.appendChild(el);
      return el;
    };

    const tick = (now: number) => {
      const dt = Math.min(64, now - prev) / 1000;
      prev = now;
      if (now - lastSpawn > spawnEvery && agents.length < maxAgents) {
        lastSpawn = now;
        const color = SHIRTS[Math.floor(Math.random() * SHIRTS.length)]!;
        agents.push({ x: DOOR[0], y: DOOR[1], tx: 3.2, ty: 1.5, phase: "in", wait: 0, seat: -1, color, el: makeEl(color) });
      }
      const queueing = agents.filter((a) => a.phase === "in" || a.phase === "queue");
      queueing.forEach((a, i) => { a.tx = 3.2 + i * 0.45; a.ty = 1.5 + (i % 2) * 0.15; });
      for (const a of [...agents]) {
        const dx = a.tx - a.x, dy = a.ty - a.y, dist = Math.hypot(dx, dy);
        const speed = 1.6;
        if (dist > 0.03) { a.x += (dx / dist) * Math.min(dist, speed * dt); a.y += (dy / dist) * Math.min(dist, speed * dt); }
        else if (a.phase === "in") { a.phase = "queue"; a.wait = 1.2 + Math.random() * 1.5; }
        else if (a.phase === "queue" && queueing[0] === a) {
          a.wait -= dt;
          if (a.wait <= 0) {
            const free = tablePos.map((_, i) => i).filter((i) => !occupied.has(i));
            if (free.length && Math.random() < 0.55) {
              a.seat = free[Math.floor(Math.random() * free.length)]!;
              occupied.add(a.seat);
              a.phase = "sit"; a.wait = 6 + Math.random() * 8;
              const [tx, ty] = tablePos[a.seat]!;
              a.tx = tx + 0.75; a.ty = ty + 0.2;
            } else { a.phase = "out"; a.tx = DOOR[0]; a.ty = DOOR[1] + 0.6; }
          }
        } else if (a.phase === "sit") {
          a.wait -= dt;
          if (a.wait <= 0) { occupied.delete(a.seat); a.phase = "out"; a.tx = DOOR[0]; a.ty = DOOR[1] + 0.6; }
        } else if (a.phase === "out") {
          a.el?.remove();
          agents.splice(agents.indexOf(a), 1);
          continue;
        }
        const [px, py] = iso(a.x, a.y);
        a.el?.setAttribute("transform", `translate(${px.toFixed(1)},${py.toFixed(1)})`);
      }
      // depth sort
      agents.sort((p, q) => p.x + p.y - (q.x + q.y)).forEach((a) => a.el && g.appendChild(a.el));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); g.replaceChildren(); };
  }, [shop.id, shop.status, perDay, tables, shop.decor]);

  const [x0] = iso(0, D), [x1] = iso(W, 0), [, yTop] = iso(0, 0, WALL), [, yBot] = iso(W, D);
  return (
    <svg viewBox={`${x0 - 8} ${yTop - 22} ${x1 - x0 + 16} ${yBot - yTop + 30}`} width="100%" className="interior" role="img" aria-label="Café interior">
      {/* back walls */}
      <polygon points={[iso(0, 0), iso(0, D), iso(0, D, WALL), iso(0, 0, WALL)].map((p) => p.join(",")).join(" ")} fill={shade(theme.wall, 0.93)} />
      <polygon points={[iso(0, 0), iso(W, 0), iso(W, 0, WALL), iso(0, 0, WALL)].map((p) => p.join(",")).join(" ")} fill={theme.wall} />
      {/* window on right wall */}
      <polygon points={[iso(3.6, 0, 16), iso(5.4, 0, 16), iso(5.4, 0, 40), iso(3.6, 0, 40)].map((p) => p.join(",")).join(" ")} fill="#cfe8f5" stroke="#ffffff" strokeWidth="1.5" />
      <IsoTile x={0} y={0} w={W} d={D} fill={theme.floor} />
      {/* menu board */}
      <polygon points={[iso(0.6, 0, 30), iso(2.6, 0, 30), iso(2.6, 0, 46), iso(0.6, 0, 46)].map((p) => p.join(",")).join(" ")} fill="#1c1c1e" />
      {/* baristas behind the counter */}
      {Array.from({ length: baristas }).map((_, i) => {
        const [px, py] = iso(0.9 + i * 0.8, 0.35);
        return (
          <g key={i} transform={`translate(${px},${py})`}>
            <g className="barista" style={{ animationDelay: `${i * 0.4}s` }}>
              <rect x="-3.5" y="-15" width="7" height="12" rx="3" fill="#111113" />
              <circle cx="0" cy="-18" r="3.6" fill="#e9b893" />
            </g>
          </g>
        );
      })}
      {/* counter + machines */}
      <IsoBox x={0.4} y={0.75} w={3.6} d={0.55} h={13} color={theme.counter} />
      {Array.from({ length: shop.machine }).map((_, i) => (
        <IsoBox key={i} x={0.6 + i * 0.75} y={0.8} w={0.55} d={0.4} h={7} z={13} color="#9ca3af" />
      ))}
      <IsoBox x={3.2} y={0.8} w={0.6} d={0.45} h={4} z={13} color="#f5f0e6" />
      {/* tables */}
      {tablePos.map(([tx, ty], i) => (
        <g key={i}>
          <IsoBox x={tx + 0.05} y={ty + 0.55} w={0.25} d={0.25} h={4} color={shade(theme.table, 0.9)} />
          <IsoBox x={tx} y={ty} w={0.55} d={0.55} h={8} color={theme.table} />
        </g>
      ))}
      {/* plants & lights for nicer interiors */}
      {shop.decor >= 2 && <IsoBox x={0.15} y={D - 0.8} w={0.4} d={0.4} h={6} color="#7c6a58" />}
      {shop.decor >= 2 && <circle cx={iso(0.35, D - 0.6, 14)[0]} cy={iso(0.35, D - 0.6, 14)[1]} r={7} fill="#4fb395" />}
      {shop.decor >= 3 && tablePos.slice(0, 4).map(([tx, ty], i) => {
        const [lx, ly] = iso(tx + 0.27, ty + 0.27, 44);
        return <g key={`l${i}`}><line x1={lx} y1={ly - 20} x2={lx} y2={ly} stroke="#111113" strokeWidth="0.8" /><circle cx={lx} cy={ly + 2} r={3} fill="#f5c84c" /></g>;
      })}
      <g ref={layer} />
      {shop.status !== "open" && (
        <g>
          <rect x={iso(1.5, 2.5)[0] - 52} y={iso(1.5, 2.5)[1] - 12} width="104" height="22" rx="11" fill="#111113" />
          <text x={iso(1.5, 2.5)[0]} y={iso(1.5, 2.5)[1] + 3} fontSize="10" fontWeight="700" textAnchor="middle" fill="#fff">Fitting out…</text>
        </g>
      )}
    </svg>
  );
}
