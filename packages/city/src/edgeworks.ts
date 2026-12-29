import { Rand, type Lot } from "@b2b/plan";
import { darken, lighten, mix, type MeshBuilder } from "./mesh";
import type { CityStyle } from "./styles";

/** What companies outside the city look like. Local axes as in `filler`: the front is +z, the lot is `w` wide and `d` deep. */

/** A flat front with lettering in the colour of the company. */
const BRAND = ["#d9573f", "#3d6fa3", "#2f8f83", "#e0a43a", "#8b5fa8", "#5c8a4a"] as const;

/** A truck with a box, its back to the doors. */
export function truck(b: MeshBuilder, x: number, z: number, color: string): void {
  b.paint("#3a3f47", "plain").box(x, 0.02, z, 0.2, 0.06, 0.66, { foot: 0 });
  b.paint("#f4f1e8", "plain").box(x, 0.08, z - 0.09, 0.24, 0.27, 0.48, { foot: 0.05 });
  b.paint(color, "plain").box(x, 0.06, z + 0.26, 0.23, 0.2, 0.15, { foot: 0.05 }).paint("#5d7c92", "plain").box(x, 0.15, z + 0.34, 0.19, 0.08, 0.012, { foot: 0 });
}
/** A round chimney with two rings. */
export function stack(b: MeshBuilder, x: number, z: number, h: number, r: number, wall: string): void {
  b.paint(wall, "brick").cyl(x, 0, z, r, h, { r2: r * 0.72, seg: 10 }); b.paint("#d9573f", "plain").cyl(x, h * 0.86, z, r * 0.8, 0.09, { seg: 10 }).paint("#f4f1e8", "plain").cyl(x, h * 0.93, z, r * 0.78, 0.09, { seg: 10 });
  // A little steam.
  b.paint("#ffffff", "plain").sway(0.7); for (const [k, q] of [[0.1, 0.8], [0.3, 1.15], [0.55, 1.4]] as const) b.ball(x + k * 0.55, h + 0.1 + k, z - k * 0.2, r * q, 6, 4); b.sway(0);
}
/** A round tank with a ladder, a rail and a coloured band. */
export function tank(b: MeshBuilder, x: number, z: number, r: number, h: number, color: string): void {
  b.paint("#e4e2da", "plain").cyl(x, 0, z, r * 1.1, 0.04, { seg: 16 }).paint("#f4f3ee", "metal").cyl(x, 0.04, z, r, h, { seg: 16, cap: false }).paint("#dfe3e2", "metal").cyl(x, h + 0.04, z, r * 1.03, r * 0.2, { r2: 0.05, seg: 16 });
  b.paint(color, "plain").cyl(x, h * 0.66, z, r * 1.015, h * 0.14, { seg: 16, cap: false }); b.paint("#8a9299", "plain").box(x + r * 0.72, 0.04, z + r * 0.72, 0.07, h, 0.03, { foot: 0 });
}
const pipe = (b: MeshBuilder, pts: readonly (readonly [number, number, number])[], r = 0.045): void => { b.paint("#c9ced0", "metal").tube(pts, r, 6); };

