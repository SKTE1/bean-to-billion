import { hash2, type Rand } from "./geom";
import type { Area, Block, GroundKind, Lot, Prop, PropKind, Road, Vec } from "./types";

/**
 * What stands outside the city on land: a net of quiet streets that fits around the airport, small houses next to the city,
 * factories and warehouses around the airport and the fields of the player, and farmland behind it. Only something to look
 * at: the game never rents or sells anything here.
 */
/** Cells between the street lines; two by two is just enough for a power field with a street around it. */
export const CELL = { x: 8, z: 6.5 } as const;
/** From the middle of a street to the kerb of a block, and how wide a street is. */
const GAP = 0.82, STREET = 1;

/** Lines `step` apart that keep clear of the stretch from `a` to `b`, which is divided in equal parts. */
export function gridLines(a: number, b: number, step: number, lo: number, hi: number): number[] {
  const out: number[] = [], n = Math.max(1, Math.floor((b - a) / step + 0.01));
  for (let x = a - step; x > lo; x -= step) out.unshift(x);
  for (let i = 0; i <= n; i++) out.push(a + ((b - a) * i) / n);
  for (let x = b + step; x < hi; x += step) out.push(x);
  return out;
}

/** What a cell is for: a field of the player, a block of the town, farmland, or not a whole cell. */
export type CellUse = "site" | "homes" | "works" | "farm" | "rest" | "none";
export interface TownDraft {
  xs: readonly number[]; zs: readonly number[]; use: CellUse[][];
  /** Cells that belong together: no street between them. */
  own: (string | undefined)[][];
  /** Where the motorway is: x + z on it. `side` = 1 when the town lies below it. */
  ring: number; side: 1 | -1;
  /** The road to the airport lies here already. */
  way: readonly Vec[];
  /** Room for a street at this spot. */
  free(x: number, z: number): boolean;
}

/** Is there a street along this piece of line, seen from the cells on both sides? */
const wanted = (a: CellUse, b: CellUse, p?: string, q?: string) => !(p && p === q) && [a, b].some((k) => k === "homes" || k === "works" || k === "site") && a !== "none" && b !== "none";

/** The streets: as long as possible, and down to the motorway where that is near. */
export function townRoads(t: TownDraft): Road[] {
  const { xs, zs, use, own } = t, out: Road[] = [];
  const onWay = (p: Vec, q: Vec) => { const x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2; return t.way.some((b, i) => { const a = t.way[i - 1]; return !!a && ((Math.abs(a[0] - b[0]) < 0.01 && Math.abs(x - a[0]) < 0.4 && z > Math.min(a[1], b[1]) && z < Math.max(a[1], b[1])) || (Math.abs(a[1] - b[1]) < 0.01 && Math.abs(z - a[1]) < 0.4 && x > Math.min(a[0], b[0]) && x < Math.max(a[0], b[0]))); }); };
  const run = (along: "x" | "z") => {
    const lines = along === "x" ? zs : xs, stops = along === "x" ? xs : zs, at = (l: number, s: number): Vec => (along === "x" ? [s, l] : [l, s]);
    lines.forEach((l, i) => {
      if (!i || i === lines.length - 1) return;
      let from: number | undefined, last = 0;
      const end = () => { if (from === undefined) return; let a = from, b = last; from = undefined;
        // To the motorway: only a short way, and nothing in between.
        const m = t.ring - l, gap = t.side > 0 ? a - m : m - b;
        if (gap > 0.6 && gap < 8.5) { let ok = true; for (let s = 0.6; s < gap - 1.2; s += 0.5) { const p = at(l, t.side > 0 ? a - s : b + s); if (!t.free(p[0], p[1])) ok = false; } if (ok) { if (t.side > 0) a = m; else b = m; } }
        out.push({ pts: [at(l, a), at(l, b)], width: STREET, kind: "motorway" });
      };
      for (let j = 0; j + 1 < stops.length; j++) {
        const c = along === "x" ? [i - 1, i].map((k) => [use[j]![k]!, own[j]![k]] as const) : [i - 1, i].map((k) => [use[k]![j]!, own[k]![j]] as const);
        const p = at(l, stops[j]!), q = at(l, stops[j + 1]!), yes = wanted(c[0]![0], c[1]![0], c[0]![1], c[1]![1]) && !onWay(p, q);
        if (yes) { from ??= stops[j]!; last = stops[j + 1]!; } else end();
      }
      end();
    });
  };
  run("x"); run("z");
  return out;
}

