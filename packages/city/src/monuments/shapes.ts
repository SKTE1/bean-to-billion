import type { MeshBuilder, P2, Rgb, V3 } from "../mesh";
import type { LayerName } from "../layers";

/** Parts that the monuments and sights of London and New York share. */

/** Round plate that faces +z; `r` its radius. */
export function disc(b: MeshBuilder, x: number, y: number, z: number, r: number, thick: number, seg = 24): void {
  b.push().move(x, y, z).tilt(Math.PI / 2).cyl(0, 0, 0, r, thick, { seg, bays: 1 }).pop();
}

/** Clock face on a wall that faces +z. */
export function clockFace(b: MeshBuilder, x: number, y: number, z: number, r: number, gold = "#d9ab4c", dark = "#26354f"): void {
  b.paint(gold, "plain").glow(0.35); disc(b, x, y, z, r * 1.12, 0.03);
  b.paint(dark, "plain"); disc(b, x, y, z, r * 1.02, 0.04);
  b.paint("#fff6dc", "plain").glow(1); disc(b, x, y, z, r * 0.92, 0.05);
  b.paint(dark, "plain");
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; b.push().move(x + Math.sin(a) * r * 0.78, y + Math.cos(a) * r * 0.78, z + 0.052).tilt(0, -a).box(0, -r * 0.09, 0, r * (i % 3 ? 0.045 : 0.085), r * 0.18, 0.006, { foot: 0 }).pop(); }
  // Ten past ten: the friendliest time on a clock.
  for (const [a, l, w] of [[-0.95, 0.5, 0.1], [1.05, 0.76, 0.065]] as const) b.push().move(x, y, z + 0.06).tilt(0, -a).box(0, -r * 0.1, 0, r * w, r * (l + 0.1), 0.008, { foot: 0 }).pop();
}

/** Steep pyramid with a golden tip. */
export function spire(b: MeshBuilder, x: number, y: number, z: number, w: number, h: number, color: string | Rgb, layer: LayerName = "slate", gold: string | null = "#e2b552"): void {
  b.paint(color, layer).hip(x, y, z, w, w, h, { over: 0 });
  if (gold) b.paint(gold, "plain").glow(0.4).box(x, y + h - 0.03, z, w * 0.09 + 0.012, w * 0.3 + 0.07, w * 0.09 + 0.012, { foot: 0 });
}

/** Eight corners around the middle. */
export const octo = (r: number): P2[] => Array.from({ length: 8 }, (_, i) => { const a = ((i + 0.5) / 8) * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r] as P2; });
/** Slim eight-sided corner tower with a pointed roof. */
export function turret(b: MeshBuilder, x: number, z: number, y0: number, y1: number, r: number, color: string | Rgb, roof: string | Rgb, h: number, layer: LayerName = "stone", gold: string | null = "#e2b552"): void {
  b.push().move(x, 0, z);
  b.paint(color, layer).glow(0.12).cyl(0, y0, 0, r, y1 - y0, { seg: 8, cap: false });
  b.paint(color, "plain").glow(0.12).cyl(0, y1 - 0.03, 0, r * 1.18, 0.06, { seg: 8 });
  b.paint(roof, "slate").cyl(0, y1 + 0.03, 0, r * 1.02, h, { r2: 0.004, seg: 8, cap: false });
  if (gold) b.paint(gold, "plain").glow(0.4).box(0, y1 + h - 0.02, 0, 0.022, 0.12, 0.022, { foot: 0 });
  b.pop();
}

/** Points of a curve between two ends, t = 0..1. */
export const curve = (n: number, f: (t: number) => V3): V3[] => Array.from({ length: n + 1 }, (_, i) => f(i / n));

/** Flag on a pole that flies to the right, its bands from bottom to top. */
export function flag(b: MeshBuilder, x: number, y: number, z: number, h: number, w: number, bands: readonly string[]): void {
  b.paint("#efe9dc", "plain").box(x, y, z, 0.025, h, 0.025, { foot: 0 });
  const fh = w * 0.6, y0 = y + h - fh;
  bands.forEach((c, i) => {
    const a = y0 + (fh * i) / bands.length, e = y0 + (fh * (i + 1)) / bands.length;
    b.paint(c, "plain").sway(0.4).quad([x, a, z], [x + w, a - 0.03, z + 0.08], [x + w, e - 0.03, z + 0.08], [x, e, z]).quad([x + w, a - 0.03, z + 0.08], [x, a, z], [x, e, z], [x + w, e - 0.03, z + 0.08]);
  });
}

/** Boat hull, bow towards +z, its deck `h` above the water. */
export function hull(b: MeshBuilder, len: number, wid: number, h: number, side: string, deck: string, y = 0): void {
  const L = len / 2, W = wid / 2, o: P2[] = [[-W * 0.86, -L], [W * 0.86, -L], [W, -L * 0.6], [W, L * 0.45], [W * 0.6, L * 0.8], [0, L], [-W * 0.6, L * 0.8], [-W, L * 0.45], [-W, -L * 0.6]];
  b.paint(side, "plain").prism(o, y - 0.06, y + h, { foot: 0.25, top: { color: deck, layer: "plain" } });
}

/** Wall slab facing +z with pointed arches through it: `at` = middles of the openings. */
export function gothicGate(b: MeshBuilder, w: number, h: number, d: number, at: readonly number[], open: number, spring: number, apex: number): void {
  const o = open / 2, Z = d / 2, n = 6;
  let from = -w / 2;
  for (const x of [...at, w / 2 + o]) { const to = Math.min(w / 2, x - o); b.box((from + to) / 2, 0, 0, to - from, h, d, { foot: 0.05 }); from = x + o; }
  for (const x of at) {
    const side = (s: number) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [x + s * o * (1 - t) ** 0.62, spring + (apex - spring) * t] as P2; });
    const p = [...side(-1), ...side(1).reverse().slice(1)];
    for (let i = 0; i + 1 < p.length; i++) {
      const [ax, ay] = p[i]!, [bx, by] = p[i + 1]!;
      b.quad([ax, ay, Z], [bx, by, Z], [bx, h, Z], [ax, h, Z], [ax, ay, bx, h]);
      b.quad([bx, by, -Z], [ax, ay, -Z], [ax, h, -Z], [bx, h, -Z], [bx, by, ax, h]);
      b.quad([bx, by, Z], [ax, ay, Z], [ax, ay, -Z], [bx, by, -Z]);
    }
    b.quad([x - o, h, Z], [x + o, h, Z], [x + o, h, -Z], [x - o, h, -Z], [0, 0, open, d]);
  }
}
