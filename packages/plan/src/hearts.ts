import { Rand, hash2 } from "./geom";
import type { Block, BuildForm, LandmarkSite, Lot, PlanDistrict, Prop } from "./types";

/** What a quarter needs of its own. A place of the game may take over such a lot, but only when the quarter gets full. */
export const HEART_FORMS = ["church", "school", "market", "clinic", "firehouse", "cinema"] as const satisfies readonly BuildForm[];
export const isHeart = (l: Pick<Lot, "form">): boolean => (HEART_FORMS as readonly string[]).includes(l.form);

export interface HeartDraft {
  seed: number; blocks: readonly Block[]; lots: Lot[]; props: Prop[];
  /** What already gives a part of the city a face: monuments, company buildings and stadiums. */
  seen: readonly { x: number; z: number }[];
  landmarks: readonly LandmarkSite[];
  /** Is this point on the map, well away from the edge and the water? */
  inside: (x: number, z: number) => boolean;
  /** Nothing else may lie here: water, a boulevard, a bridge. */
  free: (x: number, z: number, w: number, d: number) => boolean;
  scarce: (d: PlanDistrict) => boolean;
  /** For the outer quarter, made later: the number of the first new building, and how many hearts at most. */
  first?: number; most?: number;
}
export interface Heart { x: number; z: number; square: boolean; lots: string[] }

/** How far two hearts lie apart at least, and how far a building may stand from the middle of its quarter. */
const APART = 14.5, REACH = 11;
/** Smallest ground: shorter side and area. */
const ROOM: Record<(typeof HEART_FORMS)[number], [number, number]> = { church: [1.8, 4.4], school: [1.9, 5.4], market: [1.8, 4.4], clinic: [1.7, 3.4], firehouse: [1.7, 3.2], cinema: [1.6, 3] };
/** And the ground of a new one. */
const PLOT: Record<(typeof HEART_FORMS)[number], [number, number]> = { church: [1.9, 2.5], school: [2.3, 2.5], market: [2, 2.3], clinic: [1.8, 2], firehouse: [1.9, 1.9], cinema: [1.7, 1.9] };

/**
 * Every quarter gets a heart: around a small square or park there is a church (or what the city has instead), a school, a
 * market and something more. Without them a part of the city far from the monuments is only rows of houses. Nothing of the
 * game disappears for it: a building on the square is new and only something to look at, the others stand on lots that keep
 * their name and can still be used.
 */
