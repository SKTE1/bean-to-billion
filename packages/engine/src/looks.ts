import { CITIES } from "./data/cities";
import { DISTRICT_TEMPLATES } from "./data/districts";
import { DECOR } from "./data/menu";
import type { FeatureCtx, Say } from "./features";
import { post } from "./ledger";
import { cents, type Cents } from "./money";
import type { DistrictKind, GameState, Listing, SegmentId, Shop, ShopId } from "./types";

/** Café looks: how a café looks outside and inside, and who feels at home there. */
export interface CafeLook { outside: string; inside: string }

export type LookDecision = { type: "restyle"; shopId: ShopId; look: Partial<CafeLook> };

export interface StyleDef {
  id: string;
  label: string;
  /** One short line for the player. */
  line: string;
  /** Extra price in USD, before the city's building costs. */
  cost: number;
  /** Who comes a little more (or less) often: 0.05 = 5% more. */
  guests: Partial<Record<SegmentId, number>>;
  /** Kinds of district where it fits the street: everybody comes a little more often. */
  suits: DistrictKind[];
}

/** Styles outside. Differences are small on purpose: there is no best one. */
export const OUTSIDE: StyleDef[] = [
  { id: "classic", label: "Corner café", line: "Striped awnings and a round tower.", cost: 0, guests: { tourists: 0.03, families: 0.02, snobs: -0.02 }, suits: ["old_town", "residential"] },
  { id: "loft", label: "Brick workshop", line: "Tall steel windows and lights on a line.", cost: 2500, guests: { snobs: 0.05, students: 0.03, families: -0.03 }, suits: ["university", "shopping"] },
  { id: "nordic", label: "Nordic house", line: "White boards, pale wood, a grass roof.", cost: 2000, guests: { families: 0.05, snobs: 0.02, tourists: -0.02 }, suits: ["residential", "suburb"] },
  { id: "garden", label: "Garden house", line: "A green wall and a winter garden.", cost: 5500, guests: { families: 0.05, tourists: 0.03, office: -0.02 }, suits: ["residential", "university", "suburb"] },
  { id: "retro", label: "Neon diner", line: "Round corners, bright metal, a big cup.", cost: 3000, guests: { students: 0.06, families: 0.03, snobs: -0.05 }, suits: ["university", "shopping"] },
  { id: "deco", label: "Art deco", line: "A golden sun above the door, like an old cinema.", cost: 6000, guests: { tourists: 0.06, snobs: 0.02, students: -0.02 }, suits: ["old_town", "shopping"] },
  { id: "coastal", label: "Seaside house", line: "Pastel walls and flowers over the terrace.", cost: 3500, guests: { tourists: 0.05, families: 0.03, office: -0.03 }, suits: ["old_town"] },
  { id: "pavilion", label: "Glass pavilion", line: "One thin roof, glass all round, a tree inside.", cost: 7000, guests: { office: 0.05, snobs: 0.03, students: -0.02 }, suits: ["business"] },
];

/** Styles inside. */
export const INSIDE: StyleDef[] = [
  { id: "classic", label: "Grand café", line: "Checked floor, brass and a red bench.", cost: 0, guests: { tourists: 0.03, families: 0.02, students: -0.02 }, suits: ["old_town"] },
  { id: "loft", label: "Industrial", line: "Bare brick, steel and warm bulbs.", cost: 1500, guests: { students: 0.03, snobs: 0.04, families: -0.03 }, suits: ["university", "shopping"] },
  { id: "nordic", label: "Light and calm", line: "Pale wood, paper lamps and a stove.", cost: 2500, guests: { office: 0.04, families: 0.03, tourists: -0.02 }, suits: ["residential", "business", "suburb"] },
  { id: "jungle", label: "Jungle", line: "Plants everywhere, green tiles, rattan.", cost: 4500, guests: { students: 0.04, tourists: 0.03, office: -0.02 }, suits: ["shopping"] },
  { id: "retro", label: "Diner", line: "Red booths, a juke box and neon.", cost: 3000, guests: { families: 0.05, students: 0.03, snobs: -0.05 }, suits: ["shopping", "suburb"] },
  { id: "library", label: "Reading room", line: "Books, armchairs and an open fire.", cost: 4000, guests: { students: 0.05, snobs: 0.03, office: -0.03 }, suits: ["university", "old_town"] },
  { id: "gallery", label: "Gallery", line: "Soft shapes, art and a curved counter.", cost: 5000, guests: { snobs: 0.05, office: 0.03, families: -0.04 }, suits: ["business"] },
];

const find = (all: StyleDef[], id?: string): StyleDef | undefined => all.find((x) => x.id === id);
export const outsideStyle = (id?: string): StyleDef => find(OUTSIDE, id) ?? OUTSIDE[0]!;
export const insideStyle = (id?: string): StyleDef => find(INSIDE, id) ?? INSIDE[0]!;

