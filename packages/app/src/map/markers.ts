import { partOpen, type GameState } from "@b2b/engine";
import { uv, type CityPlan, type PlanDistrict, type SiteId } from "@b2b/plan";
import type { IconName } from "../ui/Icon";
import type { MapPin, PinKind } from "./scene";

/**
 * Which markers show at which zoom, how much they say, and which ones join in a group. Pure: the result depends on the
 * zoom and the filter only, never on where the map is, so nothing has to be worked out while the map moves.
 * All positions are pixels at zoom 1, measured from the middle of the world; multiply by the zoom.
 */
export type Filter = "all" | "mine" | "cafes" | "restaurants" | "hotels" | "buildings" | "stores" | "clubs" | "rent" | "buy" | "land" | "rivals" | "sights" | `site:${SiteId}`;
export interface FilterDef { id: Filter; label: string; icon: IconName }
/** Kinds of places. The fixed buildings of the town come from the map itself: each is a choice of its own. */
export const YOURS: readonly FilterDef[] = [
  { id: "mine", label: "All yours", icon: "pin" }, { id: "cafes", label: "Cafés", icon: "cup" }, { id: "restaurants", label: "Restaurants", icon: "restaurant" },
  { id: "hotels", label: "Hotels", icon: "hotel" }, { id: "buildings", label: "Buildings", icon: "homes" }, { id: "stores", label: "Stores", icon: "cart" }, { id: "clubs", label: "Clubs", icon: "trophy" },
];
export const AROUND: readonly FilterDef[] = [
  { id: "rent", label: "To rent", icon: "key" }, { id: "buy", label: "For sale", icon: "tag" }, { id: "land", label: "Land", icon: "land" },
  { id: "rivals", label: "Rivals", icon: "swords" }, { id: "sights", label: "Sights", icon: "monument" },
];
/** The kinds that exist for this player already. */
export function kindsNow(game: GameState): { yours: FilterDef[]; around: FilterDef[] } {
  const on = { restaurants: "dining", hotels: "hotels", buildings: "property", stores: "stores", clubs: "sports", buy: "property", land: "property", sights: "property" } as const;
  const show = (f: FilterDef) => (f.id === "rivals" ? !game.parts || Object.keys(game.shops).length > 0 : !(f.id in on) || partOpen(game, on[f.id as keyof typeof on]));
  return { yours: YOURS.filter(show), around: AROUND.filter(show) };
}
export const townFilters = (pins: readonly MapPin[]): FilterDef[] => pins.flatMap((p) => ("site" in p.at ? [{ id: `site:${p.at.site}` as const, label: p.name, icon: p.icon }] : []));

/** Markers of one family can join in a group; institutions and sights always stand for themselves. */
export type Family = "mine" | "offers" | "rivals" | "site" | "sight";
const FAMILY: Record<PinKind, Family> = { mine: "mine", rent: "offers", buy: "offers", land: "offers", rival: "rivals", site: "site", sight: "sight" };
export const familyOf = (p: MapPin): Family => FAMILY[p.kind];

export function inFilter(p: MapPin, f: Filter): boolean {
  if (f === "all") return true;
  switch (f) {
    case "mine": return p.kind === "mine" || !!p.own;
    case "cafes": return p.kind === "mine" && p.place.kind === "shop";
    case "restaurants": return p.kind === "mine" && p.place.kind === "restaurant";
    case "hotels": return p.kind === "mine" && p.place.kind === "hotel";
    case "buildings": return p.kind === "mine" && p.place.kind === "building";
    case "stores": return p.kind === "mine" && p.place.kind === "chain";
    case "clubs": return p.kind === "mine" && p.place.kind === "club";
    case "rivals": return p.kind === "rival";
    case "sights": return p.kind === "sight";
    case "rent": case "buy": case "land": return p.kind === f;
    default: return "site" in p.at && `site:${p.at.site}` === f;
  }
}

/** What a filter leaves on the map: its own kind, and what is yours as a small dot. */
export const showsWith = (p: MapPin, f: Filter): boolean => inFilter(p, f) || inFilter(p, "mine");