/** Returns the height of the roof. */
export function edgeWorks(b: MeshBuilder, r: Rand, st: CityStyle, form: Lot["form"], w: number, d: number): number {
  const brand = r.pick(BRAND), pale = r.pick(["#efeae0", "#e3e6e4", "#ece3d2", "#dfe5e8"]), brick = r.pick(["#b5654a", "#a85a45", "#c27c58"]);
  switch (form) {
    case "works": {
      // A saw-tooth roof with glass on the steep sides, a high end for the machines, and chimneys.
      const old = r.chance(0.55), wall = old ? brick : pale, H = 0.62, n = Math.max(3, Math.round(w / 0.85)), e = w * 0.2, W = w - e, s = W / n, x0 = -w / 2;
      b.paint(wall, old ? "brick" : "metal").box(x0 + W / 2, 0, 0, W, H, d, { open: true }); b.paint(darken(wall, 0.15), "plain").box(x0 + W / 2, 0, 0, W + 0.04, 0.09, d + 0.04, { foot: 0 });
      const k = Math.max(3, Math.round(W / 0.6)); b.paint("#5d7c92", "plain").glow(0.55); for (let i = 0; i < k; i++) if (i !== 1) b.box(x0 + ((i + 0.5) * W) / k, 0.26, d / 2 + 0.012, (W / k) * 0.62, 0.2, 0.014, { foot: 0 });
      b.paint(brand, "plain").box(x0 + (1.5 * W) / k, 0, d / 2 + 0.016, (W / k) * 0.72, 0.44, 0.02, { foot: 0 });
      for (let i = 0; i < n; i++) {
        const a = x0 + i * s, c = a + s, y = H, t = H + 0.36;
        b.paint(r.pick(["#c9ced0", "#bfc6c8"]), "metal").quad([a, y, d / 2 + 0.03], [c, t, d / 2 + 0.03], [c, t, -d / 2 - 0.03], [a, y, -d / 2 - 0.03], [0, 0, s * 2, d]);
        b.paint("#9ccbdc", "glass").glow(0.35).quad([c, y, d / 2], [c, y, -d / 2], [c, t, -d / 2], [c, t, d / 2], [0, 0, d * 2, 1]);
        b.paint(wall, "plain").tri([a, y, d / 2], [c, y, d / 2], [c, t, d / 2]).tri([c, y, -d / 2], [a, y, -d / 2], [c, t, -d / 2]);
      }
      b.paint(lighten(wall, 0.12), old ? "brick" : "metal").box(w / 2 - e / 2, 0, 0, e, 1.35, d * 0.8, { top: { color: "#cfd4d4", layer: "gravel" } }); b.paint(brand, "plain").box(w / 2 - e / 2, 1.08, 0, e + 0.04, 0.16, d * 0.8 + 0.04, { foot: 0 });
      b.paint("#5d7c92", "plain").glow(0.6); for (const y of [0.3, 0.68]) b.box(w / 2 - e / 2, y, d * 0.4 + 0.012, e * 0.6, 0.2, 0.014, { foot: 0 });
      stack(b, w / 2 - e * 0.5 - 0.1, -d * 0.18, r.range(2.1, 2.7), 0.17, old ? brick : "#d8d3c8"); if (r.chance(0.55)) stack(b, w / 2 - e * 0.5 + 0.3 - 0.1, d * 0.1, r.range(1.8, 2.1), 0.14, old ? brick : "#d8d3c8");
      return 1.4;
    }
    case "depot": {
      // One big box with doors for trucks.
      const D = Math.max(1.2, d - 1), z = -d / 2 + D / 2, H = 0.66, k = Math.max(3, Math.floor((w - 0.5) / 0.62)), f = z + D / 2;
      b.paint(pale, "metal").box(0, 0, z, w, H, D, { top: { color: r.pick(["#dfe3e2", "#cfd6d6", mix("#dfe3e2", brand, 0.12)]), layer: "gravel" } }); b.paint(brand, "plain").box(0, H - 0.16, z, w + 0.03, 0.12, D + 0.03, { foot: 0 });
      b.paint("#ffffff", "plain").parapet(0, H, z, w, D, 0.06, 0.05);
      for (let i = 0; i < k; i++) {
        const x = -w / 2 + 0.35 + ((i + 0.5) * (w - 0.7)) / k; b.paint("#6d757c", "plain").box(x, 0, f + 0.012, 0.36, 0.38, 0.03, { foot: 0 }); b.paint("#f4f1e8", "stripes").box(x, 0.05, f + 0.03, 0.27, 0.29, 0.012, { foot: 0 });
        if (r.chance(0.6)) truck(b, x, f + 0.42, r.chance(0.7) ? brand : "#e6e2d8");
      }
      // Light from above, or panels.
      if (r.chance(0.5)) for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) b.paint("#ffffff", "solar").push().move(-w * 0.3 + i * w * 0.3, H + 0.1, z - D * 0.2 + j * D * 0.4).tilt(0.25).quad([-w * 0.12, 0, D * 0.13], [w * 0.12, 0, D * 0.13], [w * 0.12, 0, -D * 0.13], [-w * 0.12, 0, -D * 0.13], [0, 0, 2, 1]).pop();
      else for (let i = 0; i < k; i++) b.paint("#a9d3e6", "plain").glow(0.3).box(-w / 2 + 0.35 + ((i + 0.5) * (w - 0.7)) / k, H, z, 0.12, 0.05, D * 0.7, { foot: 0 });
      return H + 0.1;
    }
    case "tanks": {
      const m = Math.min(w, d);
      if (w < 2) { // Beside a factory: two in a row.
        for (const s of [-1, 1]) tank(b, 0, s * d * 0.24, m * 0.36, 0.85, brand); pipe(b, [[0, 0.95, -d * 0.24], [0, 1.02, 0], [0, 0.95, d * 0.24]]); return 1.1;
      }
      // A small park with a low wall, pipes between the tanks and a pipe rack.
      b.paint("#d3cdc0", "plain").parapet(0, 0, 0, w, d, 0.12, 0.07);
      const n = Math.max(2, Math.round((w * 0.72) / 1.5)), R = Math.min(0.62, (w * 0.72) / n / 2 - 0.08, d * 0.21);
      for (let i = 0; i < n; i++) for (const s of [-1, 1]) if (s < 0 || !r.chance(0.12)) tank(b, -w / 2 + 0.25 + ((i + 0.5) * w * 0.72) / n, s * d * 0.24, R * r.range(0.88, 1), r.range(0.62, 1), brand);
      pipe(b, [[-w / 2 + 0.3, 0.22, 0], [w * 0.28, 0.22, 0], [w * 0.28, 0.5, 0], [w / 2 - 0.35, 0.5, 0]]); pipe(b, [[-w / 2 + 0.3, 0.34, 0.09], [w * 0.24, 0.34, 0.09]], 0.035);
      // The tall part: a column with platforms.
      const X = w / 2 - 0.5; b.paint("#dfe3e2", "metal").cyl(X, 0, -d * 0.2, 0.2, 2, { seg: 12 }).paint("#dfe3e2", "metal").cyl(X, 0, d * 0.2, 0.15, 1.4, { seg: 12 }); b.paint("#e0a43a", "plain"); for (const y of [0.6, 1.2, 1.8]) b.cyl(X, y, -d * 0.2, 0.3, 0.035, { seg: 12 }); for (const y of [0.5, 1]) b.cyl(X, y, d * 0.2, 0.24, 0.035, { seg: 12 });
      pipe(b, [[X, 1.9, -d * 0.2], [X, 1.9, 0], [X, 1.3, d * 0.2]]);
      return 2;
    }
    case "silos": {
      // Four high silos with a lift tower, and a shed.
      const n = 4, R = Math.min(0.42, (w * 0.62) / n / 2), H = 1.75;
      for (let i = 0; i < n; i++) for (const z of [-0.5, 0.5]) { const x = -w / 2 + R + 0.1 + i * R * 2.02; b.paint("#e9e4d6", "metal").cyl(x, 0, -d * 0.2 + z * R * 2, R, H, { seg: 14, cap: false }).paint("#cfc8b6", "metal").cyl(x, H, -d * 0.2 + z * R * 2, R * 1.04, 0.24, { r2: 0.05, seg: 14 }); }
      const x = -w / 2 + n * R * 2.02 + 0.32; b.paint("#d8cfba", "metal").box(x, 0, -d * 0.2, 0.42, H + 0.75, 0.5, { top: { color: brick, layer: "metal" } }); b.paint("#5d7c92", "plain").glow(0.5).box(x, H + 0.42, -d * 0.2 + 0.256, 0.24, 0.16, 0.012, { foot: 0 });
      b.paint("#b9bec0", "plain").box(-w / 2 + n * R, H + 0.34, -d * 0.2, n * R * 2, 0.09, 0.14, { foot: 0 });
      b.paint(r.pick(st.looks.residential.walls), "metal").box(w / 2 - 0.62, 0, d * 0.22, 1.2, 0.5, d * 0.45, { open: true }); b.paint(brick, "metal").gable(w / 2 - 0.62, 0.5, d * 0.22, 1.2, d * 0.45, 0.3, { axis: "z" });
      truck(b, -w * 0.12, d * 0.3, brand);
      return H + 0.8;
    }
    default: return 0;
  }
}
