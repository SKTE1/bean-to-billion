import { darken, lighten, type MeshBuilder, type P2, type Rgb, type V3 } from "./mesh";
import type { LayerName } from "./layers";

/** Parts that monuments and city sights are made of: figures, arcades, domes, balustrades. Fronts face +z. */
type C = string | Rgb;

/** Standing figure; `arms` spreads them wide or lifts one up. */
export function figure(b: MeshBuilder, x: number, y: number, z: number, h: number, color: C, o: { arms?: "wide" | "up"; seg?: number; glow?: number } = {}): void {
  const g = o.glow ?? 0;
  b.paint(color).glow(g).lathe(x, y, z, ([[0.19, 0], [0.13, 0.3], [0.12, 0.5], [0.17, 0.7], [0.05, 0.81], [0.085, 0.9], [0.001, 1]] as const).map(([r, k]) => [r * h, k * h] as P2), o.seg ?? 6);
  if (o.arms === "wide") b.beam([x - h * 0.52, y + h * 0.72, z], [x + h * 0.52, y + h * 0.72, z], h * 0.1);
  if (o.arms === "up") b.beam([x + h * 0.1, y + h * 0.7, z], [x + h * 0.3, y + h * 1.08, z], h * 0.08);
}

/** Horse with rider, looking to +z; `s` = height of the group. */
export function rider(b: MeshBuilder, x: number, y: number, z: number, s: number, color: C, glow = 0): void {
  b.push().move(x, y, z).scale(s);
  b.paint(color).glow(glow);
  b.push().move(0, 0.42, 0).scale(0.13, 0.14, 0.3).ball(0, 0, 0, 1, 7, 5).pop();
  b.beam([0, 0.46, 0.2], [0, 0.74, 0.34], 0.14, 0.1).beam([0, 0.75, 0.31], [0, 0.66, 0.5], 0.1, 0.06).beam([0, 0.46, -0.26], [0, 0.2, -0.4], 0.07, 0.03);
  b.beam([-0.07, 0.36, -0.2], [-0.07, 0, -0.24], 0.07, 0.05).beam([0.07, 0.36, -0.2], [0.07, 0, -0.16], 0.07, 0.05).beam([-0.07, 0.36, 0.2], [-0.07, 0, 0.2], 0.07, 0.05).beam([0.07, 0.36, 0.2], [0.07, 0.24, 0.42], 0.06, 0.05).beam([0.07, 0.25, 0.41], [0.07, 0.1, 0.36], 0.05, 0.04);
  b.lathe(0, 0.5, -0.02, [[0.1, 0], [0.09, 0.2], [0.11, 0.3], [0.04, 0.36], [0.06, 0.42], [0.001, 0.5]], 7);
  b.beam([0.08, 0.76, 0], [0.16, 0.72, 0.22], 0.05).pop();
}

/** Rail with posts and balusters along a line of points. */
export function balustrade(b: MeshBuilder, pts: readonly V3[], h: number, color: C, o: { post?: number; urns?: boolean; glow?: number } = {}): void {
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 1]!, q = pts[i]!, l = Math.hypot(q[0] - p[0], q[2] - p[2]), n = Math.max(1, Math.round(l / (o.post ?? 0.62)));
    if (l < 1e-3) continue;
    b.push().move(p[0], p[1], p[2]).turn(Math.atan2(q[0] - p[0], q[2] - p[2]) - Math.PI / 2);
    const rise = (q[1] - p[1]) / l;
    b.paint(darken(color, 0.32), "stripes").glow(o.glow ?? 0);
    b.quad([0, 0, 0], [l, rise * l, 0], [l, rise * l + h, 0], [0, h, 0], [0, 0, l * 7, 1]).quad([l, rise * l, 0], [0, 0, 0], [0, h, 0], [l, rise * l + h, 0], [0, 0, l * 7, 1]);
    b.paint(color).glow(o.glow ?? 0).beam([0, h, 0], [l, rise * l + h, 0], 0.05).beam([0, 0.02, 0], [l, rise * l + 0.02, 0], 0.05);
    for (let k = 0; k <= n; k++) { const x = (k * l) / n; b.box(x, rise * x, 0, 0.075, h + 0.05, 0.075, { foot: 0 }); if (o.urns && k % 2 === 0) b.lathe(x, rise * x + h + 0.05, 0, [[0.02, 0], [0.05, 0.06], [0.03, 0.1], [0.001, 0.12]], 6); }
    b.pop();
  }
}

