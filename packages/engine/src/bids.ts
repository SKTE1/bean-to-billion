import { type Cents } from "./money";
import { Rng } from "./rng";
import { post } from "./ledger";
import { aiValue, bestModel } from "./ai";
import { diningValue } from "./restaurant";
import { propertyValue } from "./property";
import { hotelsValue } from "./hotel";
import { payTaxNow, taxOnGain } from "./finance";
import type { Entity, GameState, NewsItem, Story } from "./types";

type Say = (t: string, tone: NewsItem["tone"], story?: Story) => void;

/** The group companies outsiders can bid for. */
export type GroupKind = "ai" | "dining" | "property" | "hotels";
export const GROUP_KINDS: GroupKind[] = ["ai", "dining", "property", "hotels"];

export interface CompanyBid { id: string; kind: GroupKind; buyer: string; icon: string; price: Cents; week: number; expires: number }
export interface SoldCompany { kind: GroupKind; name: string; buyer: string; price: Cents; week: number }

interface Buyer { name: string; icon: string }
const PE: Buyer[] = [
  { name: "Northgate Capital", icon: "🏦" },
  { name: "Silverline Partners", icon: "💼" },
  { name: "Cobalt Equity", icon: "🔷" },
];
const BUYERS: Record<GroupKind, Buyer[]> = {
  ai: [
    { name: "Halcyon Labs", icon: "🌅" }, { name: "Meridian AI", icon: "🧭" }, { name: "Kestrel Intelligence", icon: "🦅" }, { name: "Vantage Minds", icon: "🔭" },
    { name: "Orbital Systems", icon: "🛰️" }, { name: "Prism Cloud", icon: "☁️" }, ...PE,
  ],
  dining: [{ name: "Saffron Hospitality", icon: "🍛" }, { name: "Gather & Co.", icon: "🍽️" }, { name: "Larkspur Dining", icon: "🌿" }, ...PE],
  property: [{ name: "Keystone REIT", icon: "🏛️" }, { name: "Harborline Properties", icon: "⚓" }, { name: "Granite Estates", icon: "🪨" }, ...PE],
  hotels: [{ name: "Lanterna Hotels", icon: "🏮" }, { name: "Covenant Resorts", icon: "🌴" }, { name: "Atrium Stays", icon: "🛎️" }, ...PE],
};
export const LABEL: Record<GroupKind, string> = { ai: "AI lab", dining: "restaurant group", property: "property company", hotels: "hotel group" };

const fmt = (c: Cents) => {
  const a = Math.abs(c / 100);
  return a >= 1e9 ? `$${(a / 1e9).toFixed(2)}B` : a >= 1e6 ? `$${(a / 1e6).toFixed(1)}M` : `$${Math.round(a / 1000)}K`;
};

export function groupCompanyId(s: GameState, k: GroupKind): string | undefined {
  return k === "ai" ? s.ai?.companyId : k === "dining" ? s.dining?.companyId : k === "property" ? s.property?.companyId : s.hotelGroup?.companyId;
}
const founded = (s: GameState, k: GroupKind) => (k === "ai" ? s.ai?.founded : k === "dining" ? s.dining?.founded : k === "property" ? s.property?.founded : s.hotelGroup?.founded) ?? s.week;
export function groupCoValue(s: GameState, k: GroupKind): Cents {
  return k === "ai" ? aiValue(s) : k === "dining" ? diningValue(s) : k === "property" ? propertyValue(s) : hotelsValue(s);
}
export const bidsFor = (s: GameState, k: GroupKind) => (s.bids ?? []).filter((b) => b.kind === k).sort((a, b) => b.price - a.price);

/** How keen buyers are, per buyer per week. */
function appetite(s: GameState, k: GroupKind): number {
  if (k === "ai") {
    const m = bestModel(s);
    const top = Math.max(0, ...(s.ai?.rivals ?? []).map((r) => r.score));
    if (!m) return 0;
    return 0.002 + Math.max(0, 0.012 - Math.max(0, top - m.score) * 0.0015);
  }
  return 0.003;
}

/**
 * Every buyer decides on its own whether to bid: there is no cap on how many
 * bid at once. A bid that comes in while others are open tops the best one.
 */
