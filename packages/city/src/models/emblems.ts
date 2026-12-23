import { type MeshBuilder, type P2, type V3 } from "../mesh";
import { GOLD, bit, clamp, disc, type Color } from "./kit";

/** Signs without letters: big shapes that say what a house is. All face the front; y = where they stand. */

/** Coffee bean, the sign of the player's company: an oval with a curved seam. */
export function bean(b: MeshBuilder, x: number, y: number, z: number, s: number, color: Color, glow = 0.5): void {
  b.push().move(x, y + s * 0.95, z).tilt(-0.22).tilt(0, -0.42);
  b.paint(color).glow(glow).push().scale(s * 0.72, s, s * 0.52).ball(0, 0, 0, 1, 14, 9).pop();
  const seam: V3[] = Array.from({ length: 9 }, (_, i) => { const t = i / 4 - 1, X = Math.sin(t * 2.6) * 0.17, Y = t * 0.93; return [X * s, Y * s, 0.52 * s * Math.sqrt(Math.max(0, 1 - (X / 0.72) ** 2 - Y * Y)) + 0.004]; });
  b.paint("#5d3420").tube(seam, s * 0.055, 5).pop();
}

/** Upright key: ring on top, teeth to the right. */
export function key(b: MeshBuilder, x: number, y: number, z: number, s: number, color: Color = GOLD, glow = 0.5): void {
  b.push().move(x, y, z).scale(s).paint(color).glow(glow);
  b.tube(Array.from({ length: 15 }, (_, i) => { const a = (i / 14) * Math.PI * 2; return [Math.sin(a) * 0.2, 0.78 + Math.cos(a) * 0.2, 0] as V3; }), 0.055, 6);
  b.cyl(0, 0, 0, 0.05, 0.6, { seg: 6 }); bit(b, 0.12, 0.05, 0, 0.18, 0.075, 0.07); bit(b, 0.1, 0.19, 0, 0.13, 0.075, 0.07);
  b.pop();
}

/** Scales of justice. */
export function scales(b: MeshBuilder, x: number, y: number, z: number, s: number, color: Color = GOLD, glow = 0.45): void {
  b.push().move(x, y, z).scale(s).paint(color).glow(glow);
  b.cyl(0, 0, 0, 0.16, 0.06, { r2: 0.1, seg: 8 }).cyl(0, 0.06, 0, 0.035, 0.86, { seg: 6 }).ball(0, 0.98, 0, 0.06, 6, 4);
  b.beam([-0.46, 0.8, 0], [0.46, 0.8, 0], 0.05);
  for (const k of [-0.44, 0.44]) {
    b.beam([k, 0.8, 0], [k - 0.14, 0.38, 0], 0.018).beam([k, 0.8, 0], [k + 0.14, 0.38, 0], 0.018);
    b.lathe(k, 0.28, 0, [[0.03, 0], [0.13, 0.04], [0.19, 0.11]], 8); b.cyl(k, 0.37, 0, 0.185, 0.012, { seg: 8 });
  }
  b.pop();
}

/** A calm golden bull on a stone block: the sign of rising prices. */
export function bull(b: MeshBuilder, x: number, z: number, stone: Color, s = 1, y = 0.03): void {
  b.push().move(x, y, z).scale(s);
  bit(b.paint(stone, "stone"), 0, 0, 0, 0.62, 0.05, 0.36); b.paint(stone, "stone").box(0, 0.05, 0, 0.54, 0.17, 0.28, { foot: 0.1, skip: "b", taper: 0.95 });
  b.move(0, 0.22, 0).paint(GOLD).glow(0.25);
  const part = (px: number, py: number, sx: number, sy: number, sz: number, seg = 7) => b.push().move(px, py, 0).scale(sx, sy, sz).ball(0, 0, 0, 1, seg, 4).pop();
  part(-0.02, 0.18, 0.2, 0.095, 0.085, 8); part(0.1, 0.21, 0.11, 0.105, 0.09); part(0.235, 0.2, 0.07, 0.055, 0.05);
  for (const [lx, lz] of [[-0.15, 0.045], [-0.13, -0.045], [0.11, 0.05], [0.13, -0.045]] as const) bit(b, lx, 0, lz, 0.036, 0.13, 0.036);
  for (const k of [1, -1]) b.beam([0.23, 0.24, k * 0.035], [0.27, 0.3, k * 0.085], 0.024, 0.008);
  b.beam([-0.21, 0.22, 0], [-0.26, 0.09, 0.02], 0.022, 0.014);
  b.pop();
}

