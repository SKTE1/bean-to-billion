import type { BuildForm, Prop, Rand } from "@b2b/plan";
import type { LayerName } from "./layers";
import { darken, lighten, mix, type MeshBuilder } from "./mesh";
import { STYLES, type CityStyle } from "./styles";

/**
 * What every quarter has of its own: a church (or a mosque, or a temple), a school, a market hall, a clinic, a fire
 * station and a cinema. Local axes: the front is +z, the ground `w` wide and `d` deep. They return the height of the roof.
 */
type Quarter = Extract<BuildForm, "church" | "school" | "market" | "clinic" | "firehouse" | "cinema">;
interface Faith { kind: "gothic" | "mission" | "mosque" | "temple"; wall: string; trim: string; roof?: string; dome?: string }
const FAITH: Record<string, Faith> = {
  lisbon: { kind: "mission", wall: "#f8f1e2", trim: "#e3b968", dome: "#6f9fc4" }, madrid: { kind: "mission", wall: "#e9b98d", trim: "#f6ead2", dome: "#5f6f86" },
  los_angeles: { kind: "mission", wall: "#fbf1dd", trim: "#d9835f", dome: "#5fb0ad" }, brussels: { kind: "gothic", wall: "#c98264", trim: "#efe2c8", roof: "#5b6472" },
  paris: { kind: "gothic", wall: "#ead9b8", trim: "#f6ecd6", roof: "#7b8594" }, london: { kind: "gothic", wall: "#d3c6ac", trim: "#ece2cc", roof: "#5d6674" },
  new_york: { kind: "gothic", wall: "#a86a53", trim: "#e9dcc4", roof: "#4f7f74" }, sydney: { kind: "gothic", wall: "#e6bf84", trim: "#f5e6c6", roof: "#6f7f88" },
  dubai: { kind: "mosque", wall: "#fbf3e2", trim: "#e6cf9c", dome: "#52b3ae" }, osaka: { kind: "temple", wall: "#f3ead8", trim: "#b5472f", roof: "#4c5a63" },
};
const nameOf = (st: CityStyle): string => Object.entries(STYLES).find(([, s]) => s === st)?.[0] ?? "lisbon";
const GOLD = "#e8b64a", GLASS = "#bfe0ea", WHITE = "#fbf8f0";

export function quarterHouse(b: MeshBuilder, r: Rand, st: CityStyle, form: Quarter, w: number, d: number): number {
  switch (form) {
    case "church": return church(b, st, w, d);
    case "school": return school(b, r, st, w, d);
    case "market": return market(b, r, st, w, d);
    case "clinic": return clinic(b, st, w, d);
    case "firehouse": return firehouse(b, st, w, d);
    case "cinema": return cinema(b, r, st, w, d);
  }
}
/** Pavement up to the kerb, so that the building stands on a place of its own. */
const court = (b: MeshBuilder, st: CityStyle, w: number, d: number, color: string = st.ground.plaza): void => { b.paint(color, "paving").box(0, 0, 0, w, 0.025, d, { foot: 0 }); };