/** More guests on streets a style fits. */
export const SUIT_BONUS = 0.02;
/** Where a style that nobody cares about starts, so that a café in an ordinary style does as well as before. */
const START = 0.978;
/** How much one style changes the visits of one kind of guest: 1 = nothing. */
const pull = (st: StyleDef | undefined, seg: SegmentId, kind: DistrictKind): number => (st ? START + (st.guests[seg] ?? 0) + (st.suits.includes(kind) ? SUIT_BONUS : 0) : 1);
/** Factor on the visits of one kind of guest, for outside and inside together. */
export function lookDemand(shop: Pick<Shop, "look">, seg: SegmentId, kind: DistrictKind): number {
  return shop.look ? pull(find(OUTSIDE, shop.look.outside), seg, kind) * pull(find(INSIDE, shop.look.inside), seg, kind) : 1;
}
/** Factor on all visits in a street with its usual guests: to compare styles on one spot. */
export function styleFit(st: StyleDef, kind: DistrictKind): number {
  const mix = DISTRICT_TEMPLATES[kind].segmentMix;
  return (Object.keys(mix) as SegmentId[]).reduce((sum, seg) => sum + mix[seg] * pull(st, seg, kind), 0);
}

/** Extra price of a look for a new café. Without a look the builders make something simple that is in the normal price. */
export function lookCost(city: Listing["city"], look?: CafeLook): Cents {
  return look ? cents((outsideStyle(look.outside).cost + insideStyle(look.inside).cost) * CITIES[city].constructionIndex) : 0;
}

/** 0..1, always the same for the same words. */
function dice(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}
function choose(all: StyleDef[], kind: DistrictKind, x: number): string {
  const w = all.map((st) => (st.suits.includes(kind) ? 3 : 1)), sum = w.reduce((a, b) => a + b, 0);
  let at = x * sum;
  for (let i = 0; i < all.length; i++) if ((at -= w[i]!) < 0) return all[i]!.id;
  return all[0]!.id;
}
/** The look a café gets when nobody chose one (managers, scouts, older saves): often one that suits the street, always the same for a place. */
export function defaultLook(s: GameState, l: Pick<Listing, "id" | "city" | "districtId">): CafeLook {
  const kind = s.districts[l.districtId]?.kind ?? "old_town", key = `${s.seed}:${l.city}:${l.id}`;
  return { outside: choose(OUTSIDE, kind, dice(`out:${key}`)), inside: choose(INSIDE, kind, dice(`in:${key}`)) };
}

// ── Restyling ──

/** Weeks of works, and how many guests still come meanwhile. */
export const RESTYLE_WEEKS = 1, RESTYLE_TRADE = 0.5;
/** People are curious about something new: more visits for some weeks. */
export const FRESH_WEEKS = 12, FRESH_DEMAND = 1.06;
const FRESH = "Fresh new look";

/** Price to change the look of an open café; only what really changes is paid. */
export function restyleCost(shop: Pick<Shop, "city" | "sizeM2" | "decor" | "look">, look: Partial<CafeLook>): Cents {
  let usd = 0;
  if (look.outside && look.outside !== shop.look?.outside) usd += 5000 + 25 * shop.sizeM2 + outsideStyle(look.outside).cost;
  if (look.inside && look.inside !== shop.look?.inside) usd += 3000 + 0.25 * DECOR[shop.decor].costPerM2 * shop.sizeM2 + insideStyle(look.inside).cost;
  return cents(usd * CITIES[shop.city].constructionIndex);
}

export function applyLook(s: GameState, d: LookDecision, say: Say): string | null {
  const shop = s.shops[d.shopId], co = s.entities[s.mainCompanyId]!;
  if (!shop || shop.ownerId !== co.id) return "That café is not yours.";
  if (shop.status !== "open") return "The café has to be open first.";
  if ((d.look.outside && !find(OUTSIDE, d.look.outside)) || (d.look.inside && !find(INSIDE, d.look.inside))) return "The builders do not know that style.";
  if (s.modifiers.some((m) => m.shopId === shop.id && m.label === "Builders at work")) return "The builders are still at work there.";
  const cost = restyleCost(shop, d.look);
  if (cost <= 0) return "Choose something that is new for this café.";
  if (co.ledger.cash < cost) return "Not enough cash for the new look.";
  post(co, [["fixed_assets", cost], ["cash", -cost]]);
  shop.capex += cost;
  shop.look = { ...(shop.look ?? defaultLook(s, shop)), ...d.look };
  s.modifiers = s.modifiers.filter((m) => !(m.shopId === shop.id && m.label === FRESH));
  s.modifiers.push({ kind: "demand", value: RESTYLE_TRADE, weeksLeft: RESTYLE_WEEKS, shopId: shop.id, label: "Builders at work" }, { kind: "demand", value: FRESH_DEMAND, weeksLeft: RESTYLE_WEEKS + FRESH_WEEKS, shopId: shop.id, label: FRESH });
  say(`${shop.name} gets a new look. It is quiet for a week, then people come and see.`, "good");
  return null;
}
export function runLooks(_s: GameState, _c: FeatureCtx): void {}
export function ensureLooks(s: GameState): void { for (const x of Object.values(s.shops)) x.look ??= defaultLook(s, x); }
