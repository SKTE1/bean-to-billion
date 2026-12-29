import { Rand, type PropKind } from "@b2b/plan";
import { darken, lighten, mix, type MeshBuilder } from "../mesh";
import { prop } from "../props";
import { STYLES } from "../styles";
import { bit, deck, hedge, shrub, tree } from "./kit";
import type { ModelCtx } from "./types";

/** In the desert the open land is sand. */
export const desert = (c: ModelCtx): boolean => c.style === STYLES.dubai;
const HAY = "#e3c067", TRACK = "#d3c8ae";

/**
 * Open land that waits for a plan: parcels with crops, an orchard, hay, a pond and a track for the tractor, and in the
 * desert dunes. The ground itself belongs to the city, so that no edge shows where the field begins.
 */
export function meadow(b: MeshBuilder, c: ModelCtx, w: number, d: number): void {
  const r = new Rand(Math.floor(c.seed * 1e6) + 11), put = (kind: PropKind, x: number, z: number, s = 1, rot = 0) => prop(b, { kind, x, z, rot, s, seed: r.next() }, c.style, 0.02);
  if (desert(c)) {
    for (const [x, z, s] of [[-w * 0.27, -d * 0.2, 1.05], [w * 0.2, -d * 0.24, 0.85], [w * 0.02, d * 0.12, 0.7], [-w * 0.33, d * 0.27, 0.6], [w * 0.34, d * 0.1, 0.75]] as const) put("x_dune", x + r.range(-0.4, 0.4), z + r.range(-0.3, 0.3), s, r.range(-0.3, 0.3));
    const px = w * 0.2, pz = d * 0.33; for (let i = 0; i < 6; i++) tree(b, c, px + r.range(-1.3, 1.3), pz + r.range(-0.7, 0.7), r.range(0.7, 1)); for (let i = 0; i < 4; i++) put("x_camel", -w * 0.1 + i * 0.42, d * 0.36 + (i % 2) * 0.12, 0.9, 1.4);
    return;
  }
  const g = c.style.ground, green = mix(g.grass, g.lawn, 0.5), crop = mix(g.grass, HAY, 0.45), soil = mix(g.dirt, g.grass, 0.35), flip = r.chance(0.5) ? 1 : -1, tx = flip * w * r.range(0.06, 0.14), tz = r.range(-0.08, 0.1) * d, gap = 0.42;
  // The track: straight through, with an arm to the side.
  deck(b, tx, 0.031, 0, 0.34, d - 0.1, TRACK, "gravel"); deck(b, tx - (flip * (w / 2 + flip * tx)) / 2, 0.0305, tz, w / 2 + flip * tx - 0.2, 0.3, TRACK, "gravel");
  const left = -w / 2 + 0.5, right = w / 2 - 0.5, back = -d / 2 + 0.5, front = d / 2 - 0.5;
  const near: [number, number, number, number] = flip > 0 ? [left, back, tx - gap, front] : [tx + gap, back, right, front], far: [number, number, number, number] = flip > 0 ? [tx + gap, back, right, front] : [left, back, tx - gap, front];
  const cut = r.range(-0.1, 0.16) * d, parcels = [[near[0], near[1], near[2], tz - 0.34], [near[0], tz + 0.34, near[2], near[3]], [far[0], far[1], far[2], cut - 0.16], [far[0], cut + 0.16, far[2], far[3]]] as const;
  const jobs = ["crop", "orchard", "hay", "pond", "rows"] as const, first = r.int(0, 4);
  parcels.forEach(([x0, z0, x1, z1], n) => {
    const job = jobs[(first + n * 2) % 5]!, W = x1 - x0, D = z1 - z0, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
    if (job === "crop" || job === "rows") {
      const base = job === "crop" ? crop : soil, step = job === "crop" ? 0.34 : 0.5; deck(b, mx, 0.032, mz, W, D, base, "grass"); b.detail("near");
      for (let x = x0 + step * 0.6; x < x1 - 0.1; x += step) deck(b, x, 0.034, mz, step * 0.42, D - 0.16, job === "crop" ? lighten(base, 0.16) : mix(g.forest, g.lawn, 0.45), "grass"); b.detail("auto");
    } else if (job === "orchard") {
      deck(b, mx, 0.032, mz, W, D, lighten(green, 0.06), "grass"); for (let x = x0 + 0.55; x < x1 - 0.3; x += 0.95) for (let z = z0 + 0.55; z < z1 - 0.3; z += 0.95) r.chance(0.92) ? tree(b, c, x, z, r.range(0.5, 0.62)) : shrub(b, c, x, 0.03, z, 0.12);
    } else if (job === "hay") {
      deck(b, mx, 0.032, mz, W, D, mix(green, HAY, 0.22), "grass"); b.detail("near"); for (let z = z0 + 0.3; z < z1; z += 0.6) deck(b, mx, 0.034, z, W - 0.16, 0.28, mix(green, HAY, 0.32), "grass"); b.detail("auto");
      for (let i = 0; i < 8; i++) { const x = r.range(x0 + 0.4, x1 - 0.4), z = z0 + 0.3 + 0.6 * r.int(0, Math.max(0, Math.floor((D - 0.6) / 0.6))); b.paint(HAY, "plain").push().move(x, 0.15, z).turn(r.range(-0.3, 0.3)).tilt(Math.PI / 2).cyl(0, -0.13, 0, 0.13, 0.26, { seg: 9, capColor: darken(HAY, 0.1) }); b.pop(); }
    } else {
      const pr = Math.min(W, D) * 0.27; b.paint(mix(g.grass, g.sand, 0.4), "grass").cyl(mx, 0.02, mz, pr + 0.16, 0.012, { seg: 22 }); b.paint(mix(c.style.water.shallow, c.style.water.deep, 0.35)).cyl(mx, 0.02, mz, pr, 0.018, { seg: 22 });
      for (let i = 0; i < 9; i++) { const a = r.range(0, 6.3), q = pr + r.range(0.3, 0.9); if (Math.abs(Math.cos(a) * q) < W / 2 - 0.2 && Math.abs(Math.sin(a) * q) < D / 2 - 0.2) r.chance(0.5) ? tree(b, c, mx + Math.cos(a) * q, mz + Math.sin(a) * q, r.range(0.6, 0.9)) : shrub(b, c, mx + Math.cos(a) * q, 0.03, mz + Math.sin(a) * q, 0.14); }
    }
  });
  // Hedges and lone trees between the parcels, and the shed of the tractor.
  const [a, , e] = parcels[2]!; for (let x = a + 0.4; x < e - 0.3; x += r.range(0.75, 1.3)) r.chance(0.35) ? tree(b, c, x, cut, r.range(0.6, 0.85)) : hedge(b, c, x, 0.03, cut, 0.6, 0.16, 0.14);
  const sx = tx + flip * 0.75, sz = tz + 0.1; b.push().move(sx, 0.03, sz); b.paint("#a9654a", "wood").box(0, 0, 0, 0.72, 0.34, 0.5, { foot: 0 }); b.paint("#7d6a5c", "plain").gable(0, 0.34, 0, 0.72, 0.5, 0.2, { axis: "x", over: 0.06, wall: "#a9654a" }); bit(b.paint("#f3ead9"), 0, 0, 0.255, 0.3, 0.26, 0.012); b.pop();
}