export interface Mark { pin: MapPin; x: number; y: number }

/** dot = small and without an icon, plate = icon, full = icon with text next to it. */
export type Form = "dot" | "plate" | "full";
export interface Shown {
  /** Key of the pin; a group carries the key of its most important member. */
  key: string;
  x: number; y: number;
  form: Form;
  small: boolean;
  /** Side of the text. */
  side: "right" | "left";
  /** A longer pole, so that the marker looks over its neighbour. */
  lift: number;
  /** What it covers, in pixels around its point. */
  box: readonly [x0: number, y0: number, x1: number, y1: number];
  /** All members, when this is a group. */
  group?: string[];
}

// ───────────────────────── Zoom steps ─────────────────────────

/** The zoom is cut into steps of about 16%; within a step the markers stay as they are. */
const STEP = 0.22;
export const zoomOf = (step: number) => Math.pow(2, step * STEP);
/** Step of a zoom. Stays at `now` until the zoom has clearly left it, so that a trembling finger does not make markers flicker. */
export function stepOf(zoom: number, now?: number): number {
  if (now !== undefined && zoom > zoomOf(now) * 0.985 && zoom < zoomOf(now + 1) * 1.015) return now;
  return Math.floor(Math.log2(zoom) / STEP + 1e-6);
}

// ───────────────────────── Sizes ─────────────────────────

/** Height of the point below the plate. */
export const POINT = 8;
/** Poles a marker can stand on when it has no room lower down. */
const LIFTS = [0, 18, 36, 54];
const HIGHER = [18, 36, 54, 72, 90, 108, 126];
/** Your own places and the buildings you visit most are the biggest; what is on offer is smaller; rivals are only a mark. Same sizes as in map.css. */
const PLATE: Record<PinKind, readonly [near: number, far: number]> = { mine: [50, 42], site: [48, 42], sight: [42, 36], rent: [40, 34], buy: [40, 34], land: [40, 34], rival: [24, 24] };
export const plateOf = (k: PinKind, small: boolean) => PLATE[k][small ? 1 : 0];
const DOT = 18;
/** Width of a plate with a number next to it. */
export const groupWidth = (plate: number, n: number) => plate + 10 + String(n).length * 9.5;

/** Further out than this the map is about the town: its fixed buildings, by name. Closer in come your places and what is on offer. */
export const FAR = 0.8;
/** With only a few places of your own there is room for their signs from afar as well. */
const FEW = 4;
/** From here on everything on the map can carry its text. Further out it is all names of the fixed buildings or none: a few signs with a name among others without one look like a mistake. */
export const NAMES = 1.12;
/** From which zoom a kind shows at all, with its icon, and with its text. Choosing it in the filter shows it at any zoom. */
const FROM: Record<PinKind, readonly [number, number, number]> = {
  mine: [0, 0, NAMES], site: [0, 0, 0], sight: [0, 0, NAMES], rent: [FAR, FAR, 1.3], buy: [FAR, FAR, 1.3], land: [FAR, FAR, 1.3], rival: [FAR, FAR, 1.9],
};
/** Places of one family closer than this (pixels) become one group: few markers when far out. */
const reach = (z: number) => (z < 0.58 ? 74 : z < 0.8 ? 54 : 0);
/** Below this zoom the names of the districts show. */
export const DISTRICT_ZOOM = FAR;

export const rankOf = (p: MapPin): number =>
  (p.badge ? 45 : 0) + (p.own ? 25 : 0) + ({ mine: 100, sight: 66, site: 92, rent: p.prime ? 60 : 50, buy: 48, land: 44, rival: 10 })[p.kind];

