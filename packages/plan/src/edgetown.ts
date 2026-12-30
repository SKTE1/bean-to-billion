import { hash2, type Rand } from "./geom";
import type { Area, GroundKind, Lot, Prop, PropKind, Vec } from "./types";

/**
 * What stands outside the city on land: small houses, and factories and warehouses around the airport and the fields of the
 * player. The blocks lie between the same street lines as the city itself. Only something to look at, but for the shop on the
 * corner of every block with houses: that is a place of the game.
 */
/** A street line of the grid: where it lies and how wide it is. */
export interface Line { at: number; w: number }

export interface Out { areas: Area[]; lots: Lot[]; props: Prop[] }
export interface Look { r: Rand; trees: readonly PropKind[]; lawn: GroundKind; /** A name for the next lot, always the same for the same block. */ next: () => string }

const box = (x0: number, z0: number, x1: number, z1: number): Vec[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const tools = (o: Out, k: Look) => ({
  prop: (kind: PropKind, x: number, z: number, s = 1, rot = 0) => { o.props.push({ kind, x, z, rot, s, seed: hash2(Math.round(x * 97), Math.round(z * 89)) }); },
  lot: (form: Lot["form"], x: number, z: number, w: number, d: number, floors = 1, face: Lot["face"] = 0) => { o.lots.push({ id: k.next(), x, z, w, d, face, district: "residential", size: "s", form, floors, seed: hash2(Math.round(x * 31), Math.round(z * 37)), prime: 0, corner: false, play: false, edge: true }); },
  tree: () => k.r.pick(k.trees),
});

/** What stands in one block, `x0`..`z1` = the space within its pavement. */
export function townBlock(o: Out, k: Look, use: "homes" | "works", x0: number, z0: number, x1: number, z1: number): void {
  if (use === "homes") homes(o, k, x0, z0, x1, z1);
  else if (z1 - z0 > 7.6) { const m = (z0 + z1) / 2; works(o, k, x0, z0, x1, m - 0.1); works(o, k, x0, m + 0.1, x1, z1); }
  else works(o, k, x0, z0, x1, z1);
}

/** Small houses in rows, each with a garden; now and then a playground instead of the back row. */
function homes(o: Out, k: Look, x0: number, z0: number, x1: number, z1: number): void {
  const { r } = k, { prop, lot, tree } = tools(o, k), n = Math.max(2, Math.floor((x1 - x0) / 1.75)), m = Math.max(1, Math.round((z1 - z0) / 2)), w = (x1 - x0) / n, d = (z1 - z0) / m, park = m > 1 && r.chance(0.16) ? r.int(0, m - 2) : -1;
  o.areas.push({ poly: box(x0, z0, x1, z1), ground: k.lawn, lift: 0.085 });
  for (let j = 0; j < m; j++) {
    const z = z0 + j * d;
    if (j === park) { prop("pitch", (x0 + x1) / 2 - 0.9, z + d / 2, 0.36, Math.PI / 2); for (let i = 0; i < 5; i++) prop(tree(), x0 + 0.4 + r.range(0, x1 - x0 - 0.8), z + r.range(0.2, 0.5), r.range(0.6, 0.85)); prop("bench", x1 - 0.9, z + d - 0.4); continue; }
    for (let i = 0; i < n; i++) {
      // The shop on the corner, on the street in front.
      if (j === m - 1 && i === n - 1) { o.lots.push({ id: k.next(), x: x1 - 0.72, z: z1 - 0.7, w: 1.4, d: 1.36, face: 0, district: "residential", size: "s", form: "row", floors: 2, seed: hash2(Math.round(x1 * 31), Math.round(z1 * 37)), prime: 0.1, corner: true, play: true, out: true }); prop(tree(), x1 - 0.9, z1 - d + 0.45, 0.7); continue; }
      const x = x0 + (i + 0.5) * w, hw = Math.min(1.2, w - 0.55) * r.range(0.88, 1);
      lot("villa", x - 0.12, z + 0.62, hw, 0.95 * r.range(0.9, 1.05), r.chance(0.55) ? 2 : 1);
      if (r.chance(0.5)) prop(tree(), x + w / 2 - 0.16, z + d - r.range(0.3, 0.5), r.range(0.5, 0.75)); else prop("bush", x + w / 2 - 0.2, z + d - 0.35, 0.8);
      if (r.chance(0.45)) prop("car", x - w / 2 + 0.32, z + d - 0.36, 1, r.chance(0.5) ? 0 : Math.PI); else if (r.chance(0.3)) prop("pool", x - 0.1, z + d - 0.36, 0.55); else if (r.chance(0.5)) prop("flowers", x - 0.2, z + d - 0.3, 1);
    }
    prop("hedge", x0 + 0.5, z + d - 0.05, 0.9); if (j < m - 1) prop("hedge", x1 - 0.5, z + d - 0.05, 0.9);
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
