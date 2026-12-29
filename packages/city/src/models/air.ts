import { darken, lighten, type P2, type V3 } from "../mesh";
import { GOLD, IRON, bit, clamp, court, deck, disc, flag, lamp, lights, lit, topiary } from "./kit";
import type { MeshBuilder } from "../mesh";
import type { ModelFn } from "./types";

/** A thin plate that is seen from both sides. */
const both = (b: MeshBuilder, p: V3, q: V3, r: V3, s: V3) => b.quad(p, q, r, s).quad(s, r, q, p);

/** A small plane on its wheels, nose towards +x: white, with the tail and the belly line in your colour. */
function jet(b: MeshBuilder, x: number, y: number, z: number, s: number, own: string, turn = 0): void {
  b.push().move(x, y, z).turn(turn).scale(s);
  const ring = (at: number, r: number, up = 0) => Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return [at, up + Math.sin(a) * r, Math.cos(a) * r] as V3; });
  b.paint("#fdfbf6").glow(0.18).surface([ring(-0.98, 0.02, 0.32), ring(-0.7, 0.09, 0.29), ring(-0.4, 0.15, 0.24), ring(0.55, 0.15, 0.24), ring(0.8, 0.12, 0.225), ring(0.95, 0.02, 0.2)]);
  b.paint(own).glow(0.15); for (const k of [-1, 1]) both(b, [-0.62, 0.24, k * 0.139], [0.72, 0.2, k * 0.142], [0.72, 0.235, k * 0.147], [-0.62, 0.3, k * 0.137]);
  both(b, [-0.62, 0.36, 0], [-0.86, 0.36, 0], [-1, 0.74, 0], [-0.86, 0.74, 0]);
  b.paint("#e6eaf0").glow(0.1); for (const k of [-1, 1]) { both(b, [0.22, 0.19, k * 0.1], [-0.1, 0.19, k * 0.1], [-0.42, 0.24, k * 0.92], [-0.26, 0.24, k * 0.92]); both(b, [-0.72, 0.35, k * 0.03], [-0.88, 0.35, k * 0.03], [-1, 0.38, k * 0.34], [-0.9, 0.38, k * 0.34]); }
  b.paint("#4a566e").glow(0.1); for (let i = 0; i < 9; i++) for (const k of [-1, 1]) bit(b, -0.36 + i * 0.11, 0.27, k * 0.146, 0.045, 0.045, 0.012); bit(b, 0.79, 0.245, 0, 0.07, 0.05, 0.17);
  b.paint(darken(own, 0.1)); for (const k of [-1, 1]) b.beam([-0.12, 0.13, k * 0.4], [0.16, 0.13, k * 0.4], 0.11);
  b.paint(IRON); for (const [px, pz] of [[0.6, 0], [-0.12, 0.12], [-0.12, -0.12]] as const) { b.beam([px, 0.02, pz], [px, 0.14, pz], 0.025); disc(b, px, 0.04, pz + 0.015, 0.045, 0.03, 8); }
  b.pop();
}

