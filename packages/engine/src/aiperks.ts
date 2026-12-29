import { bestModel, type AiState } from "./ai";
import { chipBill } from "./aichips";
import { myClubs } from "./clubs";
import { post } from "./ledger";
import type { Cents } from "./money";
import type { Account, Entity, GameState } from "./types";

/**
 * What your AI does for the rest of your group. Every five points of score you may teach it one thing, and a better model has more things to choose from.
 * A choice is for good: you choose what your AI is best at. There are far more levels than any model will ever bring.
 */
export type PerkId =
  | "cafes" | "tables" | "rooms" | "ideas" | "secret" | "tenants" | "shelves" | "power" | "builders"
  | "fans" | "app" | "bank" | "sights" | "court" | "chips" | "rivals" | "care" | "coach";
export interface Perk { id: PerkId; label: string; icon: string; tone: "blue" | "violet" | "teal" | "gold" | "rose" | "green"; /** The score a model needs before it can learn this. */ need: number; /** What one level does. */ x: number; /** What it does, and the same in numbers. */ text: string; says: (x: number) => string }

const pct = (x: number) => `${Math.round(x * 1000) / 10}%`;
export const PERKS: readonly Perk[] = [
  { id: "cafes", label: "Cafés", icon: "cup", tone: "gold", need: 100, x: 0.05, text: "Knows what people want before they order", says: (x) => `+${pct(x)} sales in your cafés` },
  { id: "tables", label: "Dining", icon: "dining", tone: "rose", need: 100, x: 0.03, text: "Never an empty table", says: (x) => `+${pct(x)} sales in your restaurants` },
  { id: "rooms", label: "Hotels", icon: "bed", tone: "blue", need: 100, x: 0.025, text: "The right price every night", says: (x) => `+${pct(x)} sales in your hotels` },
  { id: "ideas", label: "Research", icon: "microscope", tone: "violet", need: 105, x: 0.05, text: "AI that helps to build the next AI", says: (x) => `+${pct(x)} ideas in the lab` },
  { id: "secret", label: "Secrets", icon: "safe", tone: "rose", need: 110, x: 0.05, text: "Nobody finds out how it works", says: (x) => `The other labs learn ${pct(x)} slower` },
  { id: "tenants", label: "Buildings", icon: "building", tone: "teal", need: 115, x: 0.04, text: "Finds a tenant in a day", says: (x) => `+${pct(x)} rent from your buildings` },
  { id: "shelves", label: "Stores", icon: "cart", tone: "green", need: 122, x: 0.006, text: "Shelves that are never empty", says: (x) => `+${pct(x)} sales in your stores` },
  { id: "power", label: "Power", icon: "bolt", tone: "gold", need: 130, x: 0.05, text: "Cools the halls with half the work", says: (x) => `−${pct(x)} on the power of your chips` },
  { id: "builders", label: "Builders", icon: "crane", tone: "blue", need: 138, x: 0.05, text: "Robots that work at night too", says: (x) => `Everything you build goes ${pct(x)} faster` },
  { id: "fans", label: "Clubs", icon: "stadium", tone: "green", need: 146, x: 0.025, text: "Knows every fan by name", says: (x) => `+${pct(x)} income of your clubs` },
  { id: "app", label: "Your app", icon: "phone", tone: "violet", need: 154, x: 0.025, text: "People can't stop talking to it", says: (x) => `+${pct(x)} people for your app` },
  { id: "bank", label: "Loans", icon: "bank", tone: "teal", need: 163, x: 0.05, text: "Reads the small print", says: (x) => `−${pct(x)} interest on what you owe` },
  { id: "sights", label: "Sights", icon: "monument", tone: "rose", need: 176, x: 0.08, text: "A guide in every language", says: (x) => `+${pct(x)} income of your sights` },
  { id: "court", label: "Court", icon: "gavel", tone: "blue", need: 187, x: 0.015, text: "A lawyer that never sleeps", says: (x) => `+${pct(x)} chance to win in court` },
  { id: "chips", label: "Chips", icon: "chip", tone: "violet", need: 199, x: 0.02, text: "Gets more out of every chip", says: (x) => `+${pct(x)} work from your own chips` },
  { id: "rivals", label: "Rivals", icon: "swords", tone: "rose", need: 212, x: 0.02, text: "Knows what they are up to", says: (x) => `Rivals stop ${pct(x)} sooner when they bid` },
  { id: "care", label: "Repairs", icon: "hammer", tone: "teal", need: 226, x: 0.06, text: "Repairs it before it breaks", says: (x) => `−${pct(x)} upkeep of hotels and buildings` },
  { id: "coach", label: "Training", icon: "whistle", tone: "green", need: 240, x: 0.3, text: "Every player trains in their own way", says: (x) => `+${Math.round(x * 10) / 10} points for your teams` },
];
export const PERK_LEVELS = 5;
const FIRST = 100, EVERY = 5;
const perk = (id: PerkId): Perk => PERKS.find((p) => p.id === id)!;

export const perkLevel = (a: Pick<AiState, "perks"> | null | undefined, id: PerkId): number => a?.perks?.[id] ?? 0;
/** What this perk does now: a part, or points. 0 without it. */
export const perkOf = (a: Pick<AiState, "perks"> | null | undefined, id: PerkId): number => perkLevel(a, id) * perk(id).x;