export interface Out { blocks: Block[]; areas: Area[]; lots: Lot[]; props: Prop[] }
export interface Look { r: Rand; trees: readonly PropKind[]; lawn: GroundKind; next: () => number }

const box = (x0: number, z0: number, x1: number, z1: number): Vec[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const tools = (o: Out, k: Look) => ({
  prop: (kind: PropKind, x: number, z: number, s = 1, rot = 0) => { o.props.push({ kind, x, z, rot, s, seed: hash2(Math.round(x * 97), Math.round(z * 89)) }); },
  lot: (form: Lot["form"], x: number, z: number, w: number, d: number, floors = 1, face: Lot["face"] = 0) => { o.lots.push({ id: `edge.${k.next()}`, x, z, w, d, face, district: "residential", size: "s", form, floors, seed: hash2(Math.round(x * 31), Math.round(z * 37)), prime: 0, corner: false, play: false, edge: true }); },
  tree: () => k.r.pick(k.trees),
});

/** One block between the streets, with a pavement around it. */
export function townBlock(o: Out, k: Look, use: "homes" | "works", X0: number, Z0: number, X1: number, Z1: number): void {
  const x0 = X0 + GAP, x1 = X1 - GAP, z0 = Z0 + GAP, z1 = Z1 - GAP;
  o.blocks.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, ground: "paving", district: "residential", pattern: "estate" });
  o.areas.push({ poly: box(x0 + 0.05, z0 + 0.05, x1 - 0.05, z1 - 0.05), ground: "paving", lift: 0.072 });
  if (use === "homes") homes(o, k, x0 + 0.3, z0 + 0.3, x1 - 0.3, z1 - 0.3);
  else if (z1 - z0 > 6.4) { const m = (z0 + z1) / 2; works(o, k, x0 + 0.25, z0 + 0.25, x1 - 0.25, m - 0.1); works(o, k, x0 + 0.25, m + 0.1, x1 - 0.25, z1 - 0.25); }
  else works(o, k, x0 + 0.25, z0 + 0.25, x1 - 0.25, z1 - 0.25);
}

/** Small houses in rows, each with a garden; now and then a playground instead of the back row. */
function homes(o: Out, k: Look, x0: number, z0: number, x1: number, z1: number): void {
  const { r } = k, { prop, lot, tree } = tools(o, k), n = Math.max(2, Math.floor((x1 - x0) / 1.75)), m = Math.max(1, Math.floor((z1 - z0) / 2.05)), w = (x1 - x0) / n, d = (z1 - z0) / m, park = r.chance(0.16) ? r.int(0, m - 1) : -1;
  o.areas.push({ poly: box(x0, z0, x1, z1), ground: k.lawn, lift: 0.085 });
  for (let j = 0; j < m; j++) {
    const z = z0 + j * d;
    if (j === park) { prop("pitch", (x0 + x1) / 2 - 0.9, z + d / 2, 0.36, Math.PI / 2); for (let i = 0; i < 5; i++) prop(tree(), x0 + 0.4 + r.range(0, x1 - x0 - 0.8), z + r.range(0.2, 0.5), r.range(0.6, 0.85)); prop("bench", x1 - 0.9, z + d - 0.4); continue; }
    for (let i = 0; i < n; i++) {
      const x = x0 + (i + 0.5) * w, hw = Math.min(1.2, w - 0.55) * r.range(0.88, 1);
      lot("villa", x - 0.12, z + 0.62, hw, 0.95 * r.range(0.9, 1.05), r.chance(0.55) ? 2 : 1);
      if (r.chance(0.5)) prop(tree(), x + w / 2 - 0.16, z + d - r.range(0.3, 0.5), r.range(0.5, 0.75)); else prop("bush", x + w / 2 - 0.2, z + d - 0.35, 0.8);
      if (r.chance(0.45)) prop("car", x - w / 2 + 0.32, z + d - 0.36, 1, r.chance(0.5) ? 0 : Math.PI); else if (r.chance(0.3)) prop("pool", x - 0.1, z + d - 0.36, 0.55); else if (r.chance(0.5)) prop("flowers", x - 0.2, z + d - 0.3, 1);
    }
    prop("hedge", x0 + 0.5, z + d - 0.05, 0.9); prop("hedge", x1 - 0.5, z + d - 0.05, 0.9);
  }
}