/** The seat of your airline: a glass hall under a roof like a wing, a control tower, and one of your planes in front. */
export const air: ModelFn = (b, c) => {
  const { w, d, style: st } = c, own = c.accent ?? "#2f6fb0", pale = "#f6f1e6";
  const fore = clamp(d * 0.42, 0.75, 1.9), bw = w * 0.94, bd = d - fore - 0.06, zf = d / 2 - fore, zc = zf - bd / 2, H = 0.72;
  court(b, c, lighten(st.ground.asphalt ?? "#8f939c", 0.34), [[0, d / 2 - 0.4]]);
  // The hall, with a deck you can stand on, and the roof that sweeps up towards the front.
  const hx = w * 0.1, hw = bw * 0.8; lit(b, () => b.paint("#ffffff", "lobby").box(hx, 0.03, zc, hw, H, bd, { floors: 1.99, bay: 0.42, open: true, foot: 0 })); b.paint(pale); bit(b, hx, 0.36, zf + 0.012, hw + 0.03, 0.05, 0.03);
  const roof = (k: number): P2 => [zc - bd / 2 - 0.12 + k * (bd + 0.5), H + 0.05 + Math.sin(k * 2.5) * 0.17 + k * k * 0.24], N = 12;
  for (const [dy, col] of [[0, own], [-0.05, pale]] as const) b.paint(dy ? col : lighten(own, 0.08)).surface([-1, 1].map((s) => Array.from({ length: N + 1 }, (_, i) => { const [z, y] = roof(i / N); return [hx + s * (hw / 2 + 0.12) * (dy ? -1 : 1), y + dy, z] as V3; })));
  b.paint(pale); for (let i = 0; i <= 4; i++) { const x = hx + (i / 4 - 0.5) * (hw - 0.1), [, y] = roof(0.86); b.beam([x, 0.03, zf + 0.24], [x, y - 0.05, zf + 0.24], 0.045); }
  for (const s of [-1, 1]) { b.paint(lighten(own, 0.8)).glow(0.2); for (let i = 0; i < N; i++) { const [z1, y1] = roof(i / N), [z2, y2] = roof((i + 1) / N); if (z2 > zf + 0.02) break; both(b, [hx + s * hw / 2, H, z1], [hx + s * hw / 2, H, z2], [hx + s * hw / 2, y2 - 0.05, z2], [hx + s * hw / 2, y1 - 0.05, z1]); } }
  // The tower at the side.
  const tx = -w / 2 + clamp(w * 0.13, 0.26, 0.5), tz = zf - clamp(bd * 0.3, 0.2, 0.7), T = 1.85;
  b.paint(pale).cyl(tx, 0.03, tz, 0.2, T, { seg: 14, r2: 0.13 }); b.paint(own).cyl(tx, T * 0.62, tz, 0.165, 0.09, { seg: 14 }); b.paint(pale).cyl(tx, T, tz, 0.2, 0.07, { seg: 16, r2: 0.3 });
  lit(b, () => b.paint("#ffffff", "lobby").cyl(tx, T + 0.07, tz, 0.27, 0.25, { seg: 16, floors: 0.99, bays: 10, cap: false, r2: 0.33 })); b.paint(own).cyl(tx, T + 0.32, tz, 0.37, 0.06, { seg: 18 }); b.paint(pale).cyl(tx, T + 0.38, tz, 0.16, 0.07, { seg: 12 });
  b.paint(IRON).beam([tx, T + 0.42, tz], [tx, T + 0.86, tz], 0.025); b.paint("#e2483d").glow(1).ball(tx, T + 0.88, tz, 0.045, 8, 5);
  // The apron with a yellow line and a plane of yours.
  const az = d / 2 - fore * 0.43; deck(b, 0, 0.035, az, w * 0.94, fore * 0.62, "#7c808a", "plain"); deck(b, 0, 0.045, az, w * 0.86, 0.035, "#f2c14e", "plain"); jet(b, w * 0.02, 0.04, az, clamp(Math.min(w * 0.42, fore * 0.72), 0.6, 1.25), own);
  b.paint(GOLD).glow(0.35); disc(b, hx, H + 0.2, zf + 0.42, 0.14, 0.04, 18); b.paint(own); disc(b, hx, H + 0.2, zf + 0.44, 0.1, 0.04, 16);
  for (const s of [-1, 1]) { flag(b, s * w * 0.45, 0.03, d / 2 - 0.1, 0.85, s > 0 ? own : lighten(own, 0.3)); lamp(b, s * w * 0.32, 0.03, d / 2 - 0.08, 0.4); }
  topiary(b, c, w * 0.46, 0.03, zf + 0.14, 0.3); lights(b, [-w * 0.44, 0.06, az + fore * 0.3], [w * 0.44, 0.06, az + fore * 0.3], 8, 0);
};
