import type { Cents } from "./money";
import { Rng } from "./rng";
import { PRODUCTS, SHELF_MOST, type ProductId } from "./industrydata";
import { factoriesOf, makesFull, makesNow, type Factory } from "./ownwork";
import { industryStory, type IndustryState } from "./industry";
import { AIRLINES } from "./airdata";
import { groupCovers } from "./groupCash";
import { clamp, fmtM } from "./sisters";
import type { Say } from "./features";
import type { Entity, GameState } from "./types";

/**
 * Big orders from outside: more than the usual price, a last day, and a bill when you are late. An order comes before your own
 * companies, so whoever says yes to everything builds slower. Some of them come from a rival, who pays best of all.
 */
export interface Offer { id: string; product: ProductId; who: string; what: string; /** For the usual price, and what they pay for it. */ value: Cents; price: number; weeks: number; until: number; foe?: true }
export interface Order { id: string; product: ProductId; who: string; what: string; value: Cents; left: Cents; price: number; due: number; since: number; fine: Cents; foe?: true }
export const MOST_OFFERS = 3, MOST_ORDERS = 4, FINE = 0.25;

/** What a rival wants it for. */
const FOE_THING: Partial<Record<ProductId, string>> = { goods: "goods with their own name on them", chips: "halls for their next model", planes: "planes for the routes you fly too" };
const round = (x: Cents) => Math.max(1_000_000_00, Math.round(x / 1_000_000_00) * 1_000_000_00);
/** What your factories can still make for others until then: what is promised already goes off, and in "us first" what your stores count on. */
export function spareForOrder(s: GameState, p: ProductId, weeks: number): Cents {
  const a = s.industry!, shelf = p === "goods" && a.use[p] !== "all" ? Math.min(makesFull(s, p), (a.shelf?.need ?? 0) * SHELF_MOST) * weeks : 0;
  return Math.max(0, (a.stock[p] ?? 0) + makesNow(s, p) * weeks - a.orders.reduce((x, o) => x + (o.product === p ? o.left : 0), 0) - a.dues.reduce((x, d) => x + (d.product === p ? d.left : 0), 0) - shelf);
}
export type Fit = "easy" | "tight" | "no";
/** Can you make it in time? "tight" = only when your own companies wait for it. */
export function orderFits(s: GameState, o: Pick<Offer, "product" | "value" | "weeks">): Fit {
  const a = s.industry!, all = (a.stock[o.product] ?? 0) + makesNow(s, o.product) * o.weeks - a.orders.reduce((x, y) => x + (y.product === o.product ? y.left : 0), 0);
  return spareForOrder(s, o.product, o.weeks) >= o.value * 1.05 ? "easy" : all >= o.value * 1.02 ? "tight" : "no";
}
/** Does an order you took come in time as things run now? */
export function orderLate(s: GameState, o: Order): number { const now = makesNow(s, o.product), need = Math.max(0, o.left - (s.industry!.stock[o.product] ?? 0)); return now <= 0 && need > 0 ? 99 : Math.max(0, Math.ceil(need / Math.max(1, now)) - (o.due - s.week)); }

function foeFor(s: GameState, p: ProductId, rng: Rng): string | undefined {
  if (p === "chips") return s.ai?.rivals.length ? rng.pick(s.ai.rivals).name : undefined;
  if (p === "planes") return s.air ? rng.pick([...AIRLINES]).name : undefined;
  if (p === "goods") { const r = Object.values(s.chains ?? {}).flatMap((c) => (c.since !== undefined && c.rival ? [c.rival.name] : [])); return r.length ? rng.pick(r) : undefined; }
  return undefined;
}
export function takeOrder(s: GameState, a: IndustryState, e: Entity, id: string, say: Say): string | null {
  const o = a.offers.find((x) => x.id === id);
  if (!o || o.until <= s.week) return "They went to somebody else.";
  if (a.orders.length >= MOST_ORDERS) return `Your people can handle ${MOST_ORDERS} big orders at a time.`;
  if (orderFits(s, o) === "no") return "That is more than you can make in time.";
  a.offers = a.offers.filter((x) => x !== o);
  a.orders.push({ id: o.id, product: o.product, who: o.who, what: o.what, value: o.value, left: o.value, price: o.price, due: s.week + o.weeks, since: s.week, fine: round(o.value * o.price * FINE), ...(o.foe ? { foe: true as const } : {}) });
  say(`🤝 A big order from ${o.who}: ${o.what}. ${fmtM(o.value * o.price)}, ready in ${o.weeks} weeks.`, "good");
  return null;
}
export function leaveOffer(a: IndustryState, id: string): string | null { const n = a.offers.length; a.offers = a.offers.filter((x) => x.id !== id); return a.offers.length < n ? null : "They went to somebody else."; }

export function runOrders(s: GameState, a: IndustryState, e: Entity, say: Say, fee: (x: Cents) => void): void {
  const rng = Rng.fromSeed(s.seed, `industryorders:${s.week}`);
  for (const o of a.orders) {
    if (o.left <= 0) {
      a.done = (a.done ?? 0) + 1; if (o.foe) a.fed[o.product] = Math.round(clamp((a.fed[o.product] ?? 0) + 0.25, -1, 1) * 1000) / 1000;
      say(`📦 ${o.who} has everything: ${o.what}, ${o.due - s.week > 0 ? `${o.due - s.week} weeks before the last day` : "on the last day"}.`, "good");
    } else if (o.due <= s.week) {
      a.late = (a.late ?? 0) + 1; if (groupCovers(s, e, o.fine)) fee(o.fine);
      say(`📦 Too late for ${o.who}: ${fmtM(o.left)} was not ready. They send a bill of ${fmtM(o.fine)}.`, "bad", industryStory(s, `${o.who} waited for nothing`, `It was about ${o.what}. ${e.name} was not ready. "Next time we call somebody else," they say, and close the door quite loudly.`, 70));
    }
  }
  a.orders = a.orders.filter((o) => o.left > 0 && o.due > s.week);
  a.offers = a.offers.filter((o) => o.until > s.week && factoriesOf(s, o.product).some((f) => f.level > 0));
  // The boss takes what is easy, and never from a rival.
  if (a.auto && a.boss) for (const o of [...a.offers]) if (!o.foe && a.orders.length < MOST_ORDERS && orderFits(s, o) === "easy") takeOrder(s, a, e, o.id, say);
  if (s.week < a.nextOffer) return;
  a.nextOffer = s.week + rng.int(3, 8);
  const open = a.factories.filter((f: Factory) => f.level > 0);
  if (!open.length || a.offers.length >= MOST_OFFERS) return;
  const p = rng.pick(open).product, P = PRODUCTS[p], weeks = rng.int(8, 20), foe = P.rivals && rng.chance(0.28) ? foeFor(s, p, rng) : undefined, dear = Math.sqrt(a.prices[p].x);
  const value = round(makesFull(s, p) * weeks * rng.range(0.3, 0.78)), price = Math.round((rng.range(1.08, 1.3) + (foe ? 0.15 : 0)) * dear * 100) / 100, not = [...a.offers, ...a.orders].map((o) => o.who), left = P.clients.filter((c) => !not.includes(c));
  if (!left.length || (foe && not.includes(foe))) return;
  const who = foe ?? rng.pick(left);
  a.offers.push({ id: `o${a.n++}`, product: p, who, what: foe ? FOE_THING[p]! : rng.pick(P.things), value, price, weeks, until: s.week + rng.int(4, 7), ...(foe ? { foe: true as const } : {}) });
}
