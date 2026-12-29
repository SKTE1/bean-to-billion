import { DataTexture, LinearFilter, RGBAFormat, UnsignedByteType, Vector4 } from "three";
import { uv, xz, type CityPlan } from "@b2b/plan";
import { SHORE_RANGE } from "./material";
import { deckOf } from "./bridges";
import { MAP_MARGIN, shoreGrid } from "./shore";

export { MAP_MARGIN } from "./shore";

/** One value per spot on the map: contact shadow, lamp light and distance to the shore. */
export function groundMap(plan: CityPlan, density = 8): { texture: DataTexture; rect: Vector4 } {
  const m = plan.bounds, w = m.w + 2 * MAP_MARGIN, h = m.h + 2 * MAP_MARGIN, u0 = m.u - w / 2, v0 = m.v - h / 2;
  const W = Math.round(w * density), H = Math.round(h * density);
  const occ = new Float32Array(W * H), lamp = new Float32Array(W * H);
  const px = (u: number) => (u - u0) * density, py = (v: number) => (v - v0) * density;
  const fill = (cx: number, cz: number, hw: number, hd: number, value: number, round = false) => {
    const [cu, cv] = uv(cx, cz), r = Math.hypot(hw, hd);
    for (let y = Math.max(0, Math.floor(py(cv - r))); y <= Math.min(H - 1, Math.ceil(py(cv + r))); y++) for (let x = Math.max(0, Math.floor(px(cu - r))); x <= Math.min(W - 1, Math.ceil(px(cu + r))); x++) {
      const [wx, wz] = xz(u0 + (x + 0.5) / density, v0 + (y + 0.5) / density), dx = Math.abs(wx - cx), dz = Math.abs(wz - cz);
      if (round ? Math.hypot(dx, dz) < hw : dx < hw && dz < hd) occ[y * W + x] = Math.max(occ[y * W + x]!, value);
    }
  };
  for (const l of plan.lots) if (l.form !== "empty") fill(l.x, l.z, l.w / 2, l.d / 2, Math.min(1, 0.62 + l.floors * 0.05));
  for (const l of plan.landmarks) fill(l.x, l.z, l.w * 0.42, l.d * 0.42, 0.7);
  for (const p of plan.props) if (p.kind === "tree" || p.kind === "tree2" || p.kind === "pine" || p.kind === "palm") fill(p.x, p.z, 0.34 * p.s, 0.34 * p.s, 0.6, true);
  // Three box blurs come close to a soft Gaussian.
  const tmp = new Float32Array(W * H);
  const blur = (a: Float32Array, r: number) => {
    const n = 2 * r + 1;
    for (let k = 0; k < 2; k++) {
      for (let y = 0; y < H; y++) { let s = 0; const o = y * W; for (let x = -r; x <= r; x++) s += a[o + Math.max(0, Math.min(W - 1, x))]!; for (let x = 0; x < W; x++) { tmp[o + x] = s / n; s += a[o + Math.min(W - 1, x + r + 1)]! - a[o + Math.max(0, x - r)]!; } }
      for (let x = 0; x < W; x++) { let s = 0; for (let y = -r; y <= r; y++) s += tmp[Math.max(0, Math.min(H - 1, y)) * W + x]!; for (let y = 0; y < H; y++) { a[y * W + x] = s / n; s += tmp[Math.min(H - 1, y + r + 1) * W + x]! - tmp[Math.max(0, y - r) * W + x]!; } }
    }
  };
  blur(occ, Math.round(density * 0.34));
  const shine = (x0: number, z0: number, R: number, power: number) => {
    const [cu, cv] = uv(x0, z0);
    for (let y = Math.max(0, Math.floor(py(cv - R))); y <= Math.min(H - 1, py(cv + R)); y++) for (let x = Math.max(0, Math.floor(px(cu - R))); x <= Math.min(W - 1, px(cu + R)); x++) {
      const d = Math.hypot(u0 + (x + 0.5) / density - cu, v0 + (y + 0.5) / density - cv) / R;
      if (d < 1) lamp[y * W + x] = Math.min(1, lamp[y * W + x]! + (1 - d) ** 2 * power);
    }
  };
  for (const p of plan.props) if (p.kind === "lamp") shine(p.x, p.z, 2.1, 0.8); else if (p.kind === "fountain" || p.kind === "kiosk") shine(p.x, p.z, 1.6, 0.6);
  // Shop windows and front doors light the pavement.
  for (const l of plan.lots) if (l.form !== "empty" && l.form !== "villa") {
    const f = l.face, r = (f % 2 ? l.w : l.d) / 2 + 0.15, busy = l.district === "shopping" || l.district === "old_town";
    shine(l.x + (f === 1 ? r : f === 3 ? -r : 0), l.z + (f === 0 ? r : f === 2 ? -r : 0), busy ? 1.25 : 1, busy ? 0.42 : 0.24);
  }
  for (const l of plan.landmarks) shine(l.x, l.z, Math.min(5, Math.max(l.w, l.d) * 0.95), l.w * l.d > 90 || plan.shore(l.x, l.z) < 0 ? 0.15 : 0.5);
  for (const g of plan.bridges) { const d = deckOf(plan, g); for (const t of d.lamps) shine(g.a[0] + ((g.b[0] - g.a[0]) * t) / d.len, g.a[1] + ((g.b[1] - g.a[1]) * t) / d.len, 2, 0.6); }
  const sg = shoreGrid(plan), sd = sg.d, gw = sg.nu, step = sg.step * density;
  const data = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    data[i * 4] = 255 * (1 - 0.62 * Math.min(1, occ[i]!));
    data[i * 4 + 1] = 255 * lamp[i]!;
    let s = SHORE_RANGE;
    if (plan.hasWater) {
      const fx = (x + 0.5) / step, fy = (y + 0.5) / step, ix = Math.min(gw - 2, Math.floor(fx)), iy = Math.min(sg.nv - 2, Math.floor(fy)), tx = fx - ix, ty = fy - iy, k = iy * gw + ix;
      s = (sd[k]! * (1 - tx) + sd[k + 1]! * tx) * (1 - ty) + (sd[k + gw]! * (1 - tx) + sd[k + gw + 1]! * tx) * ty;
    }
    data[i * 4 + 2] = 255 * Math.max(0, Math.min(1, s / (2 * SHORE_RANGE) + 0.5));
    data[i * 4 + 3] = 255;
  }
  const t = new DataTexture(data, W, H, RGBAFormat, UnsignedByteType);
  t.minFilter = t.magFilter = LinearFilter;
  t.needsUpdate = true;
  return { texture: t, rect: new Vector4(u0, v0, 1 / w, 1 / h) };
}
