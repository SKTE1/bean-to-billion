import type { PropKind } from "@b2b/plan";
import { darken, lighten, mix, type MeshBuilder, type P2 } from "../mesh";
import { hullShape } from "../props";
import type { CityStyle } from "./types";

/** New York: red brick and brownstone, limestone towers with shining tops, water tanks on the roofs, yellow cabs. */

const LIME = "#ecdfc6", TRIM = "#f6ecd8", BRICK = "#b9604a", STEEL = "#d5dfe4", GREEN = "#7fb5a0", GOLD = "#e8bb58", DARK = "#3a3f4a", LAMP = "#ffdf9c", YELLOW = "#f5b82e";
const RED = "#c8453a", BLUE = "#33578f";

/** Wooden water tank on legs with a pointed hat. */
function tank(b: MeshBuilder, x: number, y: number, z: number, s: number): void {
  b.paint(DARK, "plain").box(x, y, z, 0.24 * s, 0.17 * s, 0.05 * s, { foot: 0, skip: "bl", open: true }).box(x, y, z, 0.05 * s, 0.17 * s, 0.24 * s, { foot: 0, skip: "bl", open: true });
  b.paint("#c08a5c", "wood").cyl(x, y + 0.17 * s, z, 0.16 * s, 0.29 * s, { seg: 8, cap: false });
  b.paint("#8d614a", "plain").cyl(x, y + 0.45 * s, z, 0.19 * s, 0.15 * s, { r2: 0.004, seg: 8, cap: false });
}

/** Stack of set-back storeys; returns the height reached. */
function tiers(b: MeshBuilder, color: string, layer: "new_york_deco" | "bands", steps: readonly (readonly [w: number, d: number, floors: number])[]): number {
  let y = 0;
  for (const [w, d, n] of steps) {
    b.paint(color, layer).box(0, y, 0, w, n * 0.28, d, { floors: n, bay: 0.5, foot: y ? 0 : 0.1, open: true }); y += n * 0.28;
    b.paint(lighten(color, 0.3), "plain").glow(0.14).box(0, y, 0, w + 0.05, 0.05, d + 0.05, { foot: 0, top: { color: "#d2c6b2", layer: "gravel" } });
  }
  return y + 0.05;
}
const ring = (r: number, n: number, turn = 0): P2[] => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + turn; return [Math.cos(a) * r, Math.sin(a) * r]; });
function mast(b: MeshBuilder, y: number, h: number): void { b.paint(STEEL, "plain").glow(0.4).cyl(0, y, 0, 0.05, h, { r2: 0.012, seg: 6 }); b.paint("#ff5b45", "plain").glow(1).box(0, y + h, 0, 0.07, 0.07, 0.07, { foot: 0 }); }

/** Bridge towers beside a flat road along x: cables, or a web of steel. */
function bridge(b: MeshBuilder, at: number, color: string, h: number, reach: number, cables: boolean): void {
  const Z = 0.82, dark = darken(color, 0.12);
  for (const s of [-1, 1]) {
    b.paint("#d8cbb4", "stone").box(s * at, -0.4, 0, 0.7, 0.42, 2.2); b.paint(color, "plain").glow(0.18);
    for (const z of [-Z, Z]) b.box(s * at, 0, z, 0.24, h, 0.2, { taper: 0.75, foot: 0 });
    for (const y of [0.42, 0.72, 0.98]) b.box(s * at, h * y - 0.1, 0, 0.18, 0.12, Z * 2, { foot: 0 });
    b.beam([s * at, h * 0.45, -Z], [s * at, h * 0.7, Z], 0.05).beam([s * at, h * 0.45, Z], [s * at, h * 0.7, -Z], 0.05);
    b.paint(LAMP, "plain").glow(1); for (const z of [-Z, Z]) b.box(s * at, h, z, 0.1, 0.12, 0.1, { foot: 0 });
  }
  const y = (x: number) => { const a = Math.abs(x); return a < at ? 0.55 + (h - 0.6) * (a / at) ** 2 : Math.max(0.3, h - (h - 0.3) * ((a - at) / (reach - at)) ** (cables ? 0.9 : 0.6)); };
  const n = 28;
  for (const z of [-Z, Z]) for (let i = 0; i < n; i++) {
    const x0 = -reach + (2 * reach * i) / n, x1 = -reach + (2 * reach * (i + 1)) / n;
    b.paint(color, "plain").glow(0.25).beam([x0, y(x0), z], [x1, y(x1), z], cables ? 0.05 : 0.08);
    b.paint(dark, "plain").beam([x0, 0.3, z], [x1, 0.3, z], 0.07).beam([x1, 0.28, z], [x1, y(x1) + 0.001, z], cables ? 0.018 : 0.045);
    if (!cables) b.beam([x0, i % 2 ? 0.3 : y(x0), z], [x1, i % 2 ? y(x1) : 0.3, z], 0.04);
    if (i % 2) b.paint("#ffe9b0", "plain").glow(1).box(x1, y(x1) + 0.02, z, 0.05, 0.05, 0.05, { foot: 0 });
  }
}