/** Row of round arches in a wall that faces +z, with the shaded (at night lit) passage behind it. */
export function arcade(b: MeshBuilder, x0: number, x1: number, y: number, z: number, h: number, n: number, color: C, o: { depth?: number; pier?: number; layer?: LayerName; back?: C; glow?: number; seg?: number; pointed?: boolean; open?: boolean } = {}): void {
  const a = (x1 - x0) / n, w = a * (1 - (o.pier ?? 0.3)), t = o.depth ?? 0.22, seg = o.seg ?? 6, rise = o.pointed ? w * 0.72 : w / 2, sp = h - rise - Math.min(0.12, h * 0.14);
  if (!o.open) b.paint(o.back ?? "#6b4a3a").glow(o.glow ?? 0.55).quad([x0, y, z - t], [x1, y, z - t], [x1, y + h, z - t], [x0, y + h, z - t]);
  for (let i = 0; i < n; i++) {
    const c = x0 + (i + 0.5) * a, L = c - w / 2, R = c + w / 2, l = x0 + i * a;
    b.paint(color, o.layer ?? "plain");
    b.quad([l, y, z], [L, y, z], [L, y + h, z], [l, y + h, z], [0, 0, L - l, h], 0.06).quad([R, y, z], [l + a, y, z], [l + a, y + h, z], [R, y + h, z], [0, 0, l + a - R, h], 0.06);
    const p = (k: number): P2 => {
      const s = k / seg;
      if (!o.pointed) { const g = Math.PI * (1 - s); return [c + (Math.cos(g) * w) / 2, y + sp + Math.sin(g) * rise]; }
      const e = Math.abs(1 - 2 * s); return [c + (s < 0.5 ? -1 : 1) * (e * w) / 2, y + sp + Math.sqrt(1 - e ** 1.8) * rise];
    };
    for (let k = 0; k < seg; k++) { const [ax, ay] = p(k), [bx, by] = p(k + 1); b.quad([ax, ay, z], [bx, by, z], [bx, y + h, z], [ax, y + h, z], [ax - l, ay - y, bx - l, h]); }
    b.paint(darken(color, 0.14)).quad([L, y, z], [L, y, z - t], [L, y + sp, z - t], [L, y + sp, z]);
    for (let k = 0; k < seg / 2; k++) { const [ax, ay] = p(k), [bx, by] = p(k + 1); b.quad([ax, ay, z], [ax, ay, z - t], [bx, by, z - t], [bx, by, z]); }
  }
}

/** Drum, dome and lantern. */
export function cupola(b: MeshBuilder, x: number, y: number, z: number, r: number, o: { wall: C; roof: C; drum?: number; rise?: number; roofLayer?: LayerName; seg?: number; windows?: LayerName; glow?: number; lantern?: number; ribs?: number }): number {
  const seg = o.seg ?? 16, d = o.drum ?? r * 0.6, h = o.rise ?? r, g = o.glow ?? 0, k = o.lantern ?? r * 0.3;
  if (d > 0) {
    b.paint(o.wall, o.windows ?? "win_arch").glow(g).cyl(x, y, z, r * 0.94, d, { seg, floors: 1, bays: Math.max(6, Math.round(r * 9)), cap: false });
    b.paint(o.wall).glow(g).cyl(x, y + d - 0.03, z, r * 1.04, 0.07, { seg });
  }
  b.paint(o.roof, o.roofLayer ?? "plain").glow(g * 0.8).lathe(x, y + d + 0.03, z, Array.from({ length: 6 }, (_, i) => { const a = (i / 5) * Math.PI * 0.47; return [Math.cos(a) * r, Math.sin(a) * h] as P2; }), seg, o.ribs ?? 3, 1);
  const t = y + d + 0.03 + h * 0.99;
  if (k > 0) {
    b.paint(o.wall).glow(Math.max(g, 0.4)).cyl(x, t - 0.02, z, k * 0.6, k * 1.1, { seg: 8 }); b.paint(o.roof).glow(g).dome(x, t + k * 1.05, z, k * 0.72, k * 0.7, 8, 3);
    b.paint("#e3b94f").glow(0.35).box(x, t + k * 1.7, z, 0.035, k * 0.8, 0.035, { foot: 0 }).box(x, t + k * 2.1, z, k * 0.45, 0.03, 0.03, { foot: 0 });
  }
  return t + k * 2.5;
}

/** Pointed roof on a tower, with a ball and a small vane. */
export function spire(b: MeshBuilder, x: number, y: number, z: number, w: number, h: number, color: C, o: { layer?: LayerName; round?: boolean; flare?: number } = {}): void {
  b.paint(color, o.layer ?? "slate");
  if (o.round) b.lathe(x, y, z, [[w * 0.62, -0.02], [w * 0.42, h * 0.18], [w * 0.16, h * 0.55], [0.001, h]], 10, 3, 2);
  else { const f = o.flare ?? 0.22; b.box(x, y - 0.02, z, w * 1.16, h * f, w * 1.16, { taper: 0.62, foot: 0, open: true }); b.push().move(x, y + h * f - 0.02, z).box(0, 0, 0, w * 0.72, h * (1 - f), w * 0.72, { taper: 0.03, foot: 0, open: true }).pop(); }
  b.paint("#e3b94f").ball(x, y + h, z, 0.05, 6, 4).box(x, y + h, z, 0.02, 0.26, 0.02, { foot: 0 });
}

