import { readFileSync } from "node:fs";
import { it } from "vitest";
import { migrateState, resolveWeek, newTeam, type GameState } from "../src";
it("pays", () => {
  const load = () => { let g = JSON.parse(readFileSync("/tmp/claude-0/s/952572166556/scratchpad/y7.json", "utf8")); g = g.game ?? g.state ?? g; return migrateState(g) as GameState; };
  const run = (label: string, set: (s: GameState) => void) => {
    const out: number[] = [];
    for (const seed of [0, 1, 2, 3, 4, 5]) {
      let s = load(); set(s);
      for (const k of Object.keys(s.rng)) { const r = (s.rng as any)[k]; if (typeof r === "number") (s.rng as any)[k] = (r + seed * 7919) >>> 0; }
      let p = 0;
      for (let i = 0; i < 40; i++) { const r = resolveWeek(s, []); s = r.state; for (const l of (r.report as any).shops ?? []) if (s.shops[l.shopId]?.city === "lisbon") p += l.kpis?.profit ?? 0; }
      const o = s.offices.lisbon; let c = 0; for (const f of o?.floors ?? []) if (f.dept !== "finance") c += (o!.rentPerFloorWeek) ;
      out.push(p / 40 / 100);
    }
    console.log(label, Math.round(out.reduce((a, b) => a + b, 0) / out.length), out.map(Math.round).join(" "));
  };
  const keep = (d: string, n: number | null) => (s: GameState) => { const o = s.offices.lisbon!; if (n === null) o.floors = o.floors.filter((f) => f.dept !== d); else o.floors.find((f) => f.dept === d)!.team = newTeam(s, d as never, "lisbon", n); };
  const s0 = load(); console.log(Object.keys((resolveWeek(s0, []).report as any)).join(), JSON.stringify((resolveWeek(s0, []).report as any).shops?.[0] ?? {}).slice(0, 500), Object.values(s0.shops).filter((x) => x.city === "lisbon").map((x) => [x.marketingPerWeek / 100, x.awareness.toFixed(2)]).join(" "));
  for (const d of ["marketing", "hr"]) for (const n of [null, 1, 2, 4]) run(`${d} ${n}`, keep(d, n));
}, 600000);