/** Small rocket on its launch pad, ready for the next startup. */
export function rocket(b: MeshBuilder, x: number, z: number, s: number, body: Color, tip: Color, y = 0.03): void {
  b.push().move(x, y, z).scale(s);
  b.paint("#59606e").cyl(0, 0, 0, 0.36, 0.05, { seg: 14, capColor: "#f3c14b" }).paint("#59606e").cyl(0, 0.05, 0, 0.25, 0.015, { seg: 14 });
  b.paint("#ffb347").glow(1).cyl(0, 0.065, 0, 0.16, 0.1, { r2: 0.09, seg: 8 });
  const shell: P2[] = [[0.1, 0.16], [0.145, 0.24], [0.17, 0.48], [0.15, 0.78]];
  b.paint(body).glow(0.1).lathe(0, 0, 0, shell, 12); b.paint(tip).glow(0.15).lathe(0, 0, 0, [[0.15, 0.78], [0.1, 0.98], [0.001, 1.16]], 12);
  for (const a of [Math.PI / 4, -Math.PI / 4, (Math.PI * 3) / 4]) b.push().turn(a).paint(tip).box(0, 0.08, 0.17, 0.03, 0.26, 0.16, { foot: 0, taper: 0.55 }).pop();
  for (const a of [0.45, -0.5, Math.PI / 2 + 0.2]) { b.push().turn(a); disc(b.paint("#f7efe0"), 0, 0.6, 0.14, 0.065, 0.04, 10); disc(b.paint("#57b8c9").glow(0.8), 0, 0.6, 0.165, 0.045, 0.025, 10); b.pop(); }
  b.pop();
}

const STAR: P2[] = Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2, r = i % 2 ? 0.42 : 1; return [Math.sin(a) * r, -Math.cos(a) * r]; });
/** A row of small golden stars, side by side around x. */
export function stars(b: MeshBuilder, n: number, x: number, y: number, z: number, r: number): void {
  b.paint(GOLD).glow(0.9);
  for (let i = 0; i < clamp(n, 1, 5); i++) b.push().move(x + (i - (n - 1) / 2) * r * 2.3, y, z).tilt(Math.PI / 2).scale(r).flat(STAR, 0).pop();
}

/** Satellite dish that listens to the sky above the front. */
export function dish(b: MeshBuilder, x: number, y: number, z: number, r: number, color: Color): void {
  const bowl: P2[] = [[0.03, 0], [0.45, 0.07], [0.8, 0.24], [1, 0.42]];
  b.paint("#c9d1d6").cyl(x, y, z, r * 0.3, r * 0.2, { seg: 8 }).cyl(x, y + r * 0.2, z, r * 0.1, r * 0.55, { seg: 6 });
  b.push().move(x, y + r * 0.85, z).tilt(0.62).scale(r);
  b.paint(color).lathe(0, 0, 0, bowl, 14); b.paint(color).glow(0.08).lathe(0, 0.012, 0, [...bowl].reverse(), 14);
  b.paint("#8f989f"); for (const a of [0.5, 2.6, 4.7]) b.beam([Math.cos(a) * 0.8, 0.26, Math.sin(a) * 0.8], [0, 0.78, 0], 0.03);
  b.paint("#e8604c").glow(1).ball(0, 0.8, 0, 0.07, 6, 4).pop();
}