/** Columns in a row from x0 to x1 with bases and capitals. */
export function columns(b: MeshBuilder, x0: number, x1: number, n: number, y: number, z: number, r: number, h: number, color: C, o: { seg?: number; glow?: number } = {}): void {
  for (let i = 0; i < n; i++) {
    const x = n > 1 ? x0 + ((x1 - x0) * i) / (n - 1) : (x0 + x1) / 2;
    b.paint(color).glow(o.glow ?? 0).cyl(x, y, z, r, h, { r2: r * 0.86, seg: o.seg ?? 8, cap: false }).box(x, y, z, r * 2.7, r * 0.8, r * 2.7, { foot: 0, skip: "bl" }).box(x, y + h - r * 0.9, z, r * 2.6, r * 0.9, r * 2.6, { foot: 0, skip: "bl" });
  }
}

/** Steps in front of something: `n` slabs, each a little smaller, the lowest reaching out by `run * n`. */
export function steps(b: MeshBuilder, x: number, y: number, z: number, w: number, n: number, rise: number, run: number, color: C, o: { sides?: boolean } = {}): void {
  for (let i = 0; i < n; i++) { const k = n - 1 - i; b.paint(i % 2 ? color : darken(color, 0.05)).box(x, y, z + (k * run) / 2 - 0.02, w + (o.sides ? 2 * k * run : 0), rise * (i + 1), (k + 1) * run + 0.04, { foot: 0, skip: "bl" }); }
}

/** Pole with a flag of one to three bars that moves in the wind. */
export function flag(b: MeshBuilder, x: number, y: number, z: number, h: number, colors: readonly string[], size = 0.5, upright = false): void {
  b.paint("#efe9dc").box(x, y, z, 0.03, h, 0.03, { foot: 0 });
  const H = size * 0.64, n = colors.length, top = y + h - 0.03;
  colors.forEach((c, i) => {
    const a = i / n, e = (i + 1) / n;
    const q: [V3, V3, V3, V3] = upright
      ? [[x + 0.02 + size * a, top - H, z + 0.03 * a], [x + 0.02 + size * e, top - H, z + 0.03 * e], [x + 0.02 + size * e, top, z + 0.03 * e], [x + 0.02 + size * a, top, z + 0.03 * a]]
      : [[x + 0.02, top - H * e, z], [x + 0.02 + size, top - H * e - 0.03, z + 0.04], [x + 0.02 + size, top - H * a - 0.03, z + 0.04], [x + 0.02, top - H * a, z]];
    b.paint(c).glow(0.12).sway(0.4).quad(...q).quad(q[1], q[0], q[3], q[2]);
  });
}

/** Merlons along the top of a wall from a to c. */
export function battlements(b: MeshBuilder, a: V3, c: V3, color: C, o: { size?: number; h?: number; t?: number } = {}): void {
  const l = Math.hypot(c[0] - a[0], c[2] - a[2]), s = o.size ?? 0.14, n = Math.max(1, Math.round(l / (s * 1.9))), h = o.h ?? 0.13, t = o.t ?? 0.1;
  b.push().move(a[0], a[1], a[2]).turn(Math.atan2(c[0] - a[0], c[2] - a[2]) - Math.PI / 2).paint(color);
  for (let i = 0; i < n; i++) b.box(((i + 0.5) * l) / n, 0, 0, s, h, t, { foot: 0 });
  b.pop();
}

/** A house as part of a monument's surroundings: walls with windows and a gable or hip roof. */
export function smallHouse(b: MeshBuilder, x: number, y: number, z: number, w: number, d: number, floors: number, wall: C, roof: C, o: { turn?: number; layer?: LayerName; roofLayer?: LayerName; deep?: number; axis?: "x" | "z" } = {}): void {
  const h = floors * 0.3;
  b.push().move(x, y, z); if (o.turn) b.turn(o.turn);
  if (o.deep) b.paint(darken(wall, 0.12)).box(0, -o.deep, 0, w, o.deep, d, { open: true, foot: 0 });
  b.paint(wall, o.layer ?? "win_classic").box(0, 0, 0, w, h, d, { floors, bay: 0.4, open: true, foot: 0.05 });
  b.paint(lighten(wall, 0.3)).box(0, h - 0.02, 0, w + 0.05, 0.04, d + 0.05, { foot: 0 });
  b.paint(roof, o.roofLayer ?? "tiles").gable(0, h + 0.02, 0, w, d, Math.min(w, d) * 0.38, { axis: o.axis ?? "x", wall }).pop();
}