export interface PerksNow { /** What you may still teach it, and what you taught it. */ free: number; used: number; /** The score of the next choice, and how far along you are (0..1). */ next: number; part: number }
export function perksNow(s: GameState): PerksNow {
  const score = bestModel(s)?.score ?? 0, used = Object.values(s.ai?.perks ?? {}).reduce((x, l) => x + l, 0), got = score < FIRST ? 0 : Math.floor((score - FIRST) / EVERY + 1e-9) + 1, next = FIRST + got * EVERY;
  return { free: Math.max(0, got - used), used, next, part: got ? Math.max(0, Math.min(1, (score - next + EVERY) / EVERY)) : Math.max(0, Math.min(1, score / FIRST)) };
}

/** Something it can only help with when you have it. */
const HAS: Partial<Record<PerkId, [(s: GameState) => boolean, string]>> = {
  tables: [(s) => !!s.dining, "You have no restaurants yet."], rooms: [(s) => !!s.hotelGroup, "You have no hotels yet."], tenants: [(s) => !!s.property, "You have no buildings yet."],
  shelves: [(s) => !!s.storeGroup, "You have no stores yet."], fans: [(s) => myClubs(s).length > 0, "You have no club yet."], coach: [(s) => myClubs(s).length > 0, "You have no club yet."],
  app: [(s) => !!s.ai?.app, "Your lab has no app yet."],
};
/** Why it can't learn this now, or null. */
export function perkBlocked(s: GameState, id: PerkId): string | null {
  const a = s.ai, p = PERKS.find((x) => x.id === id);
  if (!a) return "Found an AI lab first.";
  if (!p) return "Your AI can't learn that.";
  if ((bestModel(s)?.score ?? 0) < p.need) return `Your model needs ${p.need} for this.`;
  if (perkLevel(a, id) >= PERK_LEVELS) return "It can't get better at this.";
  const has = HAS[id];
  if (has && !has[0](s)) return has[1];
  return perksNow(s).free > 0 ? null : `The next choice comes at ${perksNow(s).next}.`;
}
export function pickPerk(s: GameState, id: PerkId): string | null {
  const no = perkBlocked(s, id);
  if (no) return no;
  const a = s.ai!;
  a.perks = { ...a.perks, [id]: perkLevel(a, id) + 1 };
  return null;
}

/** What one more level would bring a week, going by last week; undefined for what is not about money, or before the first week. */
export function perkGain(s: GameState, id: PerkId, levels = 1): Cents | undefined {
  const a = s.ai, now = perkOf(a, id), k = a?.history.at(-1), b = id === "power" ? (a ? chipBill(a) / (1 - now) : 0) : id === "app" ? (k?.appSales ?? 0) / (1 + now) : a?.perkBase?.[id];
  return b ? Math.round(b * perk(id).x * levels) : undefined;
}

type Pnl = Partial<Record<Account, Cents>>;
/** The numbers this perk works on, and what your AI makes better in them. */
export function perkPays(s: GameState, id: PerkId, e: Entity | undefined, line: "revenue" | "interest" | "maintenance" | "utilities", amount: Cents, pnl: Pnl): void {
  const a = s.ai;
  if (!a || !e || e.bankrupt || amount <= 0) return;
  (a.perkBase ??= {})[id] = (a.perkBase[id] ?? 0) + amount;
  const x = Math.round(amount * perkOf(a, id));
  if (x > 0) post(e, [["cash", x], [line, -x]], pnl);
}
const sold = (pnl: Pnl): Cents => Math.max(0, -(pnl.revenue ?? 0)), spent = (pnl: Pnl, k: "maintenance" | "utilities"): Cents => Math.max(0, pnl[k] ?? 0);
/** Every week, once the companies have done their work. */
export function runPerks(s: GameState, of: { cafes: Pnl; dining: Pnl; hotels: Pnl; property: Pnl; stores: Pnl; sports: Pnl }): void {
  const a = s.ai, co = (id?: string) => (id ? s.entities[id] : undefined), hotels = co(s.hotelGroup?.companyId), property = co(s.property?.companyId);
  if (!a) return;
  a.perkBase = {};
  perkPays(s, "cafes", co(s.mainCompanyId), "revenue", sold(of.cafes), of.cafes);
  perkPays(s, "tables", co(s.dining?.companyId), "revenue", sold(of.dining), of.dining);
  perkPays(s, "rooms", hotels, "revenue", sold(of.hotels), of.hotels);
  perkPays(s, "tenants", property, "revenue", sold(of.property), of.property);
  perkPays(s, "shelves", co(s.storeGroup?.companyId), "revenue", sold(of.stores), of.stores);
  perkPays(s, "fans", co(s.sportGroup?.companyId), "revenue", sold(of.sports), of.sports);
  perkPays(s, "care", hotels, "maintenance", spent(of.hotels, "maintenance"), of.hotels);
  perkPays(s, "care", property, "utilities", spent(of.property, "utilities"), of.property);
}

/** Builders who are helped: now and then two weeks of work are done in one. Nobody pays less for it, only sooner. */
export function speedWorks(s: GameState): void {
  const x = perkOf(s.ai, "builders");
  if (!x || Math.floor((s.week + 1) * x + 1e-9) === Math.floor(s.week * x + 1e-9)) return;
  const all = [...Object.values(s.buildings ?? {}), ...Object.values(s.hotels ?? {}), ...(s.ai?.datacenters ?? []), ...(s.ai?.extras ?? []), ...myClubs(s)];
  for (const { works: w } of all) if (w && w.weeksLeft > 2 && !("paused" in w && w.paused)) w.weeksLeft -= 1;
}