/** `part`: a piece that sticks out of a marker (its pole, its red number), not the sign itself. */
interface Box { x0: number; y0: number; x1: number; y1: number; of: Shown | null; part?: true }
/** The red number on the corner of a sign, as in map.css: nobody may cover it. */
const badgeOn = (b: Box): Box => ({ x0: b.x1 - 12, x1: b.x1 + 8, y0: b.y0 - 8, y1: b.y0 + 11, of: b.of, part: true });
const GAP = 4;
const meet = (a: Box, b: Box) => a.x0 < b.x1 + GAP && b.x0 < a.x1 + GAP && a.y0 < b.y1 + GAP && b.y0 < a.y1 + GAP;

export interface District { name: string; x: number; y: number; /** Is this point part of the city, and not water? */ dry?: (x: number, y: number) => boolean }
export interface Arranged { shown: Shown[]; districts: District[] }

/** Work out one zoom step. `measure` tells how wide the text of a marker is. */
export function arrange(marks: readonly Mark[], step: number, filter: Filter, measure: (p: MapPin) => number, districts: readonly District[] = []): Arranged {
  const z = zoomOf(step), small = z < FAR, far = small && filter === "all";
  const mine = marks.reduce((a, m) => a + (m.pin.kind === "mine" ? 1 : 0), 0);
  // The stadiums of others wait until the map is close, like what is on offer.
  const from = (p: MapPin, i: 0 | 1 | 2) => FROM[p.kind === "sight" && "lot" in p.at ? "rent" : p.kind][i] * (filter === "all" ? 1 : i === 2 ? 0.62 : 0) * (p.kind === "mine" && mine <= FEW ? 0.62 : 1);
  // Only a dot: what is yours next to another choice, and your many places from afar.
  const quiet = (p: MapPin) => (filter === "all" ? far && p.kind === "mine" && mine > FEW : !inFilter(p, filter));
  const sites = marks.filter((m) => m.pin.kind === "site").map((m) => m.x), middle = (Math.min(...sites) + Math.max(...sites)) / 2;
  // From afar every fixed building shows anyway: a red number there does not push the signs around it away.
  const rank = (p: MapPin) => rankOf(far && p.kind === "site" ? { ...p, badge: undefined } : p) + (quiet(p) ? -500 : far && p.kind === "site" ? 200 : 0);
  const all = marks.filter((m) => showsWith(m.pin, filter) && z >= from(m.pin, 0) - 1e-6)
    .sort((a, b) => rank(b.pin) - rank(a.pin) || b.y - a.y || (a.pin.key < b.pin.key ? -1 : 1));

  // Neighbours of one family join while the map is far out…
  let teams: Mark[][] = [];
  for (const m of all) {
    const f = familyOf(m.pin), r = reach(z);
    const near = r && f !== "site" && f !== "sight" && !quiet(m.pin) ? teams.find((t) => familyOf(t[0]!.pin) === f && !quiet(t[0]!.pin) && Math.hypot(t[0]!.x - m.x, t[0]!.y - m.y) * z < r) : undefined;
    if (near) near.push(m); else teams.push([m]);
  }
  // …and closer in only when there is no room for one of them. Then start again with the new group.
  for (let round = 0; ; round++) {
    const got = place(teams, round < 60);
    if ("shown" in got) return got;
    teams = teams.filter((t) => t !== got.from).map((t) => (t === got.into ? [...t, ...got.from] : t));
  }

  function place(list: readonly Mark[][], join: boolean): Arranged | { from: Mark[]; into: Mark[] } {
    const boxes: Box[] = [], shown: Shown[] = [], tall: { s: Shown; m: Mark; box: Box; red: Box | null }[] = [];
    const free = (b: Box) => !boxes.some((o) => o.of !== b.of && meet(o, b));
    // The most important first; whole groups before single places of the same kind.
    for (const t of [...list].sort((a, b) => rank(b[0]!.pin) + Math.min(9, b.length) - rank(a[0]!.pin) - Math.min(9, a.length))) {
      const m = t[0]!, k = m.pin.kind, plate = plateOf(k, small), n = t.length;
      const x = t.reduce((a, q) => a + q.x, 0) / n, y = t.reduce((a, q) => a + q.y, 0) / n;
      const form: Form = n > 1 || (!quiet(m.pin) && z >= from(m.pin, 1) - 1e-6) ? "plate" : "dot";
      const s: Shown = { key: m.pin.key, x, y, form, small, side: "right", lift: 0, box: [0, 0, 0, 0], ...(n > 1 ? { group: t.map((q) => q.pin.key) } : {}) };
      const w = form === "dot" ? DOT : n > 1 ? groupWidth(plate, n) : plate, h = form === "dot" ? DOT : plate, up = form === "dot" || n > 1 ? -h / 2 : POINT;
      const box = (lift: number): Box => ({ x0: x * z - w / 2, x1: x * z + w / 2, y1: y * z - up - lift, y0: y * z - up - lift - h, of: s });
      const red = form !== "dot" && t.some((q) => q.pin.badge), clear = (b: Box) => free(b) && (!red || free(badgeOn(b)));
      // A long pole needs free sight as well: it never runs over the sign of a neighbour.
      const pole = (lift: number): Box => ({ x0: x * z - 1, x1: x * z + 1, y0: y * z - up - lift, y1: y * z - GAP, of: s, part: true });
      const lift = (form === "plate" && n === 1 && k !== "rival" ? LIFTS : [0]).find((l) => clear(box(l)) && (!l || free(pole(l))))
        // From afar no fixed building is ever left out: its sign climbs until there is room, if it can without crossing another.
        ?? (far && k === "site" ? HIGHER.find((l) => clear(box(l)) && free(pole(l))) ?? HIGHER.find((l) => clear(box(l))) : undefined);
      if (lift === undefined) {
        const f = familyOf(m.pin);
        if (join && form !== "dot" && f !== "site" && f !== "sight") {
          const into = list.filter((o) => o !== t && !quiet(o[0]!.pin) && familyOf(o[0]!.pin) === f && shown.some((q) => q.key === o[0]!.pin.key))
            .map((o) => ({ o, d: Math.hypot(o[0]!.x - m.x, o[0]!.y - m.y) * z })).sort((a, b) => a.d - b.d)[0];
          if (into && into.d < 96) return { from: t, into: into.o };
        }
        continue; // the important one wins
      }
      s.lift = lift;
      const b = box(lift), corner = red ? badgeOn(b) : null;
      if (lift) boxes.push(pole(lift));
      if (corner) boxes.push(corner);
      boxes.push(b); shown.push(s);
      if (form === "plate" && n === 1 && z >= from(m.pin, 2) - 1e-6) tall.push({ s, m, box: b, red: corner });
    }
    // The texts, wherever they fit next to their icon.
    // From afar they point to the middle of the town, away from the edge of the screen.
    const name = ({ s, m, box: b, red }: (typeof tall)[number]): boolean => {
      const w = measure(m.pin);
      for (const side of far && m.x > middle ? (["left", "right"] as const) : (["right", "left"] as const)) {
        const t: Box = side === "right" ? { ...b, x1: b.x1 + w } : { ...b, x0: b.x0 - w };
        if (!free(t) || red && !free(badgeOn(t))) continue;
        s.form = "full"; s.side = side; boxes[boxes.indexOf(b)] = t;
        if (red) boxes[boxes.indexOf(red)] = badgeOn(t);
        return true;
      }
      return false;
    };
    const fixed = z < NAMES - 1e-6 ? tall.filter((t) => t.m.pin.kind === "site") : [], before = [...boxes];
    if (!fixed.every(name)) { boxes.splice(0, boxes.length, ...before); for (const { s } of fixed) { s.form = "plate"; s.side = "right"; } }
    for (const t of tall) if (!fixed.includes(t)) name(t);
    // Then the names of the districts look for a quiet spot near their middle.
    const names: District[] = [];
    if (z < DISTRICT_ZOOM) for (const d of districts) {
      const w = d.name.length * 9.4 + 8;
      const spot = [[0, 0], [0, -26], [0, 26], [-34, -14], [34, 14], [0, -52], [0, 52], [-56, 0], [56, 0], [0, -78], [0, 78]].map(([dx, dy]): Box => ({ x0: d.x * z + dx! - w / 2, x1: d.x * z + dx! + w / 2, y0: d.y * z + dy! - 9, y1: d.y * z + dy! + 9, of: null })).find((b) => free(b) && (d.dry?.((b.x0 + b.x1) / 2 / z, (b.y0 + b.y1) / 2 / z) ?? true));
      if (!spot) continue;
      boxes.push(spot); names.push({ name: d.name, x: (spot.x0 + spot.x1) / 2 / z, y: (spot.y0 + spot.y1) / 2 / z });
    }
    for (const b of boxes) if (b.of && !b.part) b.of.box = [b.x0 - b.of.x * z, b.y0 - b.of.y * z, b.x1 - b.of.x * z, b.y1 - b.of.y * z];
    return { shown, districts: names };
  }
}

