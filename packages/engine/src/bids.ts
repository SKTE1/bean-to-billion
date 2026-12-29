import { type Cents } from "./money";
import { Rng } from "./rng";
import { post } from "./ledger";
import { aiValue, bestModel } from "./ai";
import { diningValue } from "./restaurant";
import { propertyValue } from "./property";
import { hotelsValue } from "./hotel";
import { payTaxNow, taxOnGain } from "./finance";
import { myChains, releaseChain, storesValue } from "./stores";
import { leave, myClubs, sportsValue } from "./clubs";
import { airValue } from "./air";
import { energyValue } from "./energy";
import { industryValue } from "./industry";
import { megaValue } from "./mega";
import type { Entity, GameState, GroupSector, NewsItem, Story } from "./types";

type Say = (t: string, tone: NewsItem["tone"], story?: Story) => void;

/** The group companies outsiders can bid for. */
export type GroupKind = GroupSector;
export const GROUP_KINDS: GroupKind[] = ["ai", "dining", "property", "hotels", "stores", "sports", "air", "energy", "mega", "industry"];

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
  stores: [{ name: "Fairmile Retail", icon: "🛒" }, { name: "Colonnade Group", icon: "🏬" }, { name: "Marchand & Fils", icon: "🧺" }, ...PE],
  sports: [{ name: "Laurel Sports", icon: "🏅" }, { name: "Grandstand Partners", icon: "🏟️" }, ...PE],
  air: [{ name: "Skyway Holdings", icon: "🛩️" }, { name: "Meridian Wings", icon: "🌍" }, ...PE],
  mega: [{ name: "Fund of the Seven Emirs", icon: "🏜️" }, { name: "Northern Pension", icon: "🏔️" }, ...PE],
  industry: [{ name: "Ironwood Works", icon: "🏭" }, { name: "Castell Forges", icon: "🔩" }, ...PE],
  energy: [{ name: "Atlas Oil", icon: "🛢️" }, { name: "Polder Power", icon: "⚡" }, ...PE],
  hotels: [{ name: "Lanterna Hotels", icon: "🏮" }, { name: "Covenant Resorts", icon: "🌴" }, { name: "Atrium Stays", icon: "🛎️" }, ...PE],
};
export const LABEL: Record<GroupKind, string> = { ai: "AI lab", dining: "restaurant group", property: "property company", hotels: "hotel group", stores: "chains of stores", sports: "sports clubs", air: "airline", energy: "energy company", mega: "megaprojects", industry: "factories" };

const fmt = (c: Cents) => {
  const a = Math.abs(c / 100);
  return a >= 1e9 ? `$${(a / 1e9).toFixed(2)}B` : a >= 1e6 ? `$${(a / 1e6).toFixed(1)}M` : `$${Math.round(a / 1000)}K`;
};

/** The part of the game that belongs to each kind of company. */
const partOf = (s: GameState, k: GroupKind): { companyId: string; founded: number } | undefined => ({ ai: s.ai, dining: s.dining, property: s.property, hotels: s.hotelGroup, stores: s.storeGroup, sports: s.sportGroup, air: s.air, energy: s.energy, mega: s.mega, industry: s.industry })[k];
export const groupCompanyId = (s: GameState, k: GroupKind): string | undefined => partOf(s, k)?.companyId;
const founded = (s: GameState, k: GroupKind) => partOf(s, k)?.founded ?? s.week;
const VALUE: Record<GroupKind, (s: GameState) => Cents> = { ai: (s) => aiValue(s), dining: (s) => diningValue(s), property: (s) => propertyValue(s), hotels: (s) => hotelsValue(s), stores: (s) => storesValue(s), sports: (s) => sportsValue(s), air: (s) => airValue(s), energy: (s) => energyValue(s), mega: (s) => megaValue(s), industry: (s) => industryValue(s) };
export const groupCoValue = (s: GameState, k: GroupKind): Cents => VALUE[k](s);
export const bidsFor = (s: GameState, k: GroupKind) => (s.bids ?? []).filter((b) => b.kind === k).sort((a, b) => b.price - a.price);

/** Buyers want to see a full year of a company, and look from this value. */
const SEE_WEEKS = 52, FROM_VALUE = 5_000_000_00;
/** Did you put this company up for sale? Only then somebody makes an offer. */
export const onSale = (s: GameState, k: GroupKind): boolean => s.onSale?.[k] !== undefined && !!groupCompanyId(s, k);
/** Why no offer can come yet, for a company that is up for sale. */
export function saleWaits(s: GameState, k: GroupKind): { weeks: number } | { value: Cents } | null {
  const age = s.week - founded(s, k);
  return age < SEE_WEEKS ? { weeks: SEE_WEEKS - age } : groupCoValue(s, k) < FROM_VALUE ? { value: FROM_VALUE } : null;
}
/** Up for sale, or not any more: then open offers are off the table too. */
export function setOnSale(s: GameState, k: GroupKind, on: boolean): string | null {
  if (!groupCompanyId(s, k)) return "You don't have that company.";
  const next = { ...s.onSale };
  if (on) next[k] = next[k] ?? s.week;
  else { delete next[k]; s.bids = (s.bids ?? []).filter((b) => b.kind !== k); }
  s.onSale = next;
  return null;
}

