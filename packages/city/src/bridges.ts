import { uv, type Bridge, type CityPlan } from "@b2b/plan";
import { WATER_Y } from "./shore";
import { darken, lighten, type MeshBuilder, type V3 } from "./mesh";
import type { CityStyle } from "./styles";

/** How a bridge runs, seen from its first end: the road climbs from the bank, crosses and comes down again. */
export interface Deck {
  len: number;
  /** Where the water starts and stops. */
  wet: [number, number];
  /** Where the bridge leaves the map, or its end. */
  seen: number;
  /** Height of the road at a distance from the first end. */
  y(t: number): number;
  lamps: number[];
}

const RISE: Record<Bridge["style"], number> = { stone: 0.3, flat: 0.28, arch: 0.42, suspension: 0.82, tower: 0.5 };
const decks = new WeakMap<Bridge, Deck>();
const smooth = (t: number) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };

export function deckOf(plan: CityPlan, g: Bridge): Deck {
  let d = decks.get(g);
  if (d) return d;
  const dx = g.b[0] - g.a[0], dz = g.b[1] - g.a[1], len = Math.hypot(dx, dz);
  let w0 = len, w1 = 0, seen = 0;
  for (let t = 0; t <= len; t += 0.2) {
    const x = g.a[0] + (dx * t) / len, z = g.a[1] + (dz * t) / len, [u, v] = uv(x, z);
    if (plan.shore(x, z) < 0) { w0 = Math.min(w0, t); w1 = t; }
    if (Math.abs(u - plan.bounds.u) < plan.bounds.w / 2 && Math.abs(v - plan.bounds.v) < plan.bounds.h / 2) seen = t;
  }
  if (w0 > w1) { w0 = len * 0.25; w1 = len * 0.75; }
  const rise = Math.min(RISE[g.style], 0.12 + (w1 - w0) * 0.06), run = Math.max(1.3, rise * 4.6), up = Math.max(0, w0 - run + 0.4), down = Math.min(len, w1 + run - 0.4);
  const hump = g.style === "stone" || g.style === "arch" ? Math.min(0.24, (w1 - w0) * 0.02) : 0, open = w1 > len - 0.5;
  const lamps: number[] = [];
  for (let t = w0 - 0.2; t < Math.min(w1, seen) + 0.4; t += Math.max(2.2, (w1 - w0) / Math.max(1, Math.round((w1 - w0) / 2.8)))) lamps.push(t);
  d = { len, wet: [w0, w1], seen, lamps, y: (t) => 0.115 + rise * Math.min(smooth((t - up) / run), open ? 1 : smooth((down - t) / run)) + hump * Math.sin(Math.PI * Math.max(0, Math.min(1, (t - w0) / (w1 - w0)))) };
  decks.set(g, d);
  return d;
}

