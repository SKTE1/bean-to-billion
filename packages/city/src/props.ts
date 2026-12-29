import { Rand, type Prop } from "@b2b/plan";
import { parasol } from "./buildings";
import { darken, lighten, mix, type MeshBuilder, type Rgb } from "./mesh";
import { quarterProp } from "./quarter";
import type { CityStyle } from "./styles";

/** A soft clump of leaves: darker below, lighter on top. */
function clump(b: MeshBuilder, x: number, y: number, z: number, r: number, c: [string, string], squash = 0.86, seg = 7): void {
  const rows = 4, prev: [number, number][] = Array.from({ length: rows + 1 }, (_, i) => { const a = (i / rows - 0.5) * Math.PI; return [Math.cos(a) * r, Math.sin(a) * r * squash]; });
  for (let i = 0; i < rows; i++) {
    const t = i / (rows - 1);
    b.paint(mix(c[0], c[1], t * t * 0.85 + 0.1), "leaf").sway(0.8).lathe(x, y, z, [prev[i]!, prev[i + 1]!], seg);
  }
}

export function prop(b: MeshBuilder, p: Prop, st: CityStyle, y = 0.07): void {
  const s = p.s, r = p.seed, own = st.props?.[p.kind];
  b.push().move(p.x, y, p.z);
  if (p.rot) b.turn(p.rot);
  if (own) { own(b, p); b.pop(); return; }
  switch (p.kind) {
    case "playground": case "stalls": quarterProp(b, p, st, new Rand(Math.floor(r * 2 ** 30))); break;
    case "tree": {
      const h = 0.62 * s, c = st.leaves.tree;
      b.paint("#8a6446", "plain").cyl(0, 0, 0, 0.045 * s, h * 0.7, { seg: 5, cap: false });
      clump(b, 0, h, 0, 0.36 * s, c); clump(b, 0.17 * s, h - 0.1 * s, 0.12 * s, 0.22 * s, c); if (r > 0.4) clump(b, -0.18 * s, h - 0.06 * s, -0.05 * s, 0.24 * s, c);
      break;
    }
    case "tree2": {
      const c = st.leaves.tree2;
      b.paint("#8a6446", "plain").cyl(0, 0, 0, 0.045 * s, 0.5 * s, { seg: 5, cap: false });
      clump(b, 0, 0.72 * s, 0, 0.3 * s, c, 1.35); break;
    }
    case "cypress": { const c = st.leaves.cypress; b.paint(c[0], "leaf").sway(0.5).lathe(0, 0, 0, [[0.06 * s, 0.04], [0.16 * s, 0.3 * s], [0.13 * s, 0.75 * s]], 7); b.paint(c[1], "leaf").sway(0.5).lathe(0, 0, 0, [[0.13 * s, 0.75 * s], [0.02, 1.35 * s]], 7); break; }
    case "pine": { const c = st.leaves.pine; b.paint("#7d5b42", "plain").cyl(0, 0, 0, 0.045 * s, 0.35 * s, { seg: 5, cap: false }); for (let i = 0; i < 3; i++) b.paint(mix(c[0], c[1], i * 0.4), "leaf").sway(0.5).cyl(0, (0.26 + i * 0.27) * s, 0, (0.34 - i * 0.08) * s, 0.4 * s, { r2: 0.01, seg: 7 }); break; }
    case "palm": {
      const c = st.leaves.palm, h = (0.95 + r * 0.35) * s, lean = (r - 0.5) * 0.3;
      b.paint("#b08a62", "plain").tube([[0, 0, 0], [lean * 0.4, h * 0.5, 0], [lean, h, 0]], 0.035 * s, 5);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + r * 6, cx = Math.cos(a), cz = Math.sin(a), L = 0.44 * s, wv = 0.07 * s;
        const m = [lean + cx * L * 0.55, h + 0.09 * s, cz * L * 0.55] as const, e = [lean + cx * L, h - 0.14 * s, cz * L] as const, q = [-cz * wv, 0, cx * wv] as const;
        for (const [k, sg] of [[0, 1], [1, -1]] as const) {
          b.paint(k ? c[0] : c[1], "leaf").sway(1);
          const A = [lean, h, 0] as const, B = [m[0] + q[0] * sg, m[1] - 0.02, m[2] + q[2] * sg] as const;
          if (sg > 0) b.tri(A, m, B).tri(m, e, B).tri(B, m, A).tri(B, e, m); else b.tri(A, B, m).tri(m, B, e).tri(m, B, A).tri(e, B, m);
        }
      }
      break;
    }
    case "bush": clump(b, 0, 0.12 * s, 0, 0.2 * s, st.leaves.bush, 0.8, 6); break;
    case "hedge": b.paint(st.leaves.bush[0], "leaf").box(0, 0, 0, 1 * s, 0.2, 0.16, { top: { color: st.leaves.bush[1], layer: "leaf" } }); break;
    case "flowers": for (let i = 0; i < 6; i++) b.paint(["#e9637b", "#f3c14b", "#ffffff", "#b477c9"][(i + Math.floor(r * 4)) % 4]!, "plain").ball(Math.cos(i) * 0.14 * s, 0.05, Math.sin(i * 2.1) * 0.14 * s, 0.05, 5, 3); break;
    case "lamp":
      b.paint("#4a4f58", "plain").box(0, 0, 0, 0.028, 0.62, 0.028, { foot: 0 }).box(0, 0.6, 0.06, 0.02, 0.02, 0.14, { foot: 0 });
      b.paint("#ffe2a0", "plain").glow(1).box(0, 0.55, 0.12, 0.06, 0.05, 0.06, { foot: 0 }); break;
    case "bench": b.paint("#a97b52", "wood").box(0, 0.07, 0, 0.34, 0.025, 0.11, { foot: 0 }).box(0, 0.09, -0.05, 0.34, 0.09, 0.02, { foot: 0 }); b.paint("#4a4f58", "plain").box(-0.12, 0, 0, 0.02, 0.07, 0.1, { foot: 0 }).box(0.12, 0, 0, 0.02, 0.07, 0.1, { foot: 0 }); break;
    case "fountain":
      b.paint(st.trim, "plain").cyl(0, 0, 0, 0.62 * s, 0.13, { seg: 18, capColor: "#7fc6dc" }); b.paint("#7fc6dc", "plain").cyl(0, 0.1, 0, 0.52 * s, 0.035, { seg: 16 });
      b.paint(st.trim, "plain").lathe(0, 0.1, 0, [[0.09 * s, 0], [0.06 * s, 0.2], [0.26 * s, 0.3], [0.26 * s, 0.34], [0.05 * s, 0.36], [0.04 * s, 0.5], [0.001, 0.56]], 12);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; b.paint("#e4f5fa", "plain").tube([[Math.cos(a) * 0.05, 0.6, Math.sin(a) * 0.05], [Math.cos(a) * 0.2 * s, 0.56, Math.sin(a) * 0.2 * s], [Math.cos(a) * 0.34 * s, 0.16, Math.sin(a) * 0.34 * s]], 0.014, 4); }
      break;
    case "statue": b.paint(st.trim, "stone").box(0, 0, 0, 0.5 * s, 0.1, 0.5 * s).box(0, 0.1, 0, 0.32 * s, 0.32, 0.32 * s, { taper: 0.9 }); b.paint("#6f9a86", "plain").lathe(0, 0.42, 0, [[0.09, 0], [0.11, 0.12], [0.06, 0.28], [0.08, 0.36], [0.05, 0.42], [0.06, 0.48], [0.001, 0.55]], 8); break;
    case "kiosk": b.paint(st.trim, "shopfront").box(0, 0, 0, 0.5, 0.36, 0.5, { floors: 1, bay: 0.5 }); b.paint(st.accents[Math.floor(r * st.accents.length)]!, "plain").hip(0, 0.36, 0, 0.5, 0.5, 0.2, { over: 0.1 }); break;
    case "umbrella": parasol(b, 0, 0, 0, 0.24 * s, st.accents[Math.floor(r * st.accents.length)]!); b.paint("#f3ead9", "plain").cyl(0, 0.1, 0, 0.09, 0.02, { seg: 8 }); break;
    case "sailboat": case "boat": {
      const hull = p.kind === "boat" ? ["#e9573f", "#3d6fa3", "#f4efe4", "#2f8f83"][Math.floor(r * 4)]! : "#f8f4ea";
      hullShape(b, 0.9 * s, 0.3 * s, 0.14 * s, hull);
      if (p.kind === "sailboat") { b.paint("#8a6446", "plain").box(0, 0.1, 0.05 * s, 0.022, 1.15 * s, 0.022, { foot: 0 }); b.paint("#fffaf0", "plain").tri([0, 0.24 * s, 0], [0, 0.24 * s, -0.42 * s], [0, 1.18 * s, 0.04 * s]).tri([0, 0.24 * s, -0.42 * s], [0, 0.24 * s, 0], [0, 1.18 * s, 0.04 * s]); b.paint("#f1c7a3", "plain").tri([0.01, 0.22 * s, 0.4 * s], [0.01, 0.22 * s, 0.09 * s], [0.01, 0.98 * s, 0.07 * s]).tri([0.01, 0.22 * s, 0.09 * s], [0.01, 0.22 * s, 0.4 * s], [0.01, 0.98 * s, 0.07 * s]); }
      else { b.paint("#f8f4ea", "doors").box(0, 0.12 * s, -0.08 * s, 0.2 * s, 0.15 * s, 0.3 * s, { floors: 1, bay: 0.2 }); b.paint(hull, "plain").box(0, 0.27 * s, -0.08 * s, 0.24 * s, 0.025, 0.36 * s, { foot: 0 }); }
      break;
    }
    case "ship": {
      hullShape(b, 4.6 * s, 0.95 * s, 0.42 * s, "#f6f4ee", "#24456b");
      b.paint("#ffffff", "bands").box(0, 0.4 * s, -0.25 * s, 0.7 * s, 0.4 * s, 2.7 * s, { floors: 2, bay: 0.3 }).box(0, 0.8 * s, -0.35 * s, 0.56 * s, 0.22 * s, 2 * s, { floors: 1, bay: 0.3 });
      b.paint("#d9573f", "plain").cyl(0, 1 * s, -0.7 * s, 0.14 * s, 0.34 * s, { seg: 10, capColor: "#2b2f38" }); break;
    }
    case "crane": {
      b.paint("#e0793f", "plain"); for (const [x, z] of [[-0.35, -0.35], [0.35, -0.35], [0.35, 0.35], [-0.35, 0.35]] as const) b.beam([x, 0, z], [x * 0.7, 1.5, z * 0.7], 0.08);
      b.box(0, 1.5, 0, 0.6, 0.12, 0.6).box(0, 1.62, -0.05, 0.3, 0.3, 0.36); b.beam([0, 1.7, 0.1], [0, 2.5, 2], 0.09); b.beam([0, 2.5, 0], [0, 2.5, 2], 0.03).beam([0, 1.7, 0], [0, 2.5, 0], 0.07); b.paint("#4a4f58", "plain").beam([0, 2.5, 2], [0, 1.1, 2], 0.02); break;
    }
    case "container": { const c = ["#d9573f", "#3d6fa3", "#e0a43a", "#2f8f83", "#8b5fa8"]; for (let i = 0; i < 1 + Math.floor(r * 3); i++) b.paint(c[(i + Math.floor(r * 17)) % 5]!, "metal").box(0, i * 0.24, 0, 0.26, 0.23, 0.62, { foot: 0.1 }); break; }
    case "flag": b.paint("#e9e4d8", "plain").box(0, 0, 0, 0.03, 1.1 * s, 0.03, { foot: 0 }); b.paint(st.accents[Math.floor(r * st.accents.length)]!, "stripes").sway(1).quad([0.02, 0.8 * s, 0], [0.42, 0.76 * s, 0.04], [0.42, 1.02 * s, 0.04], [0.02, 1.07 * s, 0]).quad([0.42, 0.76 * s, 0.04], [0.02, 0.8 * s, 0], [0.02, 1.07 * s, 0], [0.42, 1.02 * s, 0.04]); break;
    case "rock": b.paint("#b7ad9c", "plain").lathe(0, -0.06, 0, [[0.3 * s, 0], [0.26 * s, 0.14 * s], [0.12 * s, 0.26 * s], [0.001, 0.28 * s]], 6); break;
    case "hill": { const g: Rgb = mix(st.ground.forest, st.ground.grass, r); b.paint(g, "grass").lathe(0, -0.05, 0, [[4.4 * s, 0], [3.4 * s, 0.7 * s], [2 * s, 1.5 * s], [0.8 * s, 1.95 * s], [0.001, 2.05 * s]], 14, 10, 3); break; }
    case "pitch": b.paint("#7fb56a", "grass").box(0, 0, 0, 3 * s, 0.03, 4.4 * s, { foot: 0 }); b.paint("#f6f4ea", "plain"); for (const q of [-1, 1]) { b.box(q * 1.4 * s, 0.03, 0, 0.05, 0.006, 4.2 * s, { foot: 0 }); b.box(0, 0.03, q * 2.1 * s, 2.8 * s, 0.006, 0.05, { foot: 0 }); b.box(0, 0.03, q * 2.12 * s, 0.7, 0.24, 0.03, { foot: 0 }); } b.box(0, 0.03, 0, 2.8 * s, 0.006, 0.05, { foot: 0 }); break;
    case "pool": b.paint("#f3ead9", "paving").box(0, 0, 0, 1 * s, 0.03, 0.66 * s, { foot: 0 }); b.paint("#6fd0e0", "plain").box(0, 0.03, 0, 0.8 * s, 0.008, 0.46 * s, { foot: 0 }); break;
    case "car": car(b, ["#d9573f", "#f3efe4", "#3d6fa3", "#e0a43a", "#4a4f58", "#7fb0a4"][Math.floor(r * 6)]!); break;
  }
  b.pop();
}