/** Where to fly when a group is tapped: its middle, and a zoom at which its members stand apart. */
export function openGroup(members: readonly Mark[], zoom: number, w: number, h: number): { x: number; y: number; zoom: number } {
  const xs = members.map((m) => m.x), ys = members.map((m) => m.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const fit = Math.min((w - 110) / Math.max(1, x1 - x0), (h - 330) / Math.max(1, y1 - y0));
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, zoom: Math.min(2.6, Math.max(zoom * 1.35, Math.min(fit, 1.7))) };
}

/**
 * Where the map opens (pixels at zoom 1). Usually at the best view of the city (`best`); when none of your places can be
 * seen from there, at the place of yours with the most others around it. With another choice on the map it is about those
 * places. Null = the best view.
 */
export function firstLook(marks: readonly Mark[], filter: Filter, best: { x: number; y: number }, w: number, h: number): { x: number; y: number } | null {
  const near = (a: { x: number; y: number }, m: Mark) => Math.abs(a.x - m.x) < w / 2 - 30 && Math.abs(a.y - m.y) < h / 2 - 110;
  const mine = marks.filter((m) => (filter === "all" ? m.pin.kind === "mine" : inFilter(m.pin, filter)));
  if (!mine.length || mine.some((m) => near(best, m))) return null;
  let top = mine[0]!, most = 0;
  for (const a of mine) { const n = mine.filter((m) => near(a, m)).length; if (n > most) { most = n; top = a; } }
  return { x: top.x, y: top.y };
}