/** Soft crown of leaves in few triangles: this city has two thousand trees. */
function crown(b: MeshBuilder, x: number, y: number, z: number, r: number): void {
  const at = (a: number): P2 => [Math.cos(a) * r, Math.sin(a) * r * 0.86], c = LEAVES;
  b.paint(mix(c[0], c[1], 0.15), "leaf").sway(0.8).lathe(x, y, z, [at(-1.2), at(-0.1)], 7); b.paint(mix(c[0], c[1], 0.55), "leaf").sway(0.8).lathe(x, y, z, [at(-0.1), at(0.8)], 7); b.paint(c[1], "leaf").sway(0.8).cyl(x, y + Math.sin(0.8) * r * 0.86, z, Math.cos(0.8) * r, r * 0.24, { r2: 0.004, seg: 7, cap: false });
}
const LEAVES: [string, string] = ["#4d8748", "#98c45e"];

const PROPS: Partial<Record<PropKind, (b: MeshBuilder, p: { s: number; seed: number }) => void>> = {
  tree: (b, { s, seed }) => {
    const h = 0.62 * s; b.paint("#8a6446", "plain").cyl(0, 0, 0, 0.045 * s, h * 0.7, { seg: 4, cap: false });
    crown(b, 0, h, 0, 0.37 * s); if (seed > 0.5) crown(b, 0.17 * s, h - 0.12 * s, 0.13 * s, 0.24 * s);
  },
  // ── Towers known by their tops ──
  /** Slender deco needle with shining steel arcs. */
  x_deco: (b, p) => {
    b.scale(p.s); let y = tiers(b, "#dfe0dc", "new_york_deco", [[2.5, 2.5, 5], [2, 2, 5], [1.5, 1.5, 21]]);
    for (let k = 0; k < 5; k++) {
      const w = 1.4 - k * 0.24, h = 0.42;
      b.paint(STEEL, "metal").glow(0.35).box(0, y, 0, w, h, w, { taper: 0.84, foot: 0 });
      b.paint(LAMP, "plain").glow(1);
      for (const q of [-0.28, 0, 0.28]) b.tri([(q - 0.1) * w, y + 0.05, w / 2 + 0.01], [(q + 0.1) * w, y + 0.05, w / 2 + 0.01], [q * w * 0.95, y + 0.33, w * 0.45 + 0.01]).tri([w / 2 + 0.01, y + 0.05, (q + 0.1) * w], [w / 2 + 0.01, y + 0.05, (q - 0.1) * w], [w * 0.45 + 0.01, y + 0.33, q * w * 0.95]);
      y += h;
    }
    b.paint(STEEL, "plain").glow(0.6).cyl(0, y - 0.04, 0, 0.17, 1.7, { r2: 0.008, seg: 8, cap: false });
  },
  /** Limestone with a green copper pyramid. */
  x_deco2: (b, p) => {
    b.scale(p.s); const y = tiers(b, LIME, "new_york_deco", [[2.5, 2.5, 6], [2, 2, 4], [1.5, 1.5, 11], [1.2, 1.2, 2]]);
    b.paint(GREEN, "metal").glow(0.28).hip(0, y, 0, 1.2, 1.2, 1.25, { over: 0.02 }); b.paint(GOLD, "plain").glow(0.9).box(0, y + 1.1, 0, 0.16, 0.36, 0.16, { taper: 0.3, foot: 0 });
    for (const [x, z] of [[0.8, 0.8], [-0.8, 0.8], [0.8, -0.8]] as const) b.paint(GREEN, "metal").hip(x, 2.9, z, 0.3, 0.3, 0.4, { over: 0 });
  },
  /** Brick shaft with a lantern of light. */
  x_crown: (b, p) => {
    b.scale(p.s); const y = tiers(b, "#d9a37c", "new_york_deco", [[2.5, 2.4, 6], [1.9, 1.8, 16], [1.5, 1.4, 5]]);
    b.paint(LAMP, "plain").glow(1).box(0, y, 0, 0.9, 0.6, 0.86, { foot: 0 }); b.paint(TRIM, "plain").glow(0.5);
    for (const x of [-0.45, 0, 0.45]) for (const z of [-0.43, 0.43]) b.box(x, y, z, 0.13, 0.66, 0.13, { foot: 0 });
    for (const x of [-0.45, 0.45]) b.box(x, y, 0, 0.13, 0.66, 0.13, { foot: 0 });
    b.paint(GOLD, "metal").glow(0.5).hip(0, y + 0.66, 0, 1, 0.96, 0.6); mast(b, y + 1.2, 0.7);
  },
  /** White tower whose top is cut at a slant. */
  x_slant: (b, p) => {
    b.scale(p.s); const y = tiers(b, "#eef0ec", "bands", [[2.5, 2.5, 2], [1.9, 1.9, 24]]), w = 0.95;
    b.paint(STEEL, "solar").glow(0.25).quad([-w, y, w], [w, y, w], [w, y + 1.7, -w], [-w, y + 1.7, -w], [0, 0, 3, 3]);
    b.paint("#eef0ec", "plain").glow(0.2).tri([w, y, w], [w, y, -w], [w, y + 1.7, -w]).tri([-w, y, -w], [-w, y, w], [-w, y + 1.7, -w]).quad([w, y, -w], [-w, y, -w], [-w, y + 1.7, -w], [w, y + 1.7, -w]);
  },
  /** One of the very thin ones along the park. */
  x_pencil: (b, p) => {
    b.scale(p.s); const n = 36 + Math.floor(p.seed * 7), h = n * 0.29, deco = p.seed > 0.5;
    b.paint(LIME, "shopfront").box(0, 0, 0, 2.3, 0.4, 2.3, { floors: 1, bay: 0.6 });
    b.paint(deco ? "#e2d4b8" : "#f0f1ee", deco ? "new_york_deco" : "grid").box(0, 0.4, 0, 1.02, h, 1.02, { floors: n, bay: 0.34, foot: 0 });
    b.paint(LAMP, "plain").glow(0.9).box(0, 0.4 + h, 0, 0.9, 0.14, 0.9, { foot: 0 }); b.paint(TRIM, "plain").box(0, 0.54 + h, 0, 1.02, 0.12, 1.02, { foot: 0, taper: 0.7 });
  },
  /** New glass towers by the river: tapering, with a slanting top. */
  x_yard: (b, p) => {
    b.scale(p.s); const n = 20 + Math.floor(p.seed * 9), h = n * 0.29, X = 0.72, Z = 0.648;
    b.paint(STEEL, "shopfront").box(0, 0, 0, 2.5, 0.42, 2.5, { floors: 1, bay: 0.6 });
    b.paint("#dbe9ee", p.seed > 0.5 ? "glass" : "glass_dark").box(0, 0.42, 0, 2, h, 1.8, { floors: n, bay: 0.5, taper: 0.72, foot: 0, open: true });
    b.push().move(0, 0.42 + h, 0).paint("#dbe9ee", "glass").glow(0.4);
    b.quad([-X, 0, Z], [X, 0, Z], [X, 0.35, -Z], [-X, 1.1, -Z], [0, 0, 3, 3]).tri([X, 0, Z], [X, 0, -Z], [X, 0.35, -Z]).tri([-X, 0, -Z], [-X, 0, Z], [-X, 1.1, -Z]).quad([X, 0, -Z], [-X, 0, -Z], [-X, 1.1, -Z], [X, 0.35, -Z], [0, 0, 3, 3]).pop();
  },
  /** Tall glass tower of eight long triangles with a mast: the head of the lower skyline. */
  x_spike: (b, p) => {
    b.scale(p.s); const H = 10.6, A = 1.05, B = 1.02;
    b.paint("#e6f0f2", "glass").box(0, 0, 0, 2.1, 1, 2.1, { floors: 3, bay: 0.4, open: true });
    const lo: P2[] = [[-A, A], [A, A], [A, -A], [-A, -A]], hi: P2[] = [[-B, 0], [0, B], [B, 0], [0, -B]];
    for (let i = 0; i < 4; i++) {
      const a = lo[i]!, c = lo[(i + 1) % 4]!, t = hi[(i + 1) % 4]!, u = hi[(i + 2) % 4]!;
      b.paint("#d6ebf3", "glass").tri([a[0], 1, a[1]], [c[0], 1, c[1]], [t[0], H, t[1]], [0, 0, 5, 0, 2.5, 34]);
      b.paint("#a9cede", "glass").tri([c[0], 1, c[1]], [u[0], H, u[1]], [t[0], H, t[1]], [2.5, 0, 5, 34, 0, 34]);
    }
    b.paint(TRIM, "plain").glow(0.8).prism(hi, H, H + 0.14, { foot: 0 }); b.paint(STEEL, "plain").glow(0.5).cyl(0, H + 0.14, 0, 0.34, 0.12, { seg: 12 }); mast(b, H + 0.2, 2.4);
  },
  /** The wedge between the slanting avenue and the straight one. */
  x_flatiron: (b) => {
    const o = (e: number): P2[] => [[-0.95 - e, -1.35 - e], [0.95 + e, -1.35 - e], [0.2 + e, 1.42 + e], [-0.12 - e, 1.5 + e], [-0.5 - e, 1.2]];
    b.paint(LIME, "shopfront").prism(o(0), 0, 0.42, { floors: 1, bay: 0.5 }); b.paint("#e6d2b0", "new_york_brick").prism(o(0), 0.42, 3.9, { floors: 12, bay: 0.4, foot: 0 });
    b.paint(TRIM, "plain").glow(0.1).prism(o(0.04), 0.42, 0.5, { foot: 0 }).prism(o(0.04), 1.55, 1.62, { foot: 0 }).prism(o(0.13), 3.9, 4.06, { foot: 0, top: { color: "#cfc2ab", layer: "gravel" } }); tank(b, 0.2, 4.06, -0.7, 1.1);
  },
  // ── Sights ──
  /** Railway palace with three tall windows and a clock on top. */
  x_station: (b) => {
    b.paint(LIME, "stone").box(0, 0, 0, 4.6, 0.16, 3); b.paint(LIME, "stone").glow(0.1).box(0, 0.16, -0.2, 4.3, 1.5, 2.2);
    for (const x of [-1.2, 0, 1.2]) {
      b.paint("#ffd890", "plain").glow(0.9).box(x, 0.2, 0.905, 0.76, 0.85, 0.02, { foot: 0 }); b.push().move(x, 1.05, 0.9).tilt(Math.PI / 2).cyl(0, 0, 0, 0.38, 0.015, { seg: 14 }).pop();
      b.paint(DARK, "plain").box(x - 0.13, 0.2, 0.925, 0.03, 1.1, 0.02, { foot: 0 }).box(x + 0.13, 0.2, 0.925, 0.03, 1.1, 0.02, { foot: 0 });
    }
    b.paint(TRIM, "plain").glow(0.12); for (const x of [-1.95, -1.68, -0.72, -0.5, 0.5, 0.72, 1.68, 1.95]) b.cyl(x, 0.16, 1.02, 0.085, 1.36, { seg: 8, cap: false });
    b.box(0, 1.52, 0.02, 4.5, 0.2, 2.5, { foot: 0 }); b.paint(GREEN, "metal").hip(0, 1.72, -0.2, 4.1, 2, 0.5);
    b.paint(TRIM, "stone").glow(0.2).box(0, 1.72, 1, 1.1, 0.34, 0.24, { foot: 0 }); b.paint(LAMP, "plain").glow(1).push().move(0, 2.02, 1.1).tilt(Math.PI / 2).cyl(0, 0, 0, 0.19, 0.06, { seg: 14 }).pop();
    b.paint(GOLD, "plain").glow(0.3).tri([-0.45, 2.06, 1.05], [-0.18, 2.06, 1.05], [-0.18, 2.3, 1.05]).tri([0.18, 2.06, 1.05], [0.45, 2.06, 1.05], [0.18, 2.3, 1.05]);
  },
  /** White marble arch at the head of a green square. */
  x_arch: (b) => {
    b.paint("#eadfc8", "paving").cyl(0, 0.03, 0, 1.5, 0.03, { seg: 24 }); b.paint("#f4ead6", "stone").glow(0.35).archway(0, 0.06, -0.3, 1.7, 1.75, 0.6, 0.8, 0.8, 10);
    b.paint(TRIM, "plain").glow(0.35).box(0, 1.8, -0.3, 1.9, 0.12, 0.76, { foot: 0 }).box(0, 1.32, -0.3, 1.76, 0.06, 0.66, { foot: 0, skip: "b" });
  },
  /** Round brick fort in the park at the point. */
  x_fort: (b) => {
    b.paint("#c98f6e", "brick").cyl(0, 0, 0, 1.4, 0.55, { seg: 20, capColor: "#e4d6bd" }); b.paint("#a9c777", "grass").cyl(0, 0.55, 0, 0.85, 0.02, { seg: 16 }); b.paint(TRIM, "plain").cyl(0, 0.5, 0, 1.45, 0.09, { seg: 20, cap: false });
    b.paint("#efe9dc", "plain").box(0, 0.55, 0, 0.03, 1.2, 0.03, { foot: 0 });
    for (const [i, c] of [RED, TRIM, BLUE].entries()) b.paint(c, "plain").sway(0.5).quad([0.02, 1.35 + i * 0.12, 0], [0.55, 1.32 + i * 0.12, 0.05], [0.55, 1.44 + i * 0.12, 0.05], [0.02, 1.47 + i * 0.12, 0]);
  },
  /** White museum that winds upwards. */
  x_spiral: (b) => {
    b.paint("#f3ecdf", "plain").box(0, 0, 0, 3.1, 0.5, 2.9); b.paint("#c9d6da", "bands").box(-1, 0.5, -0.8, 1, 1.7, 1, { floors: 5, bay: 0.4 });
    for (let k = 0; k < 4; k++) { const r = 0.82 + k * 0.12, y = 0.5 + k * 0.36; b.paint("#5b6470", "plain").glow(0.8).cyl(0.35, y, 0.3, r - 0.08, 0.1, { seg: 22, cap: false }); b.paint("#f7f0e3", "plain").glow(0.12).cyl(0.35, y + 0.09, 0.3, r, 0.27, { r2: r + 0.06, seg: 22 }); }
    b.paint("#bfe0ea", "glass").glow(0.7).dome(0.35, 1.94, 0.3, 0.6, 0.24, 14, 3);
  },
  /** Open steel globe over a round pool. */
  x_globe: (b) => {
    b.paint("#eadfc8", "plain").cyl(0, 0, 0, 1.7, 0.12, { seg: 24, capColor: "#7fd0dc" }); b.paint(STEEL, "plain").glow(0.4).cyl(0, 0.1, 0, 0.22, 0.6, { r2: 0.08, seg: 8 });
    b.push().move(0, 1.72, 0).tilt(0.3, 0.3);
    const loop = (f: (c: number, s: number) => readonly [number, number, number]) => b.tube(Array.from({ length: 21 }, (_, i) => f(Math.cos((i / 20) * Math.PI * 2), Math.sin((i / 20) * Math.PI * 2))), 0.028, 4);
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI; loop((c, s) => [c * Math.cos(a), s, c * Math.sin(a)]); }
    for (const h of [-0.5, 0, 0.5]) { const r = Math.sqrt(1 - h * h); loop((c, s) => [c * r, h, s * r]); }
    b.paint("#9fc3cc", "plain").glow(0.3).ball(0.3, 0.25, 0.4, 0.55, 8, 5).ball(-0.3, -0.3, 0.45, 0.4, 7, 5).pop();
  },
  /** Baseball ground with a horseshoe of blue seats. */
  x_ballpark: (b) => {
    b.paint("#8cc06a", "grass").cyl(0, 0.02, 0, 2.5, 0.05, { seg: 24 });
    b.push().move(-0.5, 0.075, -0.9).turn(Math.PI / 4).paint("#d3a273", "sand").box(0, 0, 0, 1.5, 0.01, 1.5, { foot: 0 }).paint("#8cc06a", "grass").box(0, 0.015, 0, 0.95, 0.01, 0.95, { foot: 0 }).pop();
    const n = 14, P = (i: number, r: number, y: number) => { const a = Math.PI * 0.86 + (i / n) * Math.PI * 1.25; return [Math.cos(a) * r, y, Math.sin(a) * r * 1.12] as const; };
    for (let i = 0; i < n; i++) {
      b.paint(i % 2 ? BLUE : "#4a74ad", "plain").quad(P(i + 1, 2.4, 0.15), P(i, 2.4, 0.15), P(i, 3, 0.95), P(i + 1, 3, 0.95)); b.paint(TRIM, "arcade").quad(P(i + 1, 3.05, 0), P(i, 3.05, 0), P(i, 3.05, 1), P(i + 1, 3.05, 1), [0, 0, 2, 1]).quad(P(i, 3.05, 0), P(i + 1, 3.05, 0), P(i + 1, 3.05, 1), P(i, 3.05, 1), [0, 0, 2, 1]);
      b.paint(TRIM, "plain").quad(P(i, 3.08, 1.05), P(i + 1, 3.08, 1.05), P(i + 1, 2.6, 1.2), P(i, 2.6, 1.2)).quad(P(i + 1, 3.08, 1.05), P(i, 3.08, 1.05), P(i, 2.6, 1.2), P(i + 1, 2.6, 1.2));
    }
    for (const i of [1, 5, 9, 13]) { const [x, , z] = P(i, 3, 0); b.paint(DARK, "plain").box(x, 1, z, 0.05, 1, 0.05, { foot: 0 }); b.paint("#fff6d8", "plain").glow(1).box(x, 1.9, z, 0.5, 0.22, 0.08, { foot: 0 }); }
  },
  /** Two still square basins with falling water. */
  x_pools: (b) => {
    for (const s of [-1, 1]) {
      b.push().move(s * 1.35, 0, -s * 0.2); b.paint("#5b6068", "plain").box(0, 0, 0, 1.9, 0.12, 1.9, { foot: 0 }); b.paint("#cdeef2", "plain").glow(0.55).box(0, 0.115, 0, 1.68, 0.015, 1.68, { foot: 0 });
      b.paint("#4f9fb8", "plain").glow(0.25).box(0, 0.125, 0, 1.4, 0.015, 1.4, { foot: 0 }); b.paint("#2b4b62", "plain").box(0, 0.135, 0, 0.55, 0.015, 0.55, { foot: 0 }); b.pop();
    }
  },
  // ── The square of lights ──
  /** Red steps to sit on. */
  x_steps: (b, p) => { b.scale(p.s); for (let k = 0; k < 6; k++) b.paint(k % 2 ? "#e0453c" : "#f0604f", "plain").glow(0.75).box(0, 0, -0.7 + k * 0.13, 1.7, 0.1 + (5 - k) * 0.11, 0.24 + k * 0.26, { foot: 0 }); },
  x_screens: (b, p) => {
    b.scale(p.s); const n = 9 + Math.floor(p.seed * 7), h = n * 0.28, q = Math.floor(p.seed * 3);
    b.paint("#cfd6da", "shopfront").box(0, 0, 0, 2.4, 0.42, 2.4, { floors: 1, bay: 0.6 }); b.paint("#aebdc8", "glass_dark").box(0, 0.42, 0, 2.2, h, 2.2, { floors: n, bay: 0.5, foot: 0 });
    b.paint("#ffffff", "new_york_lights").box(-0.1, 0.55, 1.14, 1.7, 1.7 + q * 0.3, 0.1, { floors: 1, bay: 1.7, foot: 0 }).box(1.14, 0.7, -0.1, 0.1, 1.5 + (2 - q) * 0.4, 1.7, { floors: 1, bay: 1.7, foot: 0 }).box(1.0, 1 + q * 0.4, 1.0, 0.46, 1.5, 0.46, { floors: 3, bay: 0.46, foot: 0 });
    b.paint(["#ff5d8f", "#35c4f0", "#ffd23f"][q]!, "plain").glow(1).box(0, 0.42 + h, 0, 2.24, 0.1, 2.24, { foot: 0 }); b.paint(DARK, "plain").box(0, 0.52 + h, 0, 1, 0.3, 1, { foot: 0 }); if (q) mast(b, 0.8 + h, 1);
  },
  /** Garden on an old railway viaduct, runs along z. */
  x_highline: (b) => {
    b.paint("#6f7f78", "plain").box(0, 0.62, 0, 0.86, 0.1, 3, { foot: 0, top: { color: "#d8cbb4", layer: "wood" } }); for (const z of [-1, 0.5]) for (const x of [-0.34, 0.34]) b.box(x, 0, z, 0.08, 0.62, 0.08); for (const x of [-0.42, 0.42]) b.box(x, 0.72, 0, 0.02, 0.1, 3, { foot: 0 });
    b.paint("#8fbf64", "leaf").box(-0.24, 0.72, 0, 0.26, 0.08, 2.9, { foot: 0 }); b.paint("#74a854", "leaf"); for (const z of [-1.1, -0.2, 0.9]) b.ball(-0.24, 0.9, z, 0.18, 6, 4);
    b.paint("#d98bb0", "leaf").ball(-0.2, 0.84, 0.4, 0.11, 5, 3); b.paint(LAMP, "plain").glow(1).box(0.3, 0.73, 0.8, 0.05, 0.05, 1, { foot: 0 });
  },
  // ── Water front ──
  x_pier: (b, p) => {
    b.scale(p.s, 1, p.s); const k = Math.floor(p.seed * 4);
    b.paint("#b99872", "wood").box(0, -0.12, 1.3, 1.5, 0.2, 4.6, { foot: 0 }); b.paint("#7a5f48", "plain"); for (const z of [0, 1.4, 2.8]) for (const x of [-0.72, 0.72]) b.box(x, -0.3, z, 0.1, 0.4, 0.1, { foot: 0 });
    if (k === 0) { b.paint("#a9c777", "grass").box(0, 0.08, 1.4, 1.1, 0.04, 3.8, { foot: 0 }); for (const z of [0.2, 1.4, 2.6]) b.paint("#6b9f50", "leaf").ball(0.2, 0.42, z, 0.27, 6, 5); return; }
    b.paint([TRIM, "#8fb3c4", BRICK, "#7fa58e"][k]!, "win_wide").box(0, 0.08, 1.1, 1.2, 0.46, 3.4, { floors: 1, bay: 0.5, open: true }); b.paint(["#d9d2c4", "#c9d6da", "#8d8a88", "#e9dfcb"][k]!, "metal").gable(0, 0.54, 1.1, 1.2, 3.4, 0.24, { axis: "z", wall: TRIM });
    b.paint(LAMP, "plain").glow(0.9).box(0, 0.12, 2.81, 0.6, 0.3, 0.02, { foot: 0 });
  },
  /** Little park on concrete tulips in the river. */
  x_tulip: (b) => {
    for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
      const x = (i - 2) * 0.62, z = 0.6 + j * 0.62, h = 0.35 + 0.28 * Math.sin(i * 1.3 + j * 0.9) + (j > 2 ? 0.15 : 0);
      b.paint("#e6dfd2", "plain").glow(0.15).cyl(x, -0.2, z, 0.09, h + 0.1, { r2: 0.36, seg: 7, capColor: "#9cc873" }); if ((i * 3 + j) % 4 === 0) b.paint("#6b9f50", "leaf").ball(x, h + 0.14, z, 0.24, 6, 4);
    }
    b.paint("#c9b795", "wood").box(-0.7, 0, 0, 0.34, 0.1, 1.2, { foot: 0 });
  },
  /** The grey museum ship. */
  x_carrier: (b, p) => {
    b.scale(p.s).move(0, 0, 2.2); hullShape(b, 6.4, 1.2, 0.62, "#8f9ba5", "#5b6570"); b.paint("#7b8790", "plain").box(0, 0.6, 0, 1.5, 0.08, 6, { foot: 0 }); b.paint(TRIM, "plain").box(-0.1, 0.685, 0, 0.05, 0.005, 5.4, { foot: 0 });
    b.paint("#a7b2ba", "bands").box(0.55, 0.68, 0.2, 0.34, 0.6, 1.1, { floors: 2, bay: 0.3 }); b.paint("#a7b2ba", "plain").box(0.55, 1.28, 0.2, 0.05, 0.6, 0.05);
    for (let i = 0; i < 5; i++) { b.push().move(-0.35, 0.72, -2.2 + i * 0.95).turn(0.5); b.paint(i % 2 ? "#e9ecec" : BLUE, "plain").box(0, 0, 0, 0.09, 0.09, 0.5, { foot: 0 }).box(0, 0.04, 0, 0.5, 0.025, 0.16, { foot: 0 }).box(0, 0.06, -0.2, 0.03, 0.14, 0.1, { foot: 0 }); b.pop(); }
  },
  x_steel: (b) => bridge(b, 4.2, "#6f94ad", 3.4, 8.2, true),
  x_truss: (b) => bridge(b, 4, "#b98a6b", 2.5, 8.6, false),
  x_lighthouse: (b) => { b.paint("#e9e2d4", "stone").cyl(0, 0, 0, 0.2, 1.1, { r2: 0.14, seg: 8 }); b.paint(LAMP, "plain").glow(1).cyl(0, 1.1, 0, 0.1, 0.16, { seg: 8 }); b.paint(RED, "plain").cyl(0, 1.26, 0, 0.16, 0.14, { r2: 0.01, seg: 8 }); },
  /** The big orange ferry. */
  x_ferry: (b) => {
    hullShape(b, 3, 0.95, 0.3, "#f08a3c", "#33475f"); b.paint("#f59a48", "bands").box(0, 0.3, 0, 0.8, 0.5, 2.2, { floors: 2, bay: 0.32 }); b.paint(TRIM, "plain").box(0, 0.8, 0, 0.88, 0.04, 2.3, { foot: 0 });
    b.paint("#f59a48", "bands"); for (const z of [-0.7, 0.7]) b.box(0, 0.84, z, 0.44, 0.18, 0.34, { floors: 1, bay: 0.2 }); b.paint(BLUE, "plain").cyl(0, 0.84, 0, 0.12, 0.34, { seg: 8 });
  },
  x_water_taxi: (b) => {
    hullShape(b, 1.3, 0.42, 0.18, YELLOW, DARK); b.paint("#fff3d0", "bands").box(0, 0.18, -0.08, 0.3, 0.2, 0.7, { floors: 1, bay: 0.2 }); b.paint(YELLOW, "plain").box(0, 0.38, -0.08, 0.34, 0.03, 0.76, { foot: 0 });
    for (let i = 0; i < 3; i++) b.paint(DARK, "plain").box(0.212, 0.09, -0.3 + i * 0.22, 0.006, 0.05, 0.1, { foot: 0 });
  },
  // ── Park and street ──
  x_castle: (b) => {
    b.paint("#b7ad9c", "stone").lathe(0, -0.05, 0, [[1.5, 0], [1.2, 0.25], [0.9, 0.34], [0.001, 0.36]], 9); b.paint("#d3c7b2", "stone").glow(0.15).box(0, 0.3, 0, 1, 0.55, 0.7).box(0.45, 0.3, -0.2, 0.36, 1.15, 0.36);
    for (const z of [0.3, -0.3]) { b.paint("#d3c7b2", "stone").glow(0.15).cyl(-0.45, 0.3, z, 0.17, 0.8, { seg: 8 }); b.paint("#8a6f63", "slate").cyl(-0.45, 1.1, z, 0.2, 0.36, { r2: 0.01, seg: 8 }); }
    b.paint(LAMP, "plain").glow(0.9).box(0.1, 0.42, 0.355, 0.14, 0.24, 0.01, { foot: 0 }).box(0.45, 1.1, -0.015, 0.1, 0.18, 0.01, { foot: 0 });
  },
  x_carousel: (b) => {
    b.paint("#eadfc8", "plain").cyl(0, 0, 0, 0.85, 0.08, { seg: 12 }); b.paint(LAMP, "plain").glow(0.7).cyl(0, 0.08, 0, 0.3, 0.5, { seg: 10 }); b.paint(TRIM, "plain"); for (const [x, z] of ring(0.7, 8)) b.box(x, 0.08, z, 0.04, 0.5, 0.04, { foot: 0 });
    for (const [i, [x, z]] of ring(0.52, 6, 0.3).entries()) b.paint([RED, TRIM, YELLOW][i % 3]!, "plain").box(x, 0.2, z, 0.1, 0.16, 0.2, { foot: 0 });
    b.paint(RED, "stripes").glow(0.15).cyl(0, 0.56, 0, 0.92, 0.42, { r2: 0.02, seg: 16, bays: 8, cap: false }); b.paint(GOLD, "plain").glow(0.8).ball(0, 1, 0, 0.07, 6, 4);
  },
  x_hotdog: (b) => { b.paint(STEEL, "metal").box(0, 0.07, 0, 0.36, 0.17, 0.2, { foot: 0 }); b.paint(DARK, "plain").box(0, 0, 0, 0.26, 0.07, 0.22, { foot: 0 }).box(0, 0.24, 0, 0.02, 0.2, 0.02, { foot: 0 }); b.paint(YELLOW, "stripes").cyl(0, 0.4, 0, 0.27, 0.12, { r2: 0.01, seg: 8, bays: 4 }); },
  /** Orange and white chimney with steam. */
  x_steam: (b) => { for (let i = 0; i < 3; i++) b.paint(i % 2 ? TRIM : "#f0793a", "plain").cyl(0, i * 0.12, 0, 0.05, 0.12, { seg: 6 }); b.paint("#f4f1ea", "leaf").glow(0.12).sway(1).ball(0.03, 0.46, 0, 0.08, 5, 4).ball(0.09, 0.62, -0.03, 0.11, 5, 4); },
};