function church(b: MeshBuilder, st: CityStyle, W: number, D: number): number {
  const f = FAITH[nameOf(st)]!, w = Math.min(2.7, W), d = Math.min(3.4, D), tree = (x: number, z: number) => b.paint(st.leaves.cypress[1], "leaf").sway(0.3).cyl(x, 0.02, z, 0.13, 0.55, { r2: 0.02, seg: 6 });
  court(b, st, W, D);
  if (f.kind === "mosque") {
    const s = Math.min(w, d) * 0.66, z = -d / 2 + s / 2 + 0.12, y = 0.86;
    b.paint(f.wall, "win_arch").box(0, 0, z, s, y, s, { floors: 1, bay: 0.42 }); b.paint(f.trim, "plain").parapet(0, y, z, s + 0.06, s + 0.06, 0.12, 0.07);
    b.paint(f.wall, "plain").cyl(0, y, z, s * 0.33, 0.16, { seg: 14, cap: false }); b.paint(f.dome!, "metal").lathe(0, y + 0.16, z, [[s * 0.33, 0], [s * 0.37, s * 0.12], [s * 0.3, s * 0.32], [s * 0.12, s * 0.46], [0.001, s * 0.54]], 14); b.paint(GOLD, "metal").beam([0, y + 0.14 + s * 0.52, z], [0, y + 0.42 + s * 0.52, z], 0.035).ball(0, y + 0.44 + s * 0.52, z, 0.055, 6, 4);
    for (const x of [-1, 1]) b.paint(f.dome!, "metal").dome(x * s * 0.36, y + 0.1, z + s * 0.36, s * 0.1, s * 0.12, 8, 3);
    const mx = w / 2 - 0.26, mz = d / 2 - 0.34; b.paint(f.wall, "plain").cyl(mx, 0, mz, 0.16, 1.9, { seg: 8, cap: false }).cyl(mx, 1.9, mz, 0.24, 0.08, { seg: 8 }).cyl(mx, 1.98, mz, 0.11, 0.42, { seg: 8, cap: false }); b.paint(f.dome!, "metal").cyl(mx, 2.4, mz, 0.15, 0.34, { r2: 0.01, seg: 8 }); b.paint(GOLD, "metal").ball(mx, 2.78, mz, 0.045, 6, 4);
    b.paint(f.wall, "arcade").box(-0.1, 0, z + s / 2 + 0.22, s * 0.82, 0.46, 0.34, { floors: 1, bay: 0.32 }); b.paint("#7a5a44", "plain").box(0, 0, z + s / 2 + 0.395, 0.24, 0.34, 0.02, { foot: 0 });
    return y;
  }
  if (f.kind === "temple") {
    const s = Math.min(w * 0.84, 2.2), t = Math.min(d * 0.52, 1.7), z = -d / 2 + t / 2 + 0.24;
    b.paint("#cfc8ba", "stone").box(0, 0, z, s + 0.2, 0.14, t + 0.2); b.paint(f.wall, "osaka_lattice").box(0, 0.14, z, s * 0.86, 0.52, t * 0.82, { floors: 1, bay: 0.5 });
    b.paint(f.trim, "plain"); for (let i = 0; i < 5; i++) b.cyl(-s * 0.43 + (i * s * 0.86) / 4, 0.14, z + t * 0.45, 0.035, 0.52, { seg: 5, cap: false });
    b.paint(f.roof!, "osaka_kawara").hip(0, 0.64, z, s, t, 0.3, { over: 0.24, ridge: 0.7 }); b.paint(f.wall, "plain").box(0, 0.78, z, s * 0.46, 0.24, t * 0.42, { foot: 0 }); b.paint(f.roof!, "osaka_kawara").gable(0, 1, z, s * 0.56, t * 0.56, 0.42, { axis: "x", over: 0.16, wall: f.wall });
    b.paint(GOLD, "metal"); for (const x of [-1, 1]) b.box(x * s * 0.33, 1.38, z, 0.06, 0.16, 0.06, { foot: 0 });
    // The gate in front, with lanterns along the way.
    const gz = d / 2 - 0.3; b.paint("#d4492f", "plain"); for (const x of [-0.36, 0.36]) b.cyl(x, 0, gz, 0.045, 0.78, { seg: 6 }); b.box(0, 0.78, gz, 1.1, 0.075, 0.11, { foot: 0 }).box(0, 0.6, gz, 0.84, 0.05, 0.06, { foot: 0 }); b.paint("#3b4046", "plain").box(0, 0.855, gz, 1.18, 0.035, 0.14, { foot: 0 });
    b.paint("#d8d2c4", "stone").box(0, 0.026, (gz + z + t / 2) / 2, 0.46, 0.012, gz - z - t / 2, { foot: 0 }); for (const x of [-0.62, 0.62]) { b.paint("#b9b2a4", "stone").box(x, 0, gz - 0.5, 0.09, 0.26, 0.09, { foot: 0 }); b.paint("#ffe0a0", "plain").glow(0.8).box(x, 0.26, gz - 0.5, 0.13, 0.1, 0.13, { foot: 0 }); }
    for (const x of [-1, 1]) for (const y of [0, 1]) b.paint("#f4b8c6", "leaf").sway(0.4).ball(x * (w / 2 - 0.2), 0.44 + y * 0.12, d / 2 - 0.5 - y * 0.3, 0.2, 7, 5);
    return 1.2;
  }
  const gothic = f.kind === "gothic", nw = w * (gothic ? 0.56 : 0.6), H = gothic ? 0.98 : 0.86, tw = Math.min(0.72, w * 0.32), front = d / 2 - 0.26, nd = d - 0.5, z = front - nd / 2 - (gothic ? tw * 0.45 : 0), roof = f.roof ?? st.roofs[0]!;
  // The nave with lower aisles beside it.
  b.paint(f.wall, "win_arch").box(0, 0, z, nw, H, nd - (gothic ? tw * 0.6 : 0), { floors: 1, bay: 0.4 }); b.paint(roof, gothic ? st.roofLayer : st.roofLayer).gable(0, H, z, nw, nd - (gothic ? tw * 0.6 : 0), nw * (gothic ? 0.62 : 0.34), { axis: "z", over: 0.05, wall: f.wall });
  if (gothic) {
    for (const s of [-1, 1]) { b.paint(f.wall, "win_arch").box(s * (nw / 2 + 0.13), 0, z, 0.28, 0.5, nd * 0.78, { floors: 1, bay: 0.4 }); b.paint(roof, st.roofLayer).quad([s > 0 ? nw / 2 : -nw / 2 - 0.3, s > 0 ? 0.68 : 0.5, z + nd * 0.39], [s > 0 ? nw / 2 + 0.3 : -nw / 2, s > 0 ? 0.5 : 0.68, z + nd * 0.39], [s > 0 ? nw / 2 + 0.3 : -nw / 2, s > 0 ? 0.5 : 0.68, z - nd * 0.39], [s > 0 ? nw / 2 : -nw / 2 - 0.3, s > 0 ? 0.68 : 0.5, z - nd * 0.39]); }
    const T = 1.72, tz = front - tw / 2; b.paint(f.wall, "win_arch").box(0, 0, tz, tw, T, tw, { floors: 3, bay: tw / 1.01 }); b.paint(f.trim, "plain").box(0, 1.1, tz, tw + 0.05, 0.05, tw + 0.05, { foot: 0 }).box(0, T, tz, tw + 0.08, 0.07, tw + 0.08, { foot: 0 });
    for (const [x, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) b.cyl(x * tw * 0.45, T + 0.05, tz + q * tw * 0.45, 0.05, 0.26, { r2: 0.005, seg: 4 });
    b.paint(roof, st.roofLayer).cyl(0, T + 0.06, tz, tw * 0.52, 1.16, { r2: 0.012, seg: 8 }); b.paint(GOLD, "metal").beam([0, T + 1.18, tz], [0, T + 1.42, tz], 0.03).beam([-0.07, T + 1.33, tz], [0.07, T + 1.33, tz], 0.028);
    b.paint("#7a4f3a", "plain").box(0, 0, front + 0.004, tw * 0.4, 0.34, 0.02, { foot: 0 }); b.paint(WHITE, "plain").glow(0.25).box(0, 1.24, front + 0.004, 0.24, 0.24, 0.02, { foot: 0 }); b.paint("#4a4f58", "plain").box(0, 1.35, front + 0.016, 0.02, 0.1, 0.01, { foot: 0 }).box(0.03, 1.35, front + 0.016, 0.07, 0.02, 0.01, { foot: 0 });
  } else {
    // Two towers with small domes, a curved front between them and a dome over the back.
    const fw = nw + tw * 0.9, T = 1.5; b.paint(f.wall, "plain").box(0, 0, front - 0.12, fw, 1.14, 0.24); b.paint(f.trim, "plain").box(0, 1.14, front - 0.12, fw + 0.05, 0.05, 0.29, { foot: 0 }); b.paint(f.wall, "plain").box(0, 1.19, front - 0.12, nw * 0.62, 0.13, 0.2, { foot: 0 });
    b.push().move(0, 1.32, front - 0.22).tilt(Math.PI / 2).cyl(0, 0, 0, nw * 0.23, 0.2, { seg: 16, capColor: f.wall }); b.pop();
    for (const s of [-1, 1]) { const x = s * (fw / 2 - tw * 0.2), t = tw * 0.62; b.paint(f.wall, "plain").box(x, 0, front - t / 2, t, T - 0.36, t); b.paint(f.wall, "win_arch").box(x, T - 0.36, front - t / 2, t, 0.36, t, { floors: 1, bay: t }); b.paint(f.trim, "plain").box(x, T - 0.38, front - t / 2, t + 0.05, 0.045, t + 0.05, { foot: 0 }).box(x, T, front - t / 2, t + 0.06, 0.05, t + 0.06, { foot: 0 }); b.paint(f.dome!, "metal").dome(x, T + 0.05, front - t / 2, t * 0.46, t * 0.5, 10, 4); b.paint(GOLD, "metal").beam([x, T + t * 0.5, front - t / 2], [x, T + t * 0.5 + 0.2, front - t / 2], 0.025); }
    b.paint("#7a4f3a", "plain").box(0, 0, front + 0.004, 0.3, 0.42, 0.02, { foot: 0 }); b.paint(f.trim, "plain").box(0, 0.42, front + 0.012, 0.42, 0.05, 0.05, { foot: 0 }); b.paint(GLASS, "plain").glow(0.35).push().move(0, 0.8, front + 0.01).tilt(Math.PI / 2).cyl(0, 0, 0, 0.13, 0.015, { seg: 10 }); b.pop();
    const dz = z - nd * 0.24, k = nw * 0.36; b.paint(f.wall, "win_arch").cyl(0, H * 0.9, dz, k, 0.42, { seg: 12, cap: false, floors: 1, bays: 6 }); b.paint(f.dome!, "metal").dome(0, H * 0.9 + 0.42, dz, k * 1.04, k * 0.95, 14, 5); b.paint(f.trim, "plain").cyl(0, H * 0.9 + 0.4 + k * 0.93, dz, 0.07, 0.15, { seg: 6 }); b.paint(GOLD, "metal").beam([0, H * 0.9 + 0.55 + k * 0.93, dz], [0, H * 0.9 + 0.78 + k * 0.93, dz], 0.025);
  }
  b.paint(st.trim, "stone").box(0, 0, d / 2 - 0.14, 0.9, 0.06, 0.24, { foot: 0 }); for (const x of [-1, 1]) if (w / 2 - nw / 2 > 0.4) tree(x * (w / 2 - 0.18), d / 2 - 0.34);
  return H;
}

/** A long house around a yard with a painted playing field. */
function school(b: MeshBuilder, r: Rand, st: CityStyle, w: number, d: number): number {
  const look = st.looks.university, wall = r.pick(look.walls), win = r.pick(look.windows), H = 1.02, t = Math.min(1.1, d * 0.4), wing = w > 2.5, base = lighten(wall, 0.12), roof = r.pick(st.roofs);
  court(b, st, w, d, "#d9b48c");
  const part = (x: number, z: number, pw: number, pd: number, axis: "x" | "z") => { b.paint(wall, win).box(x, 0, z, pw, H, pd, { floors: 3, bay: 0.46 }); b.paint(st.trim, "plain").box(x, H - 0.03, z, pw + 0.07, 0.06, pd + 0.07, { foot: 0 }); b.paint(roof, st.roofLayer).gable(x, H + 0.03, z, pw, pd, 0.34, { axis, over: 0.04, wall: base }); };
  part(0, -d / 2 + t / 2, w, t, "x"); if (wing) part(-w / 2 + 0.45, t / 2 - 0.02, 0.9, d - t - 0.04, "z");
  // The clock above the door and the bell.
  const x = wing ? 0.45 : 0, z = -d / 2 + t; b.paint(base, "plain").box(x, 0, z + 0.02, 0.62, H + 0.34, 0.14); b.paint(roof, st.roofLayer).gable(x, H + 0.34, z + 0.02, 0.62, 0.14, 0.2, { axis: "z", over: 0.04, wall: base }); b.paint(WHITE, "plain").glow(0.3).box(x, H + 0.08, z + 0.095, 0.2, 0.2, 0.015, { foot: 0 }); b.paint("#4a4f58", "plain").box(x, H + 0.18, z + 0.106, 0.018, 0.08, 0.008, { foot: 0 }).box(x + 0.025, H + 0.175, z + 0.106, 0.06, 0.018, 0.008, { foot: 0 }); b.paint("#8a5a44", "plain").box(x, 0, z + 0.095, 0.26, 0.3, 0.015, { foot: 0 });
  b.paint(st.trim, "plain").box(x, H + 0.44, -d / 2 + t / 2, 0.24, 0.24, 0.24, { foot: 0 }); b.paint(GOLD, "metal").cyl(x, H + 0.68, -d / 2 + t / 2, 0.17, 0.2, { r2: 0.01, seg: 4 });
  // The yard: a field with lines and a hoop, hopscotch, a climbing frame.
  const x0 = wing ? -w / 2 + 1.05 : -w / 2 + 0.15, x1 = w / 2 - 0.15, z0 = -d / 2 + t + 0.3, z1 = d / 2 - 0.15, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, fw = Math.min(1.5, (x1 - x0) * 0.72), fd = Math.min(1, (z1 - z0) * 0.72);
  if (fd > 0.3) {
    b.paint("#5f9fb8", "plain").box(cx, 0.025, cz, fw, 0.008, fd, { foot: 0 }); b.paint("#d97a58", "plain").box(cx, 0.03, cz, fw * 0.36, 0.006, fd * 0.62, { foot: 0 }); b.paint(WHITE, "plain"); for (const s of [-1, 1]) b.box(cx + s * fw * 0.48, 0.032, cz, 0.02, 0.005, fd * 0.94, { foot: 0 }).box(cx, 0.032, cz + s * fd * 0.46, fw * 0.96, 0.005, 0.02, { foot: 0 }); b.box(cx, 0.038, cz, 0.02, 0.004, fd * 0.92, { foot: 0 });
    b.paint("#8d949b", "metal").beam([cx + fw * 0.5, 0.02, cz], [cx + fw * 0.5, 0.42, cz], 0.025); b.paint(WHITE, "plain").box(cx + fw * 0.47, 0.36, cz, 0.02, 0.15, 0.22, { foot: 0 });
    for (let i = 0; i < 5; i++) { b.paint(["#f3c14b", "#e9637b", "#7fb95a", "#5b9bd5", "#f3c14b"][i]!, "plain").box(x0 + 0.1 + i * 0.13, 0.026, z1 - 0.05, 0.11, 0.006, 0.11, { foot: 0 }); }
    for (let i = 0; i < 7; i++) { const a = r.range(x0, x1), q = r.range(z0, z1); b.paint(["#e9637b", "#f3c14b", "#4fa0c4", "#ffffff"][i % 4]!, "plain").cyl(a, 0.03, q, 0.026, 0.09, { r2: 0.018, seg: 5 }); b.paint("#e3b38c", "plain").ball(a, 0.145, q, 0.024, 5, 3); }
  }
  b.paint("#e9e4d8", "plain").beam([x1, 0, z0], [x1, 1.05, z0], 0.025); b.paint(r.pick(st.accents), "stripes").box(x1 - 0.13, 0.86, z0, 0.24, 0.15, 0.015, { foot: 0 });
  return H;
}

/** Iron and glass over the stalls, and more stalls in front of it. */
function market(b: MeshBuilder, r: Rand, st: CityStyle, w: number, d: number): number {
  const front = Math.min(0.75, d * 0.26), D = d - front, z = -d / 2 + D / 2, H = 0.56, iron = mix(st.leaves.tree[0], "#3b5a55", 0.6), n = w > 2.7 ? 2 : 1, sw = w / n;
  court(b, st, w, d);
  b.paint(lighten(iron, 0.55), "arcade").box(0, 0, z, w, H, D, { floors: 1, bay: 0.5 });
  for (let i = 0; i < n; i++) {
    const cx = -w / 2 + (i + 0.5) * sw, R = sw / 2, k = 9, at = (j: number, q: number): [number, number, number] => { const a = (Math.PI * j) / k; return [cx - Math.cos(a) * R, H + Math.sin(a) * R * 0.62, q]; };
    for (let j = 0; j < k; j++) { b.paint(j % 3 === 1 ? "#d9eef2" : iron, j % 3 === 1 ? "skylight" : "metal").quad(at(j, z + D / 2), at(j + 1, z + D / 2), at(j + 1, z - D / 2), at(j, z - D / 2), [0, 0, 1, Math.max(1, Math.round(D / 0.7))]); }
    for (const q of [z + D / 2, z - D / 2]) for (let j = 0; j < k; j++) { const a = at(j, q), e = at(j + 1, q); b.paint(j % 2 ? "#cfe6ea" : lighten("#cfe6ea", 0.25), "plain").glow(0.25); if (q > z) b.tri([cx, H, q], [e[0], e[1], q], [a[0], a[1], q]); else b.tri([cx, H, q], [a[0], a[1], q], [e[0], e[1], q]); }
    b.paint(GOLD, "metal").box(cx, H + R * 0.62 - 0.02, z + D / 2, 0.08, 0.16, 0.05, { foot: 0 });
  }
  b.paint(iron, "plain").box(0, H - 0.04, z, w + 0.06, 0.07, D + 0.06, { foot: 0 });
  stalls(b, r, st, 0, d / 2 - front / 2 + 0.06, w * 0.92, Math.max(2, Math.round(w / 0.75)));
  return H + sw * 0.31;
}
/** A row of market stalls with striped roofs and crates of fruit. */
function stalls(b: MeshBuilder, r: Rand, st: CityStyle, x: number, z: number, w: number, n: number): void {
  const s = w / n, fruit = ["#e9573f", "#f3a536", "#7fb95a", "#f3d14b", "#b0567f", "#d9793f"];
  for (let i = 0; i < n; i++) {
    const cx = x - w / 2 + (i + 0.5) * s, k = Math.min(0.62, s * 0.84); b.paint("#b98a5f", "wood").box(cx, 0.02, z, k, 0.13, 0.24, { foot: 0 }); b.detail("near"); for (let j = 0; j < 4; j++) b.paint(fruit[(i + j * 2) % fruit.length]!, "plain").box(cx - k * 0.375 + j * k * 0.25, 0.15, z + 0.04, k * 0.2, 0.05, 0.14, { foot: 0 }); b.detail("auto");
    b.paint("#e9e0cc", "plain"); for (const q of [-1, 1]) b.beam([cx + q * k * 0.47, 0, z - 0.12], [cx + q * k * 0.47, 0.42, z - 0.12], 0.02); const c = r.pick(st.accents); b.paint(c, "stripes").quad([cx - k * 0.56, 0.34, z + 0.24], [cx + k * 0.56, 0.34, z + 0.24], [cx + k * 0.56, 0.46, z - 0.16], [cx - k * 0.56, 0.46, z - 0.16], [0, 0, 3, 1]).quad([cx + k * 0.56, 0.335, z + 0.24], [cx - k * 0.56, 0.335, z + 0.24], [cx - k * 0.56, 0.455, z - 0.16], [cx + k * 0.56, 0.455, z - 0.16], [0, 0, 3, 1]);
  }
}

/** White, with a blue H on the roof and an ambulance at the door. */
function clinic(b: MeshBuilder, st: CityStyle, w: number, d: number): number {
  const H = 1.24, low = Math.min(0.8, d * 0.32), D = d - low, z = -d / 2 + D / 2, blue = "#3f86c4";
  court(b, st, w, d, st.ground.paving);
  b.paint("#f3f1ea", "win_wide").box(0, 0, z, w, H, D, { floors: 4, bay: 0.5 }); b.paint(blue, "plain").box(0, H - 0.02, z, w + 0.05, 0.09, D + 0.05, { foot: 0 }); b.paint("#e6e4dc", "gravel").flat([[-w / 2, z - D / 2], [w / 2, z - D / 2], [w / 2, z + D / 2], [-w / 2, z + D / 2]], H + 0.075);
  const R = Math.min(w, D) * 0.36; b.paint(blue, "plain").cyl(0, H + 0.07, z, R, 0.05, { seg: 18 }); b.paint(WHITE, "plain").glow(0.35); for (const s of [-1, 1]) b.box(s * R * 0.32, H + 0.12, z, R * 0.2, 0.02, R * 1.05, { foot: 0 }); b.box(0, H + 0.12, z, R * 0.6, 0.02, R * 0.2, { foot: 0 });
  b.paint("#cfe6f0", "shopfront").box(-w * 0.12, 0, d / 2 - low + 0.16, w * 0.52, 0.36, 0.32, { floors: 1, bay: 0.5 }); b.paint(blue, "plain").box(-w * 0.12, 0.36, d / 2 - low + 0.2, w * 0.6, 0.05, 0.46, { foot: 0 });
  const x = w * 0.28, q = d / 2 - low * 0.36; b.paint(WHITE, "plain").box(x, 0.06, q, 0.5, 0.24, 0.23, { foot: 0 }).box(x + 0.31, 0.06, q, 0.14, 0.16, 0.22, { foot: 0 }); b.paint(blue, "plain").box(x, 0.14, q, 0.51, 0.045, 0.235, { foot: 0 }).glow(0.8).box(x + 0.18, 0.3, q, 0.06, 0.045, 0.16, { foot: 0 }); b.paint("#3b4046", "plain"); for (const k of [-0.16, 0.24]) b.box(x + k, 0.02, q, 0.09, 0.08, 0.25, { foot: 0 });
  return H;
}

/** Red doors, a tower to dry the hoses, and the engine ready to go. */
function firehouse(b: MeshBuilder, st: CityStyle, w: number, d: number): number {
  const front = Math.min(0.7, d * 0.3), D = d - front, z = -d / 2 + D / 2, H = 0.82, wall = darken(mix(st.looks.university.walls[0]!, "#c0604a", 0.45), 0.02), n = Math.max(2, Math.round((w - 0.7) / 0.62)), tw = 0.56, bw = (w - tw) / n, red = "#d2402f";
  court(b, st, w, d, "#c9c3b7");
  b.paint(wall, "win_classic").box(0, 0, z, w, H, D, { floors: 2, bay: 0.5 }); b.paint(lighten(wall, 0.4), "plain").box(0, H - 0.02, z, w + 0.06, 0.07, D + 0.06, { foot: 0 }); b.paint(st.flats[0]!, "gravel").flat([[-w / 2, z - D / 2], [w / 2, z - D / 2], [w / 2, z + D / 2], [-w / 2, z + D / 2]], H + 0.055);
  for (let i = 0; i < n; i++) { const x = -w / 2 + tw + (i + 0.5) * bw; b.paint(lighten(wall, 0.45), "plain").box(x, 0, z + D / 2 + 0.01, bw * 0.86, 0.44, 0.02, { foot: 0 }); b.paint(red, "plain").box(x, 0, z + D / 2 + 0.022, bw * 0.74, 0.38, 0.02, { foot: 0 }); b.paint("#ffe9b0", "plain").glow(0.6).box(x, 0.25, z + D / 2 + 0.034, bw * 0.6, 0.07, 0.01, { foot: 0 }); }
  const x = -w / 2 + tw / 2; b.paint(wall, "win_classic").box(x, 0, z + D / 2 - tw / 2 + 0.04, tw, 1.62, tw, { floors: 4, bay: tw }); b.paint(lighten(wall, 0.4), "plain").box(x, 1.62, z + D / 2 - tw / 2 + 0.04, tw + 0.08, 0.06, tw + 0.08, { foot: 0 }); b.paint(st.roofs[0]!, st.roofLayer).hip(x, 1.68, z + D / 2 - tw / 2 + 0.04, tw, tw, 0.32, { over: 0.05 });
  const q = d / 2 - front * 0.42, e = w * 0.16; b.paint(red, "plain").box(e, 0.07, q, 0.66, 0.2, 0.24, { foot: 0 }).box(e + 0.42, 0.07, q, 0.19, 0.24, 0.24, { foot: 0 }); b.paint(WHITE, "plain").box(e, 0.15, q, 0.665, 0.035, 0.245, { foot: 0 }); b.paint("#cfd5d9", "metal").beam([e - 0.34, 0.33, q], [e + 0.36, 0.37, q], 0.05); b.paint("#6fb7f0", "plain").glow(0.9).box(e + 0.42, 0.31, q, 0.06, 0.04, 0.18, { foot: 0 }); b.paint("#3b4046", "plain"); for (const k of [-0.22, 0.06, 0.4]) b.box(e + k, 0.02, q, 0.1, 0.09, 0.26, { foot: 0 });
  return H;
}

/** A front full of light with a sign that stands out. */
function cinema(b: MeshBuilder, r: Rand, st: CityStyle, w: number, d: number): number {
  const front = Math.min(0.36, d * 0.18), D = d - front, z = -d / 2 + D / 2, H = 1.06, c = r.pick(st.accents), wall = mix(r.pick(st.looks.shopping.walls), c, 0.18), f = z + D / 2, bulbs = (x0: number, x1: number, y: number, q: number) => { b.detail("near"); b.paint("#ffe7a6", "plain").glow(1); for (let x = x0; x <= x1 + 0.001; x += 0.12) b.box(x, y, q, 0.035, 0.035, 0.02, { foot: 0 }); b.detail("auto"); };
  court(b, st, w, d);
  b.paint(wall, "stucco").box(0, 0, z, w, H, D); b.paint(lighten(wall, 0.3), "plain").parapet(0, H, z, w, D, 0.08, 0.06); b.paint(st.flats[0]!, "gravel").flat([[-w / 2, z - D / 2], [w / 2, z - D / 2], [w / 2, z + D / 2], [-w / 2, z + D / 2]], H + 0.006); b.paint("#c3c7c8", "metal").box(-w * 0.2, H, z - D * 0.2, 0.4, 0.16, 0.3).box(w * 0.2, H, z - D * 0.25, 0.26, 0.13, 0.26);
  b.paint(lighten(c, 0.1), "shopfront").box(0, 0, f + 0.02, w * 0.9, 0.36, 0.05, { floors: 1, bay: 0.45 });
  const layer: LayerName = "plain"; b.paint(c, layer).box(0, 0.38, f + front * 0.42, w * 0.92, 0.2, front * 0.84, { foot: 0 }); b.paint("#fff6dc", layer).glow(0.7).box(0, 0.415, f + front * 0.845, w * 0.8, 0.13, 0.012, { foot: 0 }); bulbs(-w * 0.44, w * 0.44, 0.385, f + front * 0.85);
  b.paint("#4a4a55", layer); for (let i = 0; i < 5; i++) b.box(-w * 0.3 + i * w * 0.15, 0.45, f + front * 0.855, w * 0.09, 0.06, 0.01, { foot: 0 });
  for (const s of [-1, 1]) b.paint(lighten(c, 0.35), layer).box(s * w * 0.3, 0.62, f + 0.015, w * 0.2, 0.36, 0.02, { foot: 0 });
  b.paint(darken(c, 0.1), layer).box(0, 0.6, f + 0.1, 0.2, 1.05, 0.2, { foot: 0 }); b.paint("#fff2c4", layer).glow(0.9).box(0, 0.68, f + 0.205, 0.1, 0.88, 0.012, { foot: 0 }).box(0.105, 0.68, f + 0.1, 0.012, 0.88, 0.1, { foot: 0 }); b.paint(GOLD, "metal").glow(0.6).ball(0, 1.72, f + 0.1, 0.1, 8, 5);
  return H;
}

/** Things of a quarter that are no building: a playground, and stalls on a square. */
export function quarterProp(b: MeshBuilder, p: Prop, st: CityStyle, r: Rand): void {
  if (p.kind === "stalls") { stalls(b, r, st, 0, -0.3, 1.7, 3); b.push().move(0, 0, 0.34); stalls(b, r, st, 0, 0, 1.7, 3); b.pop(); return; }
  b.paint("#ecd2a0", "sand").cyl(0, 0, 0, 0.95, 0.02, { seg: 18 }); b.paint("#c9a878", "wood").box(0, 0, 0.93, 0.8, 0.05, 0.05, { foot: 0 });
  // A tower with a slide, swings and a seesaw.
  b.paint("#e08a3c", "plain"); for (const [x, z] of [[-0.5, -0.4], [-0.16, -0.4], [-0.5, -0.06], [-0.16, -0.06]] as const) b.beam([x, 0, z], [x, 0.56, z], 0.035); b.paint("#d9573f", "plain").box(-0.33, 0.26, -0.23, 0.4, 0.04, 0.4, { foot: 0 }).hip(-0.33, 0.56, -0.23, 0.42, 0.42, 0.22, { over: 0.05 }); b.paint("#f3c14b", "plain").quad([-0.42, 0.03, 0.42], [-0.24, 0.03, 0.42], [-0.24, 0.3, -0.03], [-0.42, 0.3, -0.03]);
  b.paint("#4fa0c4", "plain").beam([0.12, 0, -0.5], [0.24, 0.46, -0.38], 0.03).beam([0.36, 0, -0.26], [0.24, 0.46, -0.38], 0.03).beam([0.52, 0, 0], [0.64, 0.46, 0.12], 0.03).beam([0.76, 0, 0.24], [0.64, 0.46, 0.12], 0.03).beam([0.24, 0.46, -0.38], [0.64, 0.46, 0.12], 0.03); b.paint("#d9573f", "plain").box(0.37, 0.14, -0.21, 0.1, 0.02, 0.1, { foot: 0 }).box(0.51, 0.14, -0.04, 0.1, 0.02, 0.1, { foot: 0 });
  b.paint("#7fb95a", "plain").beam([-0.1, 0.18, 0.6], [0.5, 0.08, 0.5], 0.05); b.paint("#8a6a4f", "plain").cyl(0.2, 0, 0.55, 0.05, 0.13, { seg: 6 });
}