export function tickBids(s: GameState, rng: Rng, say: Say): void {
  s.bids = (s.bids ?? []).filter((b) => b.expires >= s.week && groupCompanyId(s, b.kind));
  for (const k of GROUP_KINDS) {
    const id = groupCompanyId(s, k);
    const e = id ? s.entities[id] : undefined;
    if (!e || e.bankrupt || s.week - founded(s, k) < 52) continue;
    const value = groupCoValue(s, k);
    if (value < 5_000_000_00) continue;
    const p = appetite(s, k);
    for (const buyer of BUYERS[k]) {
      if (s.bids.some((b) => b.kind === k && b.buyer === buyer.name)) continue;
      if (!rng.chance(p)) continue;
      const best = bidsFor(s, k)[0]?.price ?? 0;
      const [lo, hi] = k === "ai" ? [1.25, 1.7] : [1.05, 1.4];
      const raw = Math.max(value * rng.range(lo, hi), best * rng.range(1.03, 1.12));
      const price = Math.round(raw / 100_000_00) * 100_000_00;
      s.bids.push({ id: `bid${s.nextId++}`, kind: k, buyer: buyer.name, icon: buyer.icon, price, week: s.week, expires: s.week + 4 });
      const n = bidsFor(s, k).length;
      say(`💰 ${buyer.name} offers ${fmt(price)} for ${e.name}${n > 1 ? ` (${n} bids now)` : ""}.`, "good", {
        headline: n > 1 ? `Bidding war for ${e.name}` : `${buyer.name} bids for ${e.name}`,
        body: `${fmt(price)} for your ${LABEL[k]}, ${Math.round((price / Math.max(1, value) - 1) * 100)}% over what it's worth. ${n > 1 ? `${n} buyers are now bidding.` : "Four weeks to answer."}`,
        company: e.name, logo: { icon: "💰", color: "#5b3fb0" }, tag: "Bid", badge: "you", section: "coffee", importance: 90 + Math.min(6, n), kind: "sale",
      });
    }
  }
}

/** What you put into the company and get back untaxed. */
const paidIn = (co: Entity, e: Entity): Cents => Math.min(Math.max(0, co.ledger.investments), Math.max(0, -e.ledger.equity_capital));
/** What a bid leaves you: the price, minus tax on the profit, minus the cash of the company, which goes to the buyer with it. */
export function bidLeaves(s: GameState, bid: CompanyBid) {
  const co = s.entities[s.mainCompanyId]!, e = s.entities[groupCompanyId(s, bid.kind) ?? ""];
  const tax = e ? taxOnGain(co, bid.price - paidIn(co, e)) : 0, cash = Math.max(0, e?.ledger.cash ?? 0);
  return { price: bid.price, tax, cash, left: bid.price - tax - cash };
}

/** Sell the company to one bidder; every other bid on it lapses. */
export function answerBid(s: GameState, bidId: string, accept: boolean, say: Say): string | null {
  const bid = (s.bids ?? []).find((b) => b.id === bidId);
  if (!bid) return "That bid has lapsed.";
  if (!accept) { s.bids = s.bids!.filter((b) => b !== bid); return null; }
  const id = groupCompanyId(s, bid.kind);
  const e = id ? s.entities[id] : undefined;
  if (!id || !e) return "That company is gone.";
  const co = s.entities[s.mainCompanyId]!;
  const inv = paidIn(co, e);
  post(co, [["cash", bid.price], ["investments", -inv], ["other_income", -(bid.price - inv)]]);
  const tax = payTaxNow(co);
  delete s.entities[id];
  if (bid.kind === "ai") s.ai = undefined;
  if (bid.kind === "dining") {
    s.dining = undefined;
    for (const r of Object.values(s.restaurants ?? {})) if (r.ownerId === id) delete s.restaurants![r.id];
  }
  if (bid.kind === "property") {
    s.property = undefined;
    if (s.monuments) s.monuments.owned = {}; // they go with the company
    for (const b of Object.values(s.buildings ?? {})) if (b.ownerId === id) delete s.buildings![b.id];
  }
  if (bid.kind === "hotels") { s.hotelGroup = undefined; s.hotels = {}; }
  s.bids = s.bids!.filter((b) => b.kind !== bid.kind);
  s.sold = [...(s.sold ?? []), { kind: bid.kind, name: e.name, buyer: bid.buyer, price: bid.price, week: s.week }];
  say(`💰 ${e.name} is sold to ${bid.buyer} for ${fmt(bid.price)}.${tax ? ` After ${fmt(tax)} of tax you keep ${fmt(bid.price - tax)}.` : ""}`, "good", {
    headline: `${bid.buyer} buys ${e.name}`, body: `${co.name} receives ${fmt(bid.price)} for its ${LABEL[bid.kind]}${tax ? ` and pays ${fmt(tax)} of tax on the profit` : ""}.`, company: co.name,
    logo: { icon: "💰", color: "#5b3fb0" }, tag: "Sale", badge: "you", section: "coffee", importance: 96, kind: "sale",
  });
  return null;
}