/** A cell that the motorway or the water cuts through: houses where a whole one fits, trees in the corners. */
export function townCorner(o: Out, k: Look, X0: number, Z0: number, X1: number, Z1: number, ok: (x: number, z: number, m: number) => boolean): void {
  const { r } = k, { prop, lot, tree } = tools(o, k), x0 = X0 + GAP + 0.3, x1 = X1 - GAP - 0.3, z0 = Z0 + GAP + 0.3, z1 = Z1 - GAP - 0.3, n = 3, m = 2, w = (x1 - x0) / n, d = (z1 - z0) / m;
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const x = x0 + (i + 0.5) * w, z = z0 + j * d;
    if (ok(x, z + d / 2, 1)) {
      lot("villa", x - 0.12, z + 0.62, Math.min(1.2, w - 0.55) * r.range(0.88, 1), 0.95 * r.range(0.9, 1.05), r.chance(0.55) ? 2 : 1);
      prop(r.chance(0.6) ? tree() : "bush", x + w / 2 - 0.16, z + d - 0.4, r.range(0.5, 0.75)); if (r.chance(0.5)) prop("car", x - w / 2 + 0.32, z + d - 0.36); else if (r.chance(0.5)) prop("hedge", x, z + d - 0.1, 0.8);
    } else for (let q = 0; q < 4; q++) { const a = x + r.range(-0.5, 0.5) * w, b = z + r.range(0, 1) * d; if (r.chance(0.6) && ok(a, b, 0.45)) prop(r.chance(0.3) ? "bush" : tree(), a, b, r.range(0.6, 0.95)); }
  }
}

/** One company on a yard. */
function works(o: Out, k: Look, x0: number, z0: number, x1: number, z1: number): void {
  const { r } = k, { prop, lot, tree } = tools(o, k), W = x1 - x0, D = z1 - z0, kind = r.weighted({ mill: 30, depot: 28, tanks: 13, cars: 13, boxes: 10, silos: 11 });
  o.areas.push({ poly: box(x0, z0, x1, z1), ground: kind === "silos" ? "dirt" : "dock", lift: 0.085 });
  const green = (a: number, b: number) => { for (let x = a; x < b; x += r.range(0.7, 1.2)) prop(r.chance(0.6) ? tree() : "bush", x, z1 - 0.2, r.range(0.5, 0.7)); };
  if (kind === "mill") {
    const w = W * 0.7, d = Math.min(3, D - 1.15); lot("works", x0 + w / 2 + 0.1, z0 + d / 2 + 0.1, w, d, 2); lot("tanks", x1 - (W - w) / 2 + 0.1, z0 + d / 2 + 0.1, W - w - 0.45, d * 0.9);
    for (let x = x0 + 0.4; x < x0 + W * 0.55; x += 0.36) if (r.chance(0.75)) prop("car", x, z1 - 0.42); green(x0 + W * 0.62, x1 - 0.2);
  } else if (kind === "depot") {
    const m = D > 4 ? 2 : 1, d = D / m; for (let i = 0; i < m; i++) lot("depot", (x0 + x1) / 2, z0 + d * (i + 0.5), W - 0.3, d - 0.2);
  } else if (kind === "tanks") lot("tanks", (x0 + x1) / 2, (z0 + z1) / 2, W - 0.4, D - 0.5);
  else if (kind === "cars") {
    // A car factory: a long hall, and what came out of it this week.
    const d = D * 0.5; lot("works", (x0 + x1) / 2, z0 + d / 2 + 0.1, W - 0.4, d, 2);
    const color = r.next(); for (let z = z0 + d + 0.62; z < z1 - 0.2; z += 0.58) for (let x = x0 + 0.35; x < x1 - 0.2; x += 0.3) if (r.chance(0.86)) o.props.push({ kind: "car", x, z, rot: 0, s: 1, seed: r.chance(0.75) ? color : r.next() });
  } else if (kind === "boxes") {
    lot("depot", x0 + W * 0.29, (z0 + z1) / 2, W * 0.5, D - 0.4);
    for (let x = x0 + W * 0.6; x < x1 - 0.2; x += 0.36) for (let z = z0 + 0.5; z < z1 - 0.4; z += 0.74) if (r.chance(0.82)) prop("container", x, z);
  } else { lot("silos", x0 + W * 0.4, z0 + D * 0.42, W * 0.7, D * 0.7); for (let i = 0; i < 4; i++) prop(tree(), r.range(x0 + W * 0.8, x1 - 0.2), z0 + 0.4 + i * (D - 0.8) / 3, r.range(0.6, 0.9)); green(x0 + 0.2, x1 - 1.4); }
}
