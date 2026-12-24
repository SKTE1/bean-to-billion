import { planFor, uv, type PlanCity } from "@b2b/plan";
import { CityRenderer, type MapObject, type Theme } from "../src";

/** Test page: `render(spec)` draws one picture. Driven by shot.mjs. */
export interface ShotSpec { city: PlanCity; theme?: Theme; u?: number; v?: number; zoom?: number; w?: number; h?: number; dpr?: number; objects?: MapObject[]; at?: string; /** With `at`: look this much higher up. */ up?: number; time?: number }

let r: CityRenderer | null = null, shown: PlanCity | null = null;
async function render(s: ShotSpec): Promise<object> {
  const canvas = document.getElementById("c") as HTMLCanvasElement, w = s.w ?? 390, h = s.h ?? 844;
  canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
  r ??= new CityRenderer(canvas, { motion: false, maxDpr: 4 });
  r.setTheme(s.theme ?? "light"); r.resize(w, h, s.dpr ?? 1);
  const plan = planFor(s.city), t0 = performance.now();
  let u = s.u, v = s.v;
  if (s.at) {
    const l = plan.landmarks.find((x) => x.id === s.at) ?? (plan.sites as Record<string, { x: number; z: number }>)[s.at] ?? plan.lots.find((x) => x.id === s.at);
    const d = (plan.districts as Record<string, readonly [number, number]>)[s.at];
    const p = l ? uv(l.x, l.z) : d ? uv(d[0], d[1]) : [0, 0]; u = p[0]!; v = p[1]! - 1.4 - (s.up ?? 0);
  }
  // The same city again: only move the camera.
  if (shown !== s.city) await r.setCity(plan); shown = s.city;
  if (u === undefined) [u, v] = uv(plan.start[0], plan.start[1]);
  r.view.moveTo(u, v ?? 0, s.zoom ?? 1); r.moved();
  r.setObjects(s.objects ?? []);
  const t1 = performance.now();
  r.render(s.time ?? 12.3);
  return { buildMs: Math.round(t1 - t0), drawMs: Math.round(performance.now() - t1), ...r.stats(), zoom: r.view.zoom, lots: plan.lots.length };
}
(window as unknown as { render: typeof render }).render = render;
document.title = "ready";