export function hullShape(b: MeshBuilder, len: number, wid: number, h: number, color: string, keel?: string): void {
  const L = len / 2, W = wid / 2;
  const o: [number, number][] = [[-W * 0.8, -L], [W * 0.8, -L], [W, -L * 0.4], [W, L * 0.35], [W * 0.55, L * 0.75], [0, L], [-W * 0.55, L * 0.75], [-W, L * 0.35], [-W, -L * 0.4]];
  b.paint(keel ?? darken(color, 0.15), "plain").prism(o.map(([x, z]) => [x * 0.86, z * 0.95]), -0.05, h * 0.45);
  b.paint(color, "plain").prism(o, h * 0.45, h, { top: { color: "#d8b98d", layer: "wood" } });
}

/** A small car, front towards +z. */
export function car(b: MeshBuilder, color: string): void {
  b.paint("#2d3038", "plain").box(0, 0.02, 0, 0.2, 0.06, 0.38, { foot: 0 });
  b.paint(color, "plain").box(0, 0.05, 0, 0.19, 0.075, 0.42, { foot: 0.1 });
  b.paint("#9cc4d6", "plain").box(0, 0.125, -0.02, 0.165, 0.065, 0.23, { taper: 0.8, foot: 0, top: { color: lighten(color, 0.12) } });
  b.paint("#fff1c4", "plain").glow(1).box(-0.06, 0.07, 0.211, 0.035, 0.025, 0.004, { foot: 0 }).box(0.06, 0.07, 0.211, 0.035, 0.025, 0.004, { foot: 0 });
  b.paint("#ff5b45", "plain").glow(0.8).box(-0.06, 0.08, -0.211, 0.035, 0.02, 0.004, { foot: 0 }).box(0.06, 0.08, -0.211, 0.035, 0.02, 0.004, { foot: 0 });
}