export function addHearts(d: HeartDraft): Heart[] {
  const r = new Rand(d.seed * 31 + 9), hearts: Heart[] = [], at = d.seen.map((q) => [q.x, q.z] as const), points = [...at];
  /** The kind the city has the fewest of comes first, so that every city has them all. */
  const count = { clinic: 0, firehouse: 0, cinema: 0 }, rare = () => (["clinic", "firehouse", "cinema"] as const).slice().sort((a, b) => count[a] - count[b]);
  // Hills, dunes and the big things of a city are props too: how far each of them reaches.
  const big = d.props.flatMap((p) => { const far = p.kind === "hill" || p.kind.endsWith("hill") ? 4.6 * p.s : p.kind === "x_dune" ? 1.6 * p.s : /aqueduct|wall|gravel|lighthouse/.test(p.kind) ? 3.4 : 0; return far ? [{ x: p.x, z: p.z, far }] : []; });
  const clearOf = (x: number, z: number, w: number, dd: number) => big.every((p) => Math.hypot(Math.max(0, Math.abs(p.x - x) - w / 2), Math.max(0, Math.abs(p.z - z) - dd / 2)) > p.far);
  let extra = d.first ?? 0;
  /** A new building, only to look at, on ground where nothing stands. */
  const build = (h: Heart, form: (typeof HEART_FORMS)[number], x: number, z: number, w: number, dd: number, district: PlanDistrict) => {
    clear(d.props, x, z, w / 2 + 0.3, dd / 2 + 0.45); const id = `heart.${extra++}`; h.lots.push(id); if (form in count) count[form as keyof typeof count]++;
    d.lots.push({ id, x, z, w, d: dd, face: 0, district, size: "m", form, floors: form === "church" ? 1 : 2, seed: hash2(Math.round(x * 31), Math.round(z * 37)), prime: 0, corner: false, play: false, edge: true });
  };
  /** Room between the houses of a quarter with gardens, as close to the street in front as it goes. */
  const gap = (h: Heart, w: number, dd: number): [Block, number, number] | undefined => {
    let best: [Block, number, number] | undefined, low = 9;
    for (const { b } of blocks) {
      if ((b.pattern !== "garden" && b.pattern !== "park") || Math.hypot(b.x - h.x, b.z - h.z) > 12) continue;
      const own = d.lots.filter((l) => Math.abs(l.x - b.x) < (b.w + l.w) / 2 && Math.abs(l.z - b.z) < (b.d + l.d) / 2);
      for (let x = b.x - b.w / 2 + w / 2 + 0.35; x <= b.x + b.w / 2 - w / 2 - 0.35; x += 0.25) for (let z = b.z + b.d / 2 - dd / 2 - 0.35; z >= b.z - b.d / 2 + dd / 2 + 0.35; z -= 0.25) {
        // The path of a park runs from corner to corner.
        if (b.pattern === "park" && Math.abs(x - b.x - (z - b.z)) < (w + dd) / 2 + 0.3) continue;
        const c = Math.hypot(x - h.x, z - h.z) * 0.4 + (b.z + b.d / 2 - z - dd / 2); if (c >= low || own.some((l) => Math.abs(l.x - x) < (l.w + w) / 2 + 0.14 && Math.abs(l.z - z) < (l.d + dd) / 2 + 0.14) || !d.free(x, z, w + 0.2, dd + 0.2) || !clearOf(x, z, w, dd)) continue;
        low = c; best = [b, x, z];
      }
    }
    return best;
  };
  const open = (b: Block) => (b.pattern === "park" || b.pattern === "plaza") && Math.min(b.w, b.d) > 3.9 && !d.lots.some((l) => Math.abs(l.x - b.x) < b.w / 2 && Math.abs(l.z - b.z) < b.d / 2) && !d.landmarks.some((l) => Math.hypot(l.x - b.x, l.z - b.z) < 5 + Math.max(l.w, l.d) / 2);
  const blocks = d.blocks.filter((b) => d.inside(b.x, b.z)).map((b) => ({ b, square: open(b) }));
  while (hearts.length < (d.most ?? 16)) {
    let best: (typeof blocks)[number] | undefined, most = APART;
    for (const q of blocks) { let far = q.square ? 5 : 0, near = Infinity; for (const [x, z] of points) near = Math.min(near, Math.hypot(q.b.x - x, q.b.z - z)); far += near; if (near > 9 && far > most) { most = far; best = q; } }
    if (!best) break;
    const { b, square } = best, h: Heart = { x: b.x, z: b.z, square, lots: [] }; points.push([b.x, b.z]); hearts.push(h);
    const want: (typeof HEART_FORMS)[number][] = b.district === "business" ? rare() : ["church", "school", "market", rare()[0]!];
    if (square && want[0] === "church") {
      // The church stands on the square itself, on the right, so that the open part lies in front of it.
      const w = 1.9, dd = Math.min(2.7, b.d - 1.4), x = b.pattern === "park" ? b.x + b.w * 0.23 : b.x + b.w / 2 - w / 2 - 0.4, z = b.pattern === "park" ? b.z - b.d * 0.2 : b.z - 0.1;
      if (d.free(x, z, w, dd) && clearOf(x, z, w, dd)) {
        want.shift(); build(h, "church", x, z, w, dd, b.district);
        const px = b.x - b.w * 0.25, pz = b.z + b.d * 0.24; if (d.free(px, pz, 1.8, 1.4) && clearOf(px, pz, 1.8, 1.4)) { clear(d.props, px, pz, 1.1, 0.9); d.props.push({ kind: b.pattern === "park" ? "playground" : "stalls", x: px, z: pz, rot: 0, s: 1, seed: r.next() }); }
      }
    }
    for (const form of want) {
      const [side, area] = ROOM[form]; let lot: Lot | undefined, low = REACH;
      for (const l of d.lots) {
        if (!l.play || l.site || l.edge || l.arena !== undefined || l.form === "tower" || l.form === "villa" || l.form === "empty" || l.face > 1 || isHeart(l)) continue;
        if (Math.min(l.w, l.d) < side || l.w * l.d < area || !d.inside(l.x, l.z) || (l.size === "l" && d.scarce(l.district))) continue;
        const c = Math.hypot(l.x - b.x, l.z - b.z) + (l.size === "l" ? 1.5 : 0) + l.prime * 2; if (c < low) { low = c; lot = l; }
      }
      if (!lot) { const [w, dd] = PLOT[form], at = h.lots.length < 3 && b.district !== "business" ? gap(h, w, dd) : undefined; if (at) build(h, form, at[1], at[2], w, dd, at[0].district); continue; }
      if (form in count) count[form as keyof typeof count]++;
      clear(d.props, lot.x, lot.z, lot.w / 2, lot.d / 2); lot.form = form; lot.floors = form === "school" || form === "clinic" ? 3 : 2; h.lots.push(lot.id);
    }
  }
  return hearts.filter((h) => h.lots.length);
}
/** Take small things out of a rectangle. */
function clear(props: Prop[], x: number, z: number, hw: number, hd: number): void { let n = 0; for (const p of props) if (Math.abs(p.x - x) > hw || Math.abs(p.z - z) > hd) props[n++] = p; props.length = n; }