export function bridgeMesh(b: MeshBuilder, plan: CityPlan, st: CityStyle, g: Bridge): void {
  const d = deckOf(plan, g), [w0, w1] = d.wet, W = g.width / 2 + 0.06, walk = 0.24, bed = WATER_Y - 0.1;
  const stone = lighten(st.ground.quay, 0.08), steel = g.style === "suspension" ? "#c9583c" : "#dfe6ea", body = g.style === "stone" || g.style === "tower" ? stone : lighten(st.ground.dock, 0.25);
  b.push().move(g.a[0], 0, g.a[1]).turn(Math.atan2(g.b[0] - g.a[0], g.b[1] - g.a[1])); // from here the bridge runs along z
  const n = Math.max(6, Math.ceil(d.len / 0.75)), ts = Array.from({ length: n + 1 }, (_, i) => (i * d.len) / n);
  /** A bar that follows the road, from x0 to x1 and between two heights above it. */
  const bar = (x0: number, x1: number, lo: number, hi: number, from = 0, to = d.len) => {
    for (let i = 0; i < n; i++) {
      const a = Math.max(from, ts[i]!), c = Math.min(to, ts[i + 1]!);
      if (c - a < 0.01) continue;
      const p = d.y(a), q = d.y(c), l = c - a;
      b.quad([x0, p + hi, c === a ? c : a], [x0, q + hi, c], [x1, q + hi, c], [x1, p + hi, a], [a, 0, c, x1 - x0]);
      if (hi - lo > 0.001) { b.quad([x1, q + lo, c], [x1, p + lo, a], [x1, p + hi, a], [x1, q + hi, c], [0, 0, l, hi - lo]); b.quad([x0, p + lo, a], [x0, q + lo, c], [x0, q + hi, c], [x0, p + hi, a], [0, 0, l, hi - lo]); }
    }
  };
  b.paint(st.ground.asphalt, "asphalt"); bar(-W + walk, W - walk, 0, 0);
  b.paint(lighten(st.ground.paving, 0.06), "paving"); bar(-W, -W + walk, 0, 0.032); bar(W - walk, W, 0, 0.032);
  b.paint(body, g.style === "stone" || g.style === "tower" ? "stone" : "plain"); bar(-W - 0.02, -W, -0.13, 0.034); bar(W, W + 0.02, -0.13, 0.034);
  b.paint(st.ground.line, "plain").detail("near");
  for (let t = 0.3; t < d.len - 0.4; t += 0.78) b.quad([-0.022, d.y(t) + 0.006, t], [-0.022, d.y(t + 0.32) + 0.006, t + 0.32], [0.022, d.y(t + 0.32) + 0.006, t + 0.32], [0.022, d.y(t) + 0.006, t]);
  b.detail("auto");
  // The ramps stand on solid ground, with a heavy block where the bank ends.
  b.paint(darken(stone, 0.06), "stone");
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
    const a = ts[i]!, c = ts[i + 1]!;
    if (a >= w0 && c <= w1) continue;
    const x = s * (W + 0.018), p = d.y(a) - 0.12, q = d.y(c) - 0.12;
    if (s > 0) b.quad([x, -0.02, c], [x, -0.02, a], [x, p, a], [x, q, c], [0, 0, c - a, 0.4]); else b.quad([x, -0.02, a], [x, -0.02, c], [x, q, c], [x, p, a], [0, 0, c - a, 0.4]);
  }
  for (const t of [w0 - 0.12, w1 + 0.12]) if (t > 0.1 && t < Math.min(d.len - 0.1, d.seen + 2)) {
    b.paint(darken(stone, 0.04), "stone").box(0, bed, t, 2 * W + 0.3, d.y(t) - bed - 0.02, 0.6, { foot: 0.2 });
    for (const s of [-1, 1]) b.paint(stone, "stone").box(s * (W + 0.05), d.y(t) - 0.02, t, 0.2, 0.26, 0.34).paint(lighten(stone, 0.2), "plain").box(s * (W + 0.05), d.y(t) + 0.24, t, 0.25, 0.04, 0.39, { foot: 0 });
  }
  const span = w1 - w0, inner = Math.max(1, Math.round(span / (g.style === "flat" ? 3.4 : 2.7)));
  if (g.style === "stone" || g.style === "flat") {
    if (g.style === "stone") { b.paint(lighten(stone, 0.12), "plain"); bar(-W - 0.05, -W + 0.02, 0.0, 0.15); bar(W - 0.02, W + 0.05, 0.0, 0.15); } else rail();
    for (let i = 1; i < inner; i++) {
      const t = w0 + (i * span) / inner, h = d.y(t) - 0.12 - bed;
      if (g.style === "stone") b.paint(darken(stone, 0.05), "stone").prism([[-W - 0.02, t - 0.2], [W + 0.02, t - 0.2], [W + 0.26, t], [W + 0.02, t + 0.2], [-W - 0.02, t + 0.2], [-W - 0.26, t]], bed, bed + h * 0.62, { foot: 0.25, top: { color: lighten(stone, 0.1), layer: "plain" } }).box(0, bed, t, 2 * W + 0.04, h, 0.34);
      else b.paint(body, "plain").box(0, d.y(t) - 0.24, t, 2 * W - 0.1, 0.12, 0.26, { foot: 0 }).cyl(-W * 0.5, bed, t, 0.13, h - 0.1, { seg: 9, cap: false }).cyl(W * 0.5, bed, t, 0.13, h - 0.1, { seg: 9, cap: false });
    }
    if (g.style === "stone") for (let i = 0; i < inner; i++) {
      // Between two piers the side wall leaves an arch open.
      const a = w0 + (i * span) / inner, c = w0 + ((i + 1) * span) / inner, m = (a + c) / 2, r = (c - a) / 2 - 0.16, N = 10;
      const P = (k: number) => { const q = Math.PI * (1 - k / N); return [m + Math.cos(q) * r, WATER_Y - 0.04 + Math.sin(q) * (d.y(m) - 0.2 - WATER_Y)] as const; };
      b.paint(stone, "stone");
      for (const s of [-1, 1]) for (let k = 0; k < N; k++) {
        const [z0, y0] = P(k), [z1, y1] = P(k + 1), x = s * (W + 0.012), t0 = d.y(z0) - 0.1, t1 = d.y(z1) - 0.1;
        if (s > 0) b.quad([x, y1, z1], [x, y0, z0], [x, t0, z0], [x, t1, z1], [z1, y1, z0, t0]); else b.quad([x, y0, z0], [x, y1, z1], [x, t1, z1], [x, t0, z0], [z0, y0, z1, t1]);
      }
    }
  } else if (g.style === "arch") {
    rail();
    const top = Math.min(3.4, 0.5 + span * 0.2), N = 16, P = (s: number, k: number): V3 => { const t = w0 - 0.1 + ((span + 0.2) * k) / N; return [s * (W + 0.02), d.y(t) - 0.1 + Math.sin((k / N) * Math.PI) * top, t]; };
    b.paint(steel, "plain").detail("main");
    for (const s of [-1, 1]) for (let k = 0; k < N; k++) { b.beam(P(s, k), P(s, k + 1), 0.13); if (k) b.beam(P(s, k), [s * (W + 0.02), d.y(P(s, k)[2]), P(s, k)[2]], 0.03); }
    for (let k = 5; k <= N - 5; k += 2) b.beam(P(-1, k), P(1, k), 0.07);
    b.detail("auto");
  } else {
    // Towers with cables. Both towers stand where you can see them, also when the bridge runs off the map.
    const end = Math.min(w1, d.seen), gap = end - w0, t0 = w0 + gap * 0.2, t1 = w0 + gap * 0.8, high = Math.min(g.style === "tower" ? 2.6 : 5.2, 1.3 + gap * 0.17), X = W + 0.1;
    rail();
    for (const t of [t0, t1]) {
      b.paint(darken(stone, 0.05), "stone").prism([[-X - 0.3, t - 0.42], [X + 0.3, t - 0.42], [X + 0.55, t], [X + 0.3, t + 0.42], [-X - 0.3, t + 0.42], [-X - 0.55, t]], bed, 0.02, { foot: 0.25 });
      const y = d.y(t);
      if (g.style === "tower") for (const s of [-1, 1]) b.paint(stone, "stone").box(s * X, 0, t, 0.42, y + high, 0.5, { taper: 0.92 }).paint(darken(stone, 0.1), "plain").hip(s * X, y + high, t, 0.42, 0.5, 0.5, { over: 0.05 });
      else for (const s of [-1, 1]) b.paint(steel, "plain").box(s * X, 0, t, 0.24, y + high, 0.3, { taper: 0.72, foot: 0.15 });
      for (const k of g.style === "tower" ? [0.55, 0.9] : [0.36, 0.66, 0.97]) b.paint(g.style === "tower" ? stone : steel, "plain").box(0, y + high * k - 0.1, t, 2 * X, 0.15, 0.18, { foot: 0 });
      b.paint("#ff6b57", "plain").glow(1); for (const s of [-1, 1]) b.ball(s * X, y + high + (g.style === "tower" ? 0.56 : 0.05), t, 0.05, 6, 4);
    }
    const cable = (t: number) => {
      const y = d.y(t), top = high - 0.12;
      if (t < t0) return y + 0.1 + (top - 0.1) * Math.pow(Math.max(0, (t - w0 + 1) / (t0 - w0 + 1)), 1.45);
      if (t > t1) return y + 0.1 + (top - 0.1) * Math.pow(Math.max(0, 1 - (t - t1) / (t0 - w0 + 1)), 1.45);
      const k = (2 * (t - t0)) / (t1 - t0) - 1; return y + 0.2 + (top - 0.2) * k * k;
    };
    const from = Math.max(0, w0 - 1), to = Math.min(d.len, t1 + (t0 - w0) + 1), N = Math.round((to - from) / 0.5);
    b.paint(g.style === "tower" ? "#5f7f9c" : lighten(steel, 0.12), "plain");
    for (const s of [-1, 1]) for (let i = 0; i < N; i++) {
      const p = from + ((to - from) * i) / N, q = from + ((to - from) * (i + 1)) / N;
      b.detail("main").beam([s * X, cable(p), p], [s * X, cable(q), q], 0.055).detail("near").beam([s * X, cable(q), q], [s * X, d.y(q), q], 0.02);
    }
    b.detail("auto");
  }
  for (const t of d.lamps) for (const s of [-1, 1]) {
    const y = d.y(t) + (g.style === "stone" ? 0.14 : 0.03);
    b.paint("#4a4f58", "plain").box(s * (W + 0.01), y, t, 0.03, 0.34, 0.03, { foot: 0 }).paint("#ffe2a0", "plain").glow(1).box(s * (W + 0.01), y + 0.34, t, 0.075, 0.08, 0.075, { foot: 0 });
  }
  b.pop();

  /** Slim railing with posts. */
  function rail(): void {
    b.paint(lighten(steel, 0.1), "plain").detail("near");
    for (const s of [-1, 1]) {
      const x = s * (W - 0.01); bar(x - 0.012, x + 0.012, 0.15, 0.175); bar(x - 0.008, x + 0.008, 0.09, 0.102);
      b.detail("close"); for (let t = 0.1; t < Math.min(d.len, d.seen + 2); t += 0.42) b.box(x, d.y(t) + 0.03, t, 0.018, 0.13, 0.018, { foot: 0 });
      b.detail("near");
    }
    b.detail("auto");
  }
}
