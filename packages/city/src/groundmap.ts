import { DataTexture, LinearFilter, RGBAFormat, UnsignedByteType, Vector4 } from "three";
import { uv, xz, type CityPlan } from "@b2b/plan";
import { SHORE_RANGE } from "./material";

/** Beyond the map edge the ground map still has data. */
export const MAP_MARGIN = 7;

/** One value per spot on the map: contact shadow, lamp light and distance to the shore. */
export function groundMap(plan: CityPlan, density = 8): { texture: DataTexture; rect: Vector4 } {
  const w = plan.w + 2 * MAP_MARGIN, h = plan.h + 2 * MAP_MARGIN, u0 = -w / 2, v0 = -h / 2;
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
  for (const p of plan.props) if (p.kind === "lamp") {
    const [cu, cv] = uv(p.x, p.z), R = 1.9;
    for (let y = Math.max(0, Math.floor(py(cv - R))); y <= Math.min(H - 1, py(cv + R)); y++) for (let x = Math.max(0, Math.floor(px(cu - R))); x <= Math.min(W - 1, px(cu + R)); x++) {
      const d = Math.hypot(u0 + (x + 0.5) / density - cu, v0 + (y + 0.5) / density - cv) / R;
      if (d < 1) lamp[y * W + x] = Math.min(1, lamp[y * W + x]! + (1 - d) ** 2 * 0.85);
    }
  }
  // Shore distance on a coarse grid, filled in between.
  const step = 5, gw = Math.ceil(W / step) + 2, gh = Math.ceil(H / step) + 2, sd = new Float32Array(gw * gh);
  if (plan.hasWater) for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const [wx, wz] = xz(u0 + (x * step) / density, v0 + (y * step) / density); sd[y * gw + x] = plan.shore(wx, wz); }
  const data = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    data[i * 4] = 255 * (1 - 0.62 * Math.min(1, occ[i]!));
    data[i * 4 + 1] = 255 * lamp[i]!;
    let s = SHORE_RANGE;
    if (plan.hasWater) {
      const fx = (x + 0.5) / step, fy = (y + 0.5) / step, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy, k = iy * gw + ix;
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