/** Middle of every quarter: where most of its houses stand together. A district with two far parts gets two names. */
export function districtSpots(plan: CityPlan): { kind: PlanDistrict | "suburb"; x: number; z: number }[] {
  const out: { kind: PlanDistrict | "suburb"; x: number; z: number }[] = [];
  for (const kind of ["old_town", "business", "university", "residential", "shopping", "suburb"] as const) {
    let lots = plan.lots.filter((l) => (kind === "suburb" ? l.out && l.play : !l.out && l.district === kind && inMap(plan, l.x, l.z)));
    const total = lots.length;
    for (let i = 0; i < 2 && lots.length > Math.max(12, total * 0.25); i++) {
      let best = lots[0]!, most = -1;
      for (let k = 0; k < lots.length; k += 3) { const a = lots[k]!, n = lots.reduce((s, b) => s + (Math.hypot(a.x - b.x, a.z - b.z) < 9 ? 1 : 0), 0); if (n > most) { most = n; best = a; } }
      const near = lots.filter((b) => Math.hypot(best.x - b.x, best.z - b.z) < 9);
      const x = near.reduce((a, b) => a + b.x, 0) / near.length, z = near.reduce((a, b) => a + b.z, 0) / near.length;
      out.push({ kind, x, z });
      // So far that both names are never read at once on a phone.
      lots = lots.filter((b) => Math.hypot(x - b.x, z - b.z) > 55);
    }
  }
  return out;
}
const inMap = (p: CityPlan, x: number, z: number) => { const [u, v] = uv(x, z); return Math.abs(u) < p.w / 2 - 4 && Math.abs(v) < p.h / 2 - 5; };