const BRICKS = ["#b9604a", "#a9533f", "#c9785a", "#9c4f42", "#d59a72", "#c46a4c", "#e2c49a", "#b56b56"];

export const new_york: CityStyle = {
  looks: {
    old_town: { walls: [...BRICKS, "#ead9ba"], windows: ["new_york_escape", "new_york_escape", "new_york_brick"], ground: ["shopfront", "shopfront", "doors"], roof: { flat: 9, terrace: 1 } },
    shopping: { walls: ["#e9d9ba", "#c9785a", "#d9a878", "#b9604a", "#f0e4cb", "#cbb391"], windows: ["new_york_brick", "new_york_deco", "new_york_escape"], ground: ["shopfront"], roof: { flat: 9, terrace: 1 } },
    business: { walls: ["#ecdfc6", "#d8c29c", "#c98a68", "#dfe0da", "#b9654d"], windows: ["new_york_deco", "new_york_brick", "grid"], ground: ["shopfront", "arcade"], roof: { flat: 8, terrace: 1 } },
    university: { walls: ["#c9785a", "#b9604a", "#ecdcbc", "#d9b48a", "#a9533f", "#e6cfa6"], windows: ["new_york_brick", "new_york_brick", "new_york_escape"], ground: ["doors", "shopfront"], roof: { flat: 8, mansard: 1 } },
    residential: { walls: ["#9a5f4b", "#8a5443", "#b07358", "#a9533f", "#c08a68", "#7f5144", "#d9bd97", "#b9604a"], windows: ["new_york_brownstone", "new_york_brownstone", "new_york_brick"], ground: ["new_york_stoop"], roof: { flat: 9, mansard: 1 } },
  },
  roofs: ["#76716f", "#8a7468", "#6f8f86", "#7d6a62"], roofLayer: "slate",
  flats: ["#a5968a", "#8f8782", "#b39d89", "#96827a", "#a89c90"],
  towers: { layers: ["new_york_deco", "new_york_deco", "new_york_deco", "glass", "glass_dark", "bands", "grid"], walls: ["#efe2c8", "#e3cda6", "#d3a27e", "#e6ebea", "#cfdde2", "#c98468"], crowns: ["#f6ecd8", "#e2c78f", "#a9cbbd", "#dfe6e8"] },
  trim: "#efe2ca",
  accents: [RED, "#2f6d5f", "#e2a53a", BLUE, "#8b3f4c"],
  ground: { asphalt: "#77767d", paving: "#cfc8bd", plaza: "#e5d9c4", cobble: "#b9ada0", lawn: "#9cc46c", grass: "#8bbb62", forest: "#74a659", sand: "#ead7ae", dirt: "#c9aa82", dock: "#b9ab98", quay: "#d8ccba", line: "#f8dc8a" },
  leaves: { tree: LEAVES, tree2: ["#86963c", "#d5c258"], cypress: ["#2f6547", "#5f9463"], palm: ["#4d8a4a", "#a0c667"], pine: ["#3c7550", "#7fb06a"], bush: ["#5d9450", "#a6cb6e"] },
  water: { deep: "#2c7fb4", shallow: "#74c3d8" },
  sun: "#ffefd0",
  sky: "#cbe4f2",
  touch: (b, lot, { w, d, h }, r) => {
    const m = Math.min(w, d);
    if (lot.form === "tower") {
      const k = r.next();
      if (k < 0.3) { b.paint(GREEN, "metal").glow(0.3).hip(0, h + 0.12, 0, m * 0.38, m * 0.38, m * 0.42, { over: 0 }); b.paint(GOLD, "plain").glow(0.9).box(0, h + m * 0.4, 0, 0.07, 0.4, 0.07, { foot: 0 }); }
      else if (k < 0.52) { b.paint(LAMP, "plain").glow(1).box(0, h + 0.1, 0, m * 0.36, 0.2, m * 0.36, { foot: 0 }); b.paint(TRIM, "plain").glow(0.4).box(0, h + 0.3, 0, m * 0.4, 0.3, m * 0.4, { taper: 0.4, foot: 0 }); b.paint(STEEL, "plain").glow(0.3).box(0, h + 0.6, 0, 0.05, 0.9, 0.05, { foot: 0 }); }
      else if (k < 0.8) tank(b, m * 0.1, h + 0.02, m * 0.08, 1.15);
      return;
    }
    if (lot.form === "villa" || (lot.district === "residential" && lot.floors <= 4 && lot.form === "row")) {
      // The stoop: a few steps up to the door on the first floor.
      if (!r.chance(0.55)) return;
      const x = -w * 0.22;
      for (let i = 0; i < 3; i++) b.paint("#b58a70", "plain").box(x, 0, d / 2 + 0.045 + i * 0.045, 0.24, 0.27 - i * 0.09, 0.09 + i * 0.09, { foot: 0, skip: "bl" });
      b.paint(r.pick(["#2f5f52", "#7c2f35", "#33415f", "#5a3a2c"]), "plain").box(x, 0.27, d / 2 + 0.012, 0.19, 0.3, 0.02, { foot: 0, skip: "bl" });
      return;
    }
    if ((lot.form === "row" || lot.form === "block") && lot.floors >= 4 && r.chance(0.42)) tank(b, r.range(-0.22, 0.22) * w, h + 0.04, -d * 0.12, r.range(0.85, 1.2));
  },
  props: PROPS,
  vehicles: [
    { kind: "taxi", color: YELLOW, weight: 9 }, { kind: "car", color: "#2f3440", weight: 2 }, { kind: "car", color: "#e9e6de", weight: 2 }, { kind: "car", color: BLUE, weight: 1 },
    { kind: "bus", color: "#dfe8ef", weight: 1.5 }, { kind: "truck", color: "#f3efe4", weight: 1 }, { kind: "van", color: "#8a5a3c", weight: 1 },
  ],
};