/** Chance that some buyer calls in a week. A lab without a good model gets fewer calls. */
function appetite(s: GameState, k: GroupKind): number {
  if (k !== "ai") return 0.3;
  const m = bestModel(s), top = Math.max(0, ...(s.ai?.rivals ?? []).map((r) => r.score));
  return m ? 0.15 + Math.max(0, 0.25 - Math.max(0, top - m.score) * 0.03) : 0.08;
}
/** What a first offer is, as part of the value, and where a bidding war ends. You came to them, so it is around what the company is worth. */
const OFFER: Record<"ai" | "other", { from: number; to: number; most: number }> = { ai: { from: 0.95, to: 1.3, most: 1.5 }, other: { from: 0.9, to: 1.12, most: 1.25 } };

/**
 * Only for a company you put up for sale. Every buyer decides on its own whether to bid: there is no cap on how
 * many bid at once. A bid that comes in while others are open tops the best one.
 */
export function tickBids(s: GameState, rng: Rng, say: Say): void {
  s.bids = (s.bids ?? []).filter((b) => b.expires >= s.week && groupCompanyId(s, b.kind));
  for (const k of GROUP_KINDS) {
    const id = groupCompanyId(s, k);
    const e = id ? s.entities[id] : undefined;
    if (!e || e.bankrupt || !onSale(s, k) || saleWaits(s, k)) continue;
    const value = groupCoValue(s, k);
    const p = appetite(s, k) / BUYERS[k].length;
    for (const buyer of BUYERS[k]) {
      if (s.bids.some((b) => b.kind === k && b.buyer === buyer.name)) continue;
      if (!rng.chance(p)) continue;
      const best = bidsFor(s, k)[0]?.price ?? 0, o = OFFER[k === "ai" ? "ai" : "other"];
      const raw = Math.max(value * rng.range(o.from, o.to), Math.min(best * rng.range(1.03, 1.12), value * o.most));
      const price = Math.round(raw / 100_000_00) * 100_000_00;
      if (best && price <= best) continue;
      s.bids.push({ id: `bid${s.nextId++}`, kind: k, buyer: buyer.name, icon: buyer.icon, price, week: s.week, expires: s.week + 4 });
      const n = bidsFor(s, k).length;
      say(`💰 ${buyer.name} offers ${fmt(price)} for ${e.name}${n > 1 ? ` (${n} bids now)` : ""}.`, "good", {
        headline: n > 1 ? `Bidding war for ${e.name}` : `${buyer.name} bids for ${e.name}`,
        body: `${fmt(price)} for your ${LABEL[k]}, ${over(price, value)}. ${n > 1 ? `${n} buyers are now bidding.` : "Four weeks to answer."}`,
        company: e.name, logo: { icon: "💰", color: "#5b3fb0" }, tag: "Bid", badge: "you", section: "coffee", importance: 90 + Math.min(6, n), kind: "sale",
      });
    }
  }
}

/** "8% over what it's worth". */
export const over = (price: Cents, value: Cents): string => { const p = Math.round((price / Math.max(1, value) - 1) * 100); return p === 0 ? "just what it's worth" : `${Math.abs(p)}% ${p > 0 ? "over" : "under"} what it's worth`; };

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
  if (bid.kind === "sports") { for (const c of myClubs(s)) leave(c); s.sportGroup = undefined; }
  if (bid.kind === "air") s.air = undefined;
  if (bid.kind === "mega") s.mega = undefined;
  if (bid.kind === "industry") s.industry = undefined;
  if (bid.kind === "energy") { s.energy = undefined; if (s.ai) delete s.ai.grid; if (s.air) delete s.air.ownFuel; }
  if (bid.kind === "stores") { s.storeGroup = undefined; for (const c of myChains(s)) releaseChain(s, c); }
  s.bids = s.bids!.filter((b) => b.kind !== bid.kind);
  if (s.onSale) delete s.onSale[bid.kind];
  s.sold = [...(s.sold ?? []), { kind: bid.kind, name: e.name, buyer: bid.buyer, price: bid.price, week: s.week }];
  say(`💰 ${e.name} is sold to ${bid.buyer} for ${fmt(bid.price)}.${tax ? ` After ${fmt(tax)} of tax you keep ${fmt(bid.price - tax)}.` : ""}`, "good", {
    headline: `${bid.buyer} buys ${e.name}`, body: `${co.name} receives ${fmt(bid.price)} for its ${LABEL[bid.kind]}${tax ? ` and pays ${fmt(tax)} of tax on the profit` : ""}.`, company: co.name,
    logo: { icon: "💰", color: "#5b3fb0" }, tag: "Sale", badge: "you", section: "coffee", importance: 96, kind: "sale",
  });
  return null;
}
