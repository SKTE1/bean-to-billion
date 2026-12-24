/**
 * Numbers of a city plan: npx tsx packages/plan/tools/stats.ts [city …]
 * Playable = the game can put a café there; big = room for land, hotels and own buildings.
 */
import { SPECS, generate, uv, xz, type PlanCity } from "../src";

const DS = ["old_town", "business", "university", "residential", "shopping"] as const;
for (const c of (process.argv.length > 2 ? process.argv.slice(2) : Object.keys(SPECS)) as PlanCity[]) {
  const t0 = performance.now(), p = generate(SPECS[c]), ms = Math.round(performance.now() - t0);
  let water = 0, green = 0, open = 0, n = 0;
  for (let u = -p.w / 2; u < p.w / 2; u += 1.5) for (let v = -p.h / 2; v < p.h / 2; v += 1.5) {
    const g = p.groundAt(...xz(u, v)); n++;
    if (g === "water") water++; else if (g === "grass" || g === "forest" || g === "lawn") green++; else if (g === "plaza" || g === "sand" || g === "dock") open++;
  }
  const at = (q: { x: number; z: number }) => uv(q.x, q.z).map((k) => k.toFixed(0)).join(",");
  console.log(`${c}: ${p.w} × ${p.h} units, ${ms} ms, ${p.blocks.length} blocks, ${p.lots.length} lots, ${p.props.length} props · water ${((water / n) * 100).toFixed(0)}% green ${((green / n) * 100).toFixed(0)}% squares/sand ${((open / n) * 100).toFixed(0)}%`);
  console.log("  " + DS.map((d) => { const l = p.lots.filter((q) => q.district === d && q.play); return `${d}: ${l.length} playable, ${l.filter((q) => q.size === "l").length} big`; }).join(" · "));
  console.log("  monuments [u,v]: " + p.landmarks.map((l) => `${l.id} ${at(l)}`).join(" · "));
  console.log("  sites [u,v]: " + Object.entries(p.sites).map(([k, l]) => `${k} ${at(l)}`).join(" · "));
}
