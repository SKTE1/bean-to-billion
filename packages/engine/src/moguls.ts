import { JOBS } from "./sisters";
import { perkOf } from "./aiperks";
import { aiValue, fillChiefs } from "./ai";
import { netWorth } from "./boards";
import { weekToDate } from "./calendar";
import { contestedBy, type Thing } from "./contest";
import { CLUB_TAX, applyClubs, clubAsk, clubWorth, clubs, myClubs, sameLeague } from "./clubs";
import { CITIES } from "./data/cities";
import { EXEC_INFO, EXEC_ROLES, execSkill, fillShortlists } from "./execs";
import type { FeatureCtx, Say } from "./features";
import { groupMoney, raiseCash } from "./groupCash";
import { HOTEL_TRANSFER_TAX, hotelCo } from "./hotel";
import { buyHotel } from "./brokers";
import { buyBackOwn, buyBackQuote, ownMarketCap, publicShares } from "./ipo";
import { labels } from "./labels";
import { expense, post } from "./ledger";
import type { Choice, Dilemma } from "./moments";
import { noteMoney } from "./moneyNotes";
import type { Cents } from "./money";
import { richList } from "./richlist";
import { Rng } from "./rng";
import { clamp, fmtM } from "./sisters";
import { sellPrice, type Player } from "./squad";
import { CHAIN_TAX, applyStores, chainAsk, chainWorth, chains, takenOver } from "./stores";
import type { Account, CityId, Entity, GameState } from "./types";

type Pnl = Partial<Record<Account, Cents>>;

/**
 * Three people who are as rich as you, and want what you have. Each has a character of their own, and a war chest: everything
 * they do costs them money, and with an empty chest they are quiet, and weak. What they are up to is always known weeks before
 * it happens, and always has more than one answer. Who wins five times first has won: then they leave the stage, and pay for it.
 * Nobody in the group answers for you. That is the point.
 */

export type MogulStyle = "cold" | "proud" | "sly";
export type BattleKind = "poach" | "player" | "auction" | "stake" | "war" | "story" | "bet" | "prize";
export interface Persona { name: string; from: string; style: MogulStyle; line: string; likes: BattleKind[] }
export interface Battle {
  kind: BattleKind; week: number; until: number; /** How often you answered already: a bidding has rounds. */ round: number;
  /** The chief or the player they want. */ who?: string; clubId?: string;
  /** What you both bid on, their bid, the most they would pay (nobody knows), and yours. */ thing?: Thing; price?: Cents; limit?: Cents; yours?: Cents;
  city?: CityId; /** A war about the customers of your AI lab instead of a city. */ lab?: boolean; /** What it is about in money: a bonus, a loss, the normal price. */ amount?: Cents; part?: number; topic?: number; goal?: Cents;
}
export interface Mogul {
  id: string; name: string; from: string; style: MogulStyle; line: string; /** Which of the three places: decides how rich they are next to you. */ slot: number; /** How many you beat before this one, up to four: each next one is richer and tougher. */ tough?: number;
  worth: Cents; /** The war chest. */ purse: Cents; history: Cents[]; since: number;
  you: number; them: number; battle?: Battle;
  /** Peace until this week. */ truce?: number; /** The stories their paper wrote lately. */ told?: number[]; /** When you last tried each move on them. */ did?: Partial<Record<RivalMove, number>>;
  bet?: { goal: Cents; until: number; stake: Cents }; /** Quarters they judged you with shares of yours, and the good ones. */ judged?: { all: number; good: number };
  owns: { what: Thing["what"]; id: string; name: string; price: Cents }[];
  last: { week: number; text: string; who: "you" | "them" | null; /** What you bought by outbidding them, and what you paid with the costs. */ got?: Thing & { name: string; paid: Cents } }[];
}
export interface MogulState {
  list: Mogul[]; /** The week something new may start, and the week somebody new may come. */ next: number; arrive: number; /** And the week from which you can make a move of your own again. */ turn: number;
  met: string[]; beaten: { name: string; week: number; friend?: boolean }[]; /** People who listen to nobody until that week. */ loyal: Record<string, number>; recent: BattleKind[];
  /** Chairs that a rival emptied, for a reminder. */ gone?: { seat: string; week: number }[];
}

const CAST: Persona[] = [
  { name: "Viggo Stahlberg", from: "ships", style: "cold", line: "Counts everything twice, and never pays a cent too much.", likes: ["stake", "war"] },
  { name: "Odile Vauclair", from: "perfume", style: "proud", line: "Has the best of everything, and can't stand to lose.", likes: ["auction", "bet"] },
  { name: "Soren Lindholt", from: "phones", style: "sly", line: "Smiles at you, and calls your people behind your back.", likes: ["poach", "story"] },
  { name: "Hollis Greyworth", from: "funds", style: "cold", line: "Buys what is cheap, sells what is dear, sleeps well.", likes: ["stake", "auction"] },
  { name: "Ignacio Barranca", from: "casinos", style: "proud", line: "Never says no to a bet, and never forgets one.", likes: ["bet", "player"] },
  { name: "Mirembe Okoth", from: "newspapers", style: "sly", line: "Knows a story about everybody. Also about you.", likes: ["story", "poach"] },
  { name: "Katya Morozhina", from: "steel", style: "cold", line: "Goes on until the other one is tired.", likes: ["war", "stake"] },
  { name: "Bruno Falkonetti", from: "fast cars", style: "proud", line: "Wants to be first. At everything.", likes: ["player", "auction"] },
  { name: "Quinn Ashgrove", from: "software", style: "sly", line: "Bluffs more often than you think.", likes: ["auction", "poach"] },
];
export const STYLES: Record<MogulStyle, { label: string; text: string }> = {
  cold: { label: "Cold", text: "Stops when it gets too dear. Peace can be bought." },
  proud: { label: "Proud", text: "Pays far too much to win. Only makes peace with who is ahead." },
  sly: { label: "Sly", text: "Often bluffs. Peace is cheap, but may not last." },
};
/** Wins that decide it, what you must be worth before each of the three shows up, and how rich they are next to you. */
export const DUEL = 5;
export const RIVALS_FROM: Cents[] = [20_000_000_00, 250_000_000_00, 1_500_000_000_00];
const RICHER = [1.4, 2.2, 0.85], CHEST = 0.06, REFILL = 0.0009, OPEN_WEEKS = 4, TURN = 9, PEACE = 52;
/** The same trick on the same person only works after so many weeks. */
const AGAIN: Partial<Record<RivalMove, number>> = { strike: 20, hunt: 40, dig: 40 };

const round = (x: Cents): Cents => { const p = 10 ** Math.max(4, Math.floor(Math.log10(Math.max(1, x))) - 1); return Math.max(10_000_00, Math.round(x / p) * p); };
const pct = (x: number) => `${Math.round(x * 100)}%`;
/** A sentence, also when a name in it ends with a full stop. */
const plain = (text: string) => text.replace(/\.$/, ""), line = (text: string) => `${plain(text)}.`;
const firstOf = (name: string) => name.split(" ")[0]!;
export const rivals = (s: GameState): Mogul[] => s.moguls?.list ?? [];
/** How full the war chest is, 0..1. */
export const chest = (m: Mogul): number => clamp(m.purse / Math.max(1, m.worth * CHEST), 0, 1);
export const chestWord = (m: Mogul): string => { const x = chest(m); return x > 0.75 ? "Full" : x > 0.45 ? "Half full" : x > 0.15 ? "Low" : "Nearly empty"; };
const spend = (m: Mogul, x: Cents) => { m.purse = Math.max(0, m.purse - Math.round(x)); m.worth = Math.max(1_000_000_00, m.worth - Math.round(x)); };
/** Who is behind fights harder, and so does everyone who comes after somebody you beat: what it costs you, and what it takes off your chances. */
const lead = (m: Mogul) => Math.max(0, m.you - m.them);
const hard = (m: Mogul): number => (1 + 0.3 * (m.tough ?? 0)) * (1 + 0.12 * lead(m));
const less = (m: Mogul): number => 0.03 * lead(m) + 0.02 * (m.tough ?? 0);
const mainOf = (s: GameState): Entity => s.entities[s.mainCompanyId]!;
const size = (s: GameState): Cents => Math.max(5_000_000_00, netWorth(s));

// ───────────────────────── People they can lure away ─────────────────────────

interface Chief { /** Which chair: a role, "scientist", "boss", or "club:" and "label:" with the id. */ seat: string; id: string; name: string; role: string; title: string; skill: number; pay: Cents; weeks: number; /** What everything they run is worth. */ runs: () => Cents; leave: () => void; raise: (k: number) => void }
/** Everybody who runs something for you. */
export function chiefs(s: GameState): Chief[] {
  const out: Chief[] = [], M = (x: Cents, k: number) => Math.round(x * k);
  for (const r of EXEC_ROLES) {
    const e = s.executives?.[r];
    if (e) out.push({ seat: r, id: e.id, name: e.name, role: r, title: EXEC_INFO[r].title, skill: e.skill, pay: e.salaryWeek, weeks: s.week - e.hiredWeek, runs: () => size(s), leave: () => { delete s.executives[r]; fillShortlists(s); }, raise: (k) => { e.salaryWeek = M(e.salaryWeek, k); } });
  }
  const a = s.ai, x = a?.scientist, G = s.storeGroup, b = G?.boss;
  if (a && x) out.push({ seat: "scientist", id: x.id, name: x.name, role: "scientist", title: "Chief Scientist", skill: x.skill, pay: x.salaryWeek, weeks: 99, runs: () => aiValue(s), leave: () => { a.scientist = null; fillChiefs(s); }, raise: (k) => { x.salaryWeek = M(x.salaryWeek, k); } });
  if (G && b) out.push({ seat: "boss", id: b.id, name: b.name, role: "executive", title: JOBS.stores, skill: b.skill, pay: b.salaryWeek, weeks: s.week - (b.since ?? 0), runs: () => takenOver(s).reduce((a, c) => a + chainWorth(s, c), 0), leave: () => { G.boss = null; }, raise: (k) => { b.salaryWeek = M(b.salaryWeek, k); } });
  for (const c of myClubs(s)) { const h = c.chair; if (h) out.push({ seat: `club:${c.id}`, id: h.id, name: h.name, role: "executive", title: `${JOBS.club} of ${c.name}`, skill: h.skill, pay: h.salaryWeek, weeks: s.week - (h.since ?? 0), runs: () => clubWorth(s, c), leave: () => { c.chair = null; }, raise: (k) => { h.salaryWeek = M(h.salaryWeek, k); } }); }
  for (const l of labels(s)) { const h = l.ceo; if (h) out.push({ seat: `label:${l.id}`, id: h.id, name: h.name, role: "executive", title: `${JOBS.label} of ${l.name}`, skill: h.skill, pay: h.salaryWeek, weeks: s.week - (h.since ?? 0), runs: () => chains(s).reduce((a, c) => a + (c.label === l.id ? chainWorth(s, c) : 0), 0), leave: () => { l.ceo = null; }, raise: (k) => { h.salaryWeek = M(h.salaryWeek, k); } }); }
  return out;
}

/**
 * What it takes to win somebody over, as in the real world: at least a year's pay, and more for who runs more, but not in step with
 * it. Four times as big a company pays twice as much. The best of a group of two hundred billion cost about 65 million.
 */
export const signingFee = (s: GameState, c: Pick<Chief, "pay" | "skill" | "runs">): Cents => Math.max(c.pay * 52, Math.min(size(s) * 0.0023, 150_00 * Math.sqrt(Math.max(0, c.runs()) / 100)) * c.skill);

export interface EmptyChair { seat: string; title: string; link: { kind: "office"; dept: "csuite" } | { kind: "ai" | "stores" } | { kind: "club"; clubId: string } | { kind: "label"; labelId: string } }
/** Chairs that are still empty since a rival took who sat there: what is missing, and where you find somebody new. */
export function emptyChairs(s: GameState): EmptyChair[] {
  return (s.moguls?.gone ?? []).filter((g) => s.week - g.week <= 26).flatMap(({ seat }): EmptyChair[] => {
    const [what, id = ""] = seat.split(":"), club = s.clubs?.[id], label = labels(s).find((l) => l.id === id);
    if (what === "scientist") return s.ai && !s.ai.scientist ? [{ seat, title: "Your AI lab has no Chief Scientist", link: { kind: "ai" } }] : [];
    if (what === "boss") return s.storeGroup && !s.storeGroup.boss ? [{ seat, title: "Your stores have no Retail Director", link: { kind: "stores" } }] : [];
    if (what === "club") return club?.since !== undefined && !club.chair ? [{ seat, title: `${club.name} has no Club Director`, link: { kind: "club", clubId: id } }] : [];
    if (what === "label") return label && !label.ceo ? [{ seat, title: `${label.name} has no Brand CEO`, link: { kind: "label", labelId: id } }] : [];
    const role = EXEC_ROLES.find((r) => r === seat);
    return role && !s.executives?.[role] ? [{ seat, title: `You have no ${EXEC_INFO[role].title}`, link: { kind: "office", dept: "csuite" } }] : [];
  });
}

// ───────────────────────── Things you both want ─────────────────────────

const WORD: Record<Thing["what"], string> = { club: "club", hotel: "hotel", chain: "chain of stores" };
/** Something for sale: its name, the normal price and the tax on top. */
export function thingOf(s: GameState, t: Thing): { name: string; city: CityId; ask: Cents; tax: number; word: string } | null {
  if (t.what === "club") { const c = s.clubs?.[t.id]; return c && c.since === undefined ? { name: c.name, city: c.city, ask: clubAsk(s, c), tax: CLUB_TAX, word: WORD.club } : null; }
  if (t.what === "chain") { const c = s.chains?.[t.id]; return c && c.since === undefined ? { name: c.name, city: c.city, ask: chainAsk(s, c), tax: CHAIN_TAX, word: WORD.chain } : null; }
  const l = s.brokers?.hotels.find((x) => x.id === t.id);
  return l ? { name: l.name, city: l.city, ask: l.price, tax: HOTEL_TRANSFER_TAX, word: WORD.hotel } : null;
}
/** What you could buy today and somebody else could want too. */
function wanted(s: GameState): Thing[] {
  const free = <T extends { id: string; mogul?: string; city: CityId }>(x: T) => !x.mogul && s.cities.includes(x.city) && !contestedBy(s, x.id);
  return [
    ...(s.sportGroup ? clubs(s).filter((c) => c.since === undefined && free(c) && !sameLeague(s, c)).map((c) => ({ what: "club" as const, id: c.id })) : []),
    ...(s.storeGroup ? chains(s).filter((c) => c.since === undefined && !c.label && free(c)).map((c) => ({ what: "chain" as const, id: c.id })) : []),
    ...(hotelCo(s) ? (s.brokers?.hotels ?? []).filter((l) => !l.pack && free(l)).map((l) => ({ what: "hotel" as const, id: l.id })) : []),
  ];
}
/** You buy it for the price at which the bidding ended. */
function buyAt(s: GameState, t: Thing, price: Cents, say: Say, from: string): string | null {
  const x = thingOf(s, t), payer = (t.what === "club" ? s.sportGroup : t.what === "chain" ? s.storeGroup : s.hotelGroup)?.companyId;
  if (!x || !payer) return "This is not for sale any more.";
  const no = raiseCash(s, payer, price + Math.round(price * x.tax));
  if (no) return no;
  const o = t.what === "club" ? s.clubs![t.id]! : t.what === "chain" ? s.chains![t.id]! : s.brokers!.hotels.find((l) => l.id === t.id)!, old = "price" in o && t.what === "hotel" ? (o as { price: Cents }).price : 0;
  o.hammer = price;
  if (t.what === "hotel") (o as { price: Cents }).price = price;
  const err = t.what === "club" ? applyClubs(s, { type: "buyClub", clubId: t.id }, 0, undefined as never, say) : t.what === "chain" ? applyStores(s, { type: "buyChain", chainId: t.id }, 0, undefined as never, say) : buyHotel(s, t.id, say);
  delete o.hammer; if (!err && t.what === "club") s.clubs![t.id]!.from = from;
  if (err && t.what === "hotel") (o as { price: Cents }).price = old;
  return err;
}
/** It is theirs from now on. */
function theyBuy(s: GameState, m: Mogul, t: Thing, price: Cents): void {
  const x = thingOf(s, t);
  spend(m, price * 0.6);
  if (!x) return;
  m.owns.push({ ...t, name: x.name, price });
  if (t.what === "hotel") { s.brokers!.hotels = s.brokers!.hotels.filter((l) => l.id !== t.id); return; }
  const o = t.what === "club" ? s.clubs![t.id]! : s.chains![t.id]!;
  o.mogul = m.id; delete o.eager;
}

// ───────────────────────── Shares of your company ─────────────────────────

/** The part of your company this rival has. */
export const theirPart = (s: GameState, m: Mogul): number => (mainOf(s).shareholders[m.id] ?? 0) / mainOf(s).sharesOutstanding;
function theyTakeShares(s: GameState, m: Mogul, part: number): void {
  const co = mainOf(s), n = Math.min(publicShares(s), Math.round(co.sharesOutstanding * part) - (co.shareholders[m.id] ?? 0)), L = s.ownListing;
  if (!L || n <= 0) return;
  co.shareholders.public = publicShares(s) - n; co.shareholders[m.id] = (co.shareholders[m.id] ?? 0) + n;
  spend(m, n * L.price * 0.5); L.price = Math.round(L.price * (1 + (n / co.sharesOutstanding) * 0.4));
}
/** They sell everything they have of your company, on the exchange. */
function theySell(s: GameState, m: Mogul): void {
  const co = mainOf(s), n = co.shareholders[m.id] ?? 0, L = s.ownListing;
  delete m.judged;
  if (!n) return;
  delete co.shareholders[m.id]; co.shareholders.public = (co.shareholders.public ?? 0) + n;
  if (L) { L.price = Math.max(1, Math.round(L.price * (1 - (n / co.sharesOutstanding) * 0.3))); m.purse += Math.round(n * L.price * 0.5); }
}

// ───────────────────────── What goes on between you two ─────────────────────────

interface Here { s: GameState; m: Mogul; b: Battle; rng: Rng; say: Say; /** The books of the week, when this happens during the week. */ pnl?: Pnl }
const pay = (h: Pick<Here, "s" | "pnl">, cost: Cents, account: Account = "fees") => { const e = mainOf(h.s); if (cost > 0) { raiseCash(h.s, e.id, cost); expense(e, account, cost, h.pnl); } };
const get = (h: Pick<Here, "s" | "pnl">, x: Cents) => { const e = mainOf(h.s); if (x > 0) post(e, [["cash", x], ["other_income", -x]], h.pnl); };
const paper = (m: Mogul, headline: string, body: string, importance = 86) => ({ headline, body, company: m.name, logo: { icon: "⚔️", color: "#a8432f" }, tag: "Rivals", badge: "you" as const, section: "coffee" as const, importance, kind: "other" as const });

/** One for you, one for them, or for nobody. */
function point(s: GameState, m: Mogul, who: "you" | "them" | null, text: string): void {
  if (who === "you") { m.you += 1; m.worth = Math.round(m.worth * 0.985); }
  if (who === "them") { m.them += 1; m.worth = Math.round(m.worth * 1.015); }
  m.last = [{ week: s.week, text, who }, ...m.last].slice(0, 12);
}
/** This is over. Next time in a month or two, sooner or later. */
function end(h: Here, who: "you" | "them" | null, text: string, headline?: string): void {
  const { s, m } = h, M = s.moguls!;
  delete m.battle;
  point(s, m, who, text);
  M.next = s.week + Rng.fromSeed(s.seed, `rivalpause:${s.week}:${m.id}`).int(3, 8) + (M.beaten.some((x) => x.friend) ? 3 : 0);
  h.say(`⚔️ ${line(text)} ${m.you}–${m.them} against ${m.name}.`, who === "you" ? "good" : who === "them" ? "bad" : "neutral", headline ? paper(m, headline, `${line(text)} It stands ${m.you}–${m.them} between you and ${m.name}.`) : undefined);
  decide(s, m, h.say);
}
/** One fight away from the end: what is at stake. */
export const atStake = (s: GameState, m: Mogul): string | null => m.battle?.kind === "prize" ? null
  : m.them === DUEL - 1 ? `One more for ${m.name.split(" ")[0]} and you lose: 10% fewer guests for half a year${s.ownListing ? ", and your share falls 8%" : ""}.`
  : m.you === DUEL - 1 ? "One more for you, and you choose a prize." : null;
/** Five for one of you: that decides it. */
function decide(s: GameState, m: Mogul, say: Say): void {
  if (m.battle) return;
  if (m.you >= DUEL) {
    m.battle = { kind: "prize", week: s.week, until: s.week + 6, round: 0, amount: round(Math.min(size(s) * 0.015, m.worth * 0.05)) }; delete m.bet; theySell(s, m);
    say(`🏆 You beat ${m.name}, ${m.you}–${m.them}. Choose your prize.`, "good", paper(m, `${m.name} gives up`, `After ${m.you + m.them} fights ${m.name} has had enough of ${mainOf(s).name}. What does the winner take?`, 97));
  } else if (m.them >= DUEL) {
    say(`⚔️ ${m.name} beats you ${m.them}–${m.you}. It starts again from zero.`, "bad", paper(m, `${m.name} wins from ${mainOf(s).name}`, `${m.them}–${m.you}, and the whole city knows. Some guests go with the winner, and shareholders are not amused.`, 95));
    if (s.ownListing) { s.ownListing.sentiment = clamp(s.ownListing.sentiment - 0.2, -0.35, 0.35); s.ownListing.price = Math.max(1, Math.round(s.ownListing.price * 0.92)); }
    s.modifiers.push({ kind: "demand", value: 0.9, weeksLeft: 26, label: `${m.name} won from you` });
    m.worth = Math.round(m.worth * 1.08); m.you = 0; m.them = 0; m.truce = s.week + 26; theySell(s, m);
  }
}
/** They leave the stage, and somebody new will want their place. */
function goAway(s: GameState, m: Mogul, friend: boolean): void {
  const M = s.moguls!;
  for (const o of [...Object.values(s.clubs ?? {}), ...Object.values(s.chains ?? {})]) if (o.mogul === m.id) delete o.mogul;
  M.list = M.list.filter((x) => x !== m); M.beaten.push({ name: m.name, week: s.week, ...(friend ? { friend } : {}) });
  M.arrive = Math.max(M.arrive, s.week + Rng.fromSeed(s.seed, `newrival:${s.week}`).int(20, 34));
}

const cafeSales = (s: GameState, city?: CityId): Cents => Object.values(s.shops).reduce((a, x) => a + (x.status === "open" && (!city || x.city === city) ? x.history.at(-1)?.revenueNet ?? 0 : 0), 0);
const storeSales = (s: GameState, city: CityId): Cents => takenOver(s).reduce((a, c) => a + (c.city === city ? c.history.at(-1)?.sales ?? 0 : 0), 0);
const WAR_WEEKS = 13, FEWER = 0.2, FEWER_STORES = 0.15, STORY_WEEKS = 8, FEWER_STORY = 0.08;
/** The customers of your lab a war is about, a week. */
const labSales = (s: GameState): Cents => s.ai?.history?.at(-1)?.apiRevenue ?? 0;
const FEWER_LAB = 0.1;
/** What a price war in this city would cost you if you just wait. */
const warLoss = (s: GameState, city: CityId): Cents => Math.round(WAR_WEEKS * (cafeSales(s, city) * FEWER * 0.65 + storeSales(s, city) * FEWER_STORES * 0.3));
function fewerGuests(h: Here, part: number, weeks: number, city?: CityId, lab?: boolean): void {
  if (lab) { (h.s.ai!.moods ??= []).push({ what: `Price war with ${h.m.name}`, x: -FEWER_LAB * part, until: h.s.week + weeks }); return; }
  h.s.modifiers.push({ kind: "demand", value: 1 - FEWER * part, weeksLeft: weeks, ...(city ? { city } : {}), label: `${h.m.name} against you` });
  if (city) for (const c of takenOver(h.s)) if (c.city === city) (c.mods ??= []).push({ what: `Price war with ${h.m.name}`, until: h.s.week + weeks, sales: -FEWER_STORES * part });
}
const STORIES: [title: string, text: string][] = [
  ["writes that your beans are old", "A photo of a dusty bag of beans, and your name above it in big letters."],
  ["says your people earn too little", "Someone who worked for you for three weeks tells everything. Or nearly everything."],
  ["finds a mouse in your café", "The picture could be from anywhere. Everybody shares it."],
  ["says you pay no tax", "You do. But a headline is shorter than a tax form."],
  ["says you will be bankrupt by summer", "Nobody checked it. People like to read it."],
  ["says you talk to your plants", "Four pages, and a plant that wants to stay unnamed. The strange part is that it is well written."],
  ["counts your planes", "There is a drawing of each of them. Three belong to somebody else."],
  ["found your school report", "\"Talks too much. Looks out of the window.\" Your teacher had very nice handwriting."],
  ["says your cups are smaller now", "They measured one next to a cup from 1998. It was a bowl."],
  ["asks who is really the boss", "They say it is your assistant. Your assistant thinks it is a fair question."],
  ["prints your lunch bill", "It is a sandwich. The headline makes it sound like a very expensive sandwich."],
  ["says nobody smiles at your office", "They took the picture at ten to eight, on a Monday, in the rain."],
  ["writes about a secret island", "With a map. It is a car park, seen from very high."],
];
/** Another story than the last ones of this rival. */
function fresher(m: Mogul, rng: Rng): number { const all = STORIES.map((_, i) => i).filter((i) => !(m.told ?? []).includes(i)), t = rng.pick(all); m.told = [...(m.told ?? []), t].slice(-8); return t; }
const player = (s: GameState, b: Battle): Player | undefined => s.clubs?.[b.clubId ?? ""]?.squad?.find((p) => p.id === b.who);

/** Is it still about something? */
function stands(s: GameState, m: Mogul, b: Battle): boolean {
  switch (b.kind) {
    case "poach": return chiefs(s).some((c) => c.id === b.who);
    case "player": return !!player(s, b) && s.clubs![b.clubId!]!.since !== undefined;
    case "auction": return !!thingOf(s, b.thing!);
    case "stake": return !!s.ownListing && publicShares(s) > 0;
    case "war": return !b.lab || !!s.ai;
    default: return !!m;
  }
}

/** So much above the normal price is too much: whoever pays it gets what they wanted, and loses the point. */
export const TOO_DEAR = 1.3;
/** A person somebody wanted before there was a bidding for people: it goes on as one. */
export function openBids(s: GameState): void {
  for (const m of rivals(s)) {
    const b = m.battle, c = b?.kind === "poach" ? chiefs(s).find((x) => x.id === b.who) : undefined;
    if (!b || !c) continue;
    if (b.price === undefined) { b.amount = round(b.amount! * 0.65); b.price = round(b.amount * 0.9); b.limit = Math.round(b.amount * 1.15); }
    // It once went by what you own instead of by who they want.
    const fair = signingFee(s, c) * Math.sqrt(hard(m)), x = fair / b.amount!;
    if (x < 0.5) { b.amount = round(b.amount! * x); b.price = round(b.price * x); b.limit = Math.round((b.limit ?? b.amount) * x); if (b.yours) b.yours = round(b.yours * x); }
  }
}
/** How much somebody likes it with you, 0..1: the years together, and who looks after your people. */
const likes = (s: GameState, c: Chief): number => clamp(0.2 + Math.min(0.4, c.weeks / 400) + 0.4 * (c.role === "chro" ? 0 : execSkill(s, "chro")), 0, 1);
/** You both bid: a bit more, a jump, or leave it. It ends when one of you stops. */
function bidding(h: Here, x: {
  more: (p: Cents) => string; jump: (p: Cents) => string; about: string; /** Their bid, the normal price, and how much more you bid at least. */ price: Cents; worth: Cents; step: number; total: (p: Cents) => Cents;
  /** What happens when they stop. */ wins: (p: Cents) => string; won: (p: Cents, much: boolean) => void; leave: { label: string; sub: string }; left: (much: boolean) => void;
}): Choice[] {
  const { s, m, b } = h, me = firstOf(m.name), dear = Math.round(x.worth * TOO_DEAR), step = round(x.price * x.step), big = round(x.price * 1.25), much = x.price > dear;
  const bid = (p: Cents, k: number) => () => {
    b.limit = Math.round((b.limit ?? x.worth * 1.1) * k); b.yours = p; b.round += 1; b.week = Math.min(b.week, s.week);
    const more = round(p * h.rng.range(1.04, 1.1));
    if (more > b.limit) return x.won(p, p > dear);
    b.price = more; b.until = Math.max(b.until, s.week + 2); h.say(`⚔️ ${m.name} goes to ${fmtM(more)} for ${x.about}. Your turn.`, "neutral");
  };
  const warn = (p: Cents) => (p > dear ? { warn: `Too much: the point goes to ${me}` } : {});
  return [
    { label: x.more(step), sub: `If ${me} stops, ${x.wins(step)}`, ...warn(step), cost: x.total(step), run: bid(step, 1) },
    { label: x.jump(big), sub: m.style === "proud" ? `Makes ${me} angry: they may go further` : `Scares ${me}: they stop sooner`, ...warn(big), cost: x.total(big), run: bid(big, m.style === "proud" ? 1.06 : 0.95) },
    { label: x.leave.label, sub: much ? `${me} pays far too much: one for you` : `${x.leave.sub}. Above ${fmtM(dear)}: one for you`, run: () => x.left(much) }];
}

const KINDS: Record<BattleKind, {
  /** Something they can start with now, or null. What they need for it must be in their chest. */ start: (s: GameState, m: Mogul, rng: Rng) => Partial<Battle> | null;
  show: (h: Here) => Dilemma;
}> = {
  poach: {
    start: (s, m, rng) => {
      const loyal = s.moguls!.loyal, list = chiefs(s).filter((c) => c.weeks >= 26 && c.skill >= 0.6 && (loyal[c.id] ?? 0) <= s.week);
      if (!list.length) return null;
      // They only come for somebody who matters: not for the chair of a small club when the whole group is worth billions.
      const fees = list.map((x) => ({ x, fee: signingFee(s, x) })), top = Math.max(...fees.map((f) => f.fee)), { x: c, fee } = rng.pick(fees.filter((f) => f.fee >= top * 0.12)), amount = round(fee * Math.sqrt(hard(m)));
      // How far they go: the cold one stops in time, the proud one often doesn't, and the sly one bluffs nearly half of the time.
      const most = m.style === "cold" ? rng.range(1.05, 1.55) : m.style === "proud" ? rng.range(1.12, 1.8) : rng.chance(0.45) ? rng.range(0.9, 1.1) : rng.range(1.2, 1.65);
      return amount * 1.5 <= m.purse ? { who: c.id, amount, price: round(amount * rng.range(0.75, 0.95)), limit: Math.round(Math.min(m.purse, amount * most * (1 + less(m) / 2) * (1 - 0.08 * likes(s, c)) * (1 - perkOf(s.ai, "rivals")))) } : null;
    },
    show: (h) => {
      const { s, m, b } = h, c = chiefs(s).find((x) => x.id === b.who)!, first = firstOf(c.name), me = firstOf(m.name), worth = b.amount!, price = b.price ?? worth;
      return { icon: "person", title: b.yours ? `${me} offers ${first} ${fmtM(price)}` : `${m.name} wants ${c.name}`, text: `${c.title}, skill ${Math.round(c.skill * 100)}.${b.yours ? "" : ` ${me} offers ${fmtM(price)} for signing.`}${likes(s, c) > 0.6 ? " Likes it with you, and that helps." : ""}`, quiet: 2, options: bidding(h, {
        more: () => "Offer a bit more", jump: () => "Make a big jump", about: first, price, worth, step: 1.1, total: (p) => p, wins: () => `${first} stays for two years`,
        won: (p, much) => { pay(h, p, "wages"); s.moguls!.loyal[c.id] = s.week + 104; spend(m, worth * 0.1); end(h, much ? "them" : "you", `${c.name} stays with you for ${fmtM(p)}${much ? ", far too much" : ""}`, much ? `${mainOf(s).name} pays a fortune to keep ${c.name}` : `${c.name} stays at ${mainOf(s).name}`); },
        leave: { label: "Let them go", sub: `An open job, and one for ${me}` },
        left: (much) => { c.leave(); (s.moguls!.gone ??= []).push({ seat: c.seat, week: s.week }); spend(m, price); end(h, much ? "you" : "them", much ? `${m.name} pays ${fmtM(price)} for ${c.name}, far too much` : `${c.name} now works for ${m.name}`, `${m.name} takes ${c.name} from ${mainOf(s).name}`); },
      }) };
    },
  },
  player: {
    start: (s, m, rng) => {
      // Only a player who is worth the trouble, for you and for them.
      const list = myClubs(s).flatMap((c) => (c.squad ?? []).filter((p) => !p.own && (s.moguls!.loyal[p.id] ?? 0) <= s.week).map((p) => ({ c, p, x: sellPrice(c, p) }))).sort((a, b) => b.x - a.x).slice(0, 3);
      if (!list.length) return null;
      const { c, p, x } = rng.pick(list), amount = round(x * rng.range(1.5, 1.9));
      return amount <= m.purse && x >= size(s) * 0.0005 ? { who: p.id, clubId: c.id, amount } : null;
    },
    show: (h) => {
      const { s, m, b } = h, c = s.clubs![b.clubId!]!, p = player(s, b)!, last = p.name.split(" ").at(-1)!, normal = sellPrice(c, p), keep = round(p.wage * 26);
      const sulks = m.style === "sly" ? 0.6 : 0.5, stays = () => { s.moguls!.loyal[p.id] = s.week + 104; };
      return { icon: "ball", title: `${m.name} wants ${p.name}`, text: `One of your best at ${c.name}, rated ${Math.round(p.lvl)}. The offer is ${fmtM(b.amount!)}; on the market ${last} brings ${fmtM(normal)}.`, quiet: 0, options: [
        { label: `Sell for ${fmtM(b.amount!)}`, sub: "Good money, a weaker team, and nobody wins", run: () => {
          const extra = Math.max(0, b.amount! - normal), e = s.entities[s.sportGroup!.companyId]!;
          applyClubs(s, { type: "sellPlayer", clubId: c.id, playerId: p.id }, 0, undefined as never, h.say); c.gone = (c.gone ?? []).filter((x) => x.player.id !== p.id);
          post(e, [["cash", extra], ["other_income", -extra]]); spend(m, b.amount! * 0.6); end(h, null, `${p.name} goes to ${m.name} for ${fmtM(b.amount!)}`);
        } },
        { label: "A better contract", sub: `${last} stays two years, for a third more a week`, cost: keep, run: () => { pay(h, keep, "wages"); p.wage = Math.round(p.wage * 1.33); stays(); end(h, "you", `${p.name} stays at ${c.name}`); } },
        { label: "Just say no", sub: `${pct(1 - sulks)} chance that ${last} shrugs. Otherwise ${last} plays worse from now on`, run: () => { if (h.rng.chance(1 - sulks)) { stays(); end(h, "you", `${p.name} stays at ${c.name}`); } else { p.lvl = Math.max(40, p.lvl - 4); stays(); end(h, "them", `${p.name} wanted to go to ${m.name}, and it shows`); } } }] };
    },
  },
  auction: {
    start: (s, m, rng) => {
      const money = groupMoney(s), W = size(s);
      const list = wanted(s).map((t) => ({ t, x: thingOf(s, t)! })).filter(({ x }) => x.ask * 1.35 <= money && x.ask * 1.2 <= m.purse && x.ask >= Math.min(W * 0.001, money * 0.1)).sort((a, b) => b.x.ask - a.x.ask).slice(0, 8);
      if (!list.length) return null;
      const { t, x } = rng.pick(list), most = m.style === "cold" ? rng.range(1.02, 1.3) : m.style === "proud" ? rng.range(1.25, 1.85) : rng.chance(0.45) ? rng.range(0.98, 1.1) : rng.range(1.15, 1.55);
      return { thing: t, amount: x.ask, price: round(x.ask * rng.range(0.92, 1.03)), limit: Math.round(Math.min(m.purse, x.ask * most * (1 + less(m) / 2) * (1 - perkOf(s.ai, "rivals")))) };
    },
    show: (h) => {
      const { s, m, b } = h, x = thingOf(s, b.thing!)!, me = firstOf(m.name), price = b.price!, worth = b.amount!, total = (p: Cents) => p + Math.round(p * x.tax);
      return { icon: "gavel", title: b.yours ? `${me} bids ${fmtM(price)}` : `${m.name} bids on ${x.name}`, text: `A ${x.word} in ${CITIES[x.city].name}, normally ${fmtM(worth)}. ${me} offers ${fmtM(price)}. Whoever bids most buys it: win, and it is yours and you pay.`, quiet: 2, options: bidding(h, {
        more: (p) => `Bid ${fmtM(p)}`, jump: (p) => `Jump to ${fmtM(p)}`, about: x.name, price, worth, step: 1.07, total, wins: (p) => `you buy it for ${fmtM(total(p))}, costs included`,
        won: (p, much) => {
          const no = buyAt(s, b.thing!, p, h.say, m.name);
          if (no) { theyBuy(s, m, b.thing!, price); end(h, "them", `You bid the most for ${x.name}, but could not buy it: ${no.charAt(0).toLowerCase()}${no.slice(1).replace(/\.$/, "")}. It goes to ${m.name}`); return; }
          spend(m, worth * 0.02); end(h, much ? "them" : "you", `You outbid ${m.name} and bought ${x.name} for ${fmtM(total(p))}${much ? ", far too much" : ""}`, `${mainOf(s).name} outbids ${m.name}`); m.last[0]!.got = { ...b.thing!, name: x.name, paid: total(p) };
        },
        leave: { label: `Leave it to ${me}`, sub: `One for ${me}` },
        left: (much) => { theyBuy(s, m, b.thing!, price); end(h, much ? "you" : "them", much ? `${m.name} pays ${fmtM(price)} for ${x.name}, far too much` : `${x.name} goes to ${m.name}`, `${m.name} buys ${x.name}`); },
      }) };
    },
  },
  stake: {
    start: (s, m, rng) => {
      const L = s.ownListing, co = mainOf(s), free = publicShares(s) / co.sharesOutstanding, cap = ownMarketCap(s);
      if (!L || free < 0.06 || rivals(s).some((x) => (co.shareholders[x.id] ?? 0) > 0)) return null;
      const part = Math.min(free - 0.01, rng.range(0.07, 0.13), (m.purse / Math.max(1, cap)) * 1.8);
      return part >= 0.04 ? { part: Math.round(part * 100) / 100, amount: round(cap * 0.0015 * hard(m)) } : null;
    },
    show: (h) => {
      const { s, m, b } = h, co = mainOf(s), me = firstOf(m.name), n = Math.round(co.sharesOutstanding * b.part!), q = buyBackQuote(s, n), p = clamp(0.35 + 0.35 * execSkill(s, "cfo") + (s.ownListing?.sentiment ?? 0) * 0.8 - less(m), 0.2, 0.85);
      const lost = () => { theyTakeShares(s, m, b.part!); m.judged = { all: 0, good: 0 }; end(h, "them", `${m.name} has ${pct(theirPart(s, m))} of ${co.name}`, `${m.name} buys into ${co.name}`); };
      return { icon: "exchange", title: `${m.name} is buying your shares`, text: `They want ${pct(b.part!)} of ${plain(co.name)}. Then every bad quarter counts as a win for ${me}, and every good one for you.`, quiet: 2, options: [
        { label: "Win over the shareholders", sub: `${pct(p)} chance that nobody sells to ${me}`, cost: b.amount!, run: () => { pay(h, b.amount!, "marketing"); if (h.rng.chance(p)) { spend(m, b.amount! * 2); end(h, "you", `Your shareholders stay with you: ${m.name} gets nothing`); } else lost(); } },
        { label: `Buy the ${pct(q.part)} yourself`, sub: "Your company buys them back, and your own part grows", cost: q.cost, off: q.shares <= 0, run: () => { raiseCash(s, co.id, q.cost); const no = buyBackOwn(s, n, h.say); if (no) return h.say(no, "bad"); end(h, "you", `You buy the shares before ${m.name} can`); } },
        { label: "Let them buy", sub: `One for ${me}, and a loud voice among your owners`, run: lost }] };
    },
  },
  war: {
    start: (s, m, rng) => {
      const lab = Math.round(labSales(s) * FEWER_LAB * WAR_WEEKS);
      if (lab > size(s) * 0.0004 && lab <= m.purse && rng.chance(0.5)) return { lab: true, amount: round(lab) };
      const list = s.cities.map((city) => ({ city, loss: warLoss(s, city) })).filter((x) => x.loss > 0).sort((a, b) => b.loss - a.loss).slice(0, 4);
      if (!list.length) return null;
      const { city, loss } = rng.pick(list), amount = round(loss);
      return amount <= m.purse ? { city, amount } : null;
    },
    show: (h) => {
      const { s, m, b } = h, me = firstOf(m.name), low = round(Math.max(b.amount! * 0.6, size(s) * 0.001 * hard(m))), ads = round(Math.max(b.amount! * 0.25, size(s) * 0.0003 * hard(m))), p = clamp(0.3 + 0.4 * execSkill(s, "cmo") - less(m), 0.2, 0.75), stores = !b.lab && storeSales(s, b.city!) > 0;
      const where = b.lab ? "for AI customers" : `in ${CITIES[b.city!].name}`, who = b.lab ? "customers" : "guests", go = (part: number) => fewerGuests(h, part, WAR_WEEKS, b.city, b.lab);
      return { icon: b.lab ? "chip" : "tag", title: `Price war ${where}`, text: `${b.lab ? `${m.name} pays a lab to sell AI for half of what you ask.` : `${m.name} opens next to you and sells everything for half.`} It costs you about ${fmtM(b.amount!)} if you wait.`, quiet: 2, options: [
        { label: "Go just as low", sub: `Nobody leaves, and ${me} gets tired first`, cost: low, run: () => { pay(h, low, "marketing"); spend(m, b.amount! * 1.2); end(h, "you", `${m.name} gives up the price war ${where}`, `${mainOf(s).name} wins the price war ${where}`); } },
        { label: "Show why you are better", sub: `${pct(p)} chance that your ${who} stay. Otherwise it costs you half of that`, cost: ads, run: () => { pay(h, ads, "marketing"); spend(m, b.amount! * 0.7); if (h.rng.chance(p)) end(h, "you", `Your ${who} stay with you: ${m.name} loses the price war ${where}`); else { go(0.5); end(h, "them", `Your ${who} go for the low price of ${m.name}`); } } },
        { label: "Wait until it is over", sub: `${b.lab ? "10% fewer customers" : `20% fewer guests${stores ? ", 15% less in your stores" : ""}`} for 13 weeks. One for ${me}`, run: () => { go(1); spend(m, b.amount! * 0.4); end(h, "them", `${m.name} wins the price war ${where}`, `${m.name} wins the price war ${where}`); } }] };
    },
  },
  story: {
    start: (s, m, rng) => ({ topic: fresher(m, rng), amount: round(size(s) * 0.0004 * hard(m)) }),
    show: (h) => {
      const { s, m, b } = h, me = firstOf(m.name), [title, text] = STORIES[b.topic ?? 0]!, fee = b.amount!, open = round(fee * 0.5), court = clamp(0.25 + 0.5 * execSkill(s, "gc") - less(m), 0.2, 0.8), show = clamp(0.3 + 0.35 * execSkill(s, "cmo") - less(m), 0.2, 0.7);
      const hurts = (k: number) => { h.s.modifiers.push({ kind: "demand", value: 1 - FEWER_STORY * k, weeksLeft: STORY_WEEKS, label: `A story of ${m.name}` }); if (s.ownListing) s.ownListing.sentiment = clamp(s.ownListing.sentiment - 0.08 * k, -0.35, 0.35); };
      return { icon: "news", title: `${me}'s paper ${title}`, text, quiet: 2, options: [
        { label: "Take them to court", sub: `${pct(court)} to win ${fmtM(fee * 3)}. Lose, and everybody reads it twice`, cost: fee, run: () => { pay(h, fee); if (h.rng.chance(court)) { get(h, fee * 3); spend(m, fee * 4); end(h, "you", `The judge makes ${m.name} pay ${fmtM(fee * 3)}`, `${m.name} loses in court`); } else { hurts(1.8); end(h, "them", `The judge believes ${m.name}`); } } },
        { label: "Open your doors to everybody", sub: `${pct(show)} chance that it becomes good news`, cost: open, run: () => { pay(h, open, "marketing"); if (h.rng.chance(show)) { s.modifiers.push({ kind: "demand", value: 1.03, weeksLeft: 8, label: "Everybody came to look" }); end(h, "you", `People saw for themselves that ${m.name} made it up`); } else { hurts(1); end(h, "them", `People believe the story of ${m.name}`); } } },
        { label: "Say nothing", sub: `8% fewer guests for ${STORY_WEEKS} weeks. One for ${me}`, run: () => { hurts(1); end(h, "them", `The story of ${m.name} goes around the world`); } }] };
    },
  },
  bet: {
    start: (s, m) => {
      const H = s.netWorthHistory ?? [], now = netWorth(s), then = H.at(-26)?.total;
      if (m.bet || !then || then <= 0 || now <= 0) return null;
      return { goal: round(now * (1 + clamp(now / then - 1, 0.03, 0.6) * 1.05)), amount: round(size(s) * 0.003) };
    },
    show: (h) => {
      const { s, m, b } = h, me = firstOf(m.name), take = (k: number) => () => { m.bet = { goal: b.goal!, until: s.week + 26, stake: b.amount! * k }; end(h, null, `You bet ${fmtM(b.amount! * k)} with ${m.name}`); };
      return { icon: "target", title: `${m.name} wants to bet`, text: `"In half a year you are not worth ${fmtM(b.goal!)}." You are worth ${fmtM(netWorth(s))} now.`, quiet: 2, options: [
        { label: `Bet ${fmtM(b.amount!)}`, sub: "Who is right gets the money, and the point", run: take(1) },
        { label: `Make it ${fmtM(b.amount! * 2)}`, sub: "Twice the money, the same point", run: take(2) },
        { label: "No thanks", sub: `${me} laughs, and that is all`, run: () => end(h, null, `No bet with ${m.name}`) }] };
    },
  },
  prize: {
    start: () => null,
    show: (h) => {
      const { s, m, b } = h, me = firstOf(m.name), x = m.owns.filter((o) => o.what !== "hotel").map((o) => ({ o, t: thingOf(s, o) })).find(({ o, t }) => t && (o.what === "club" ? s.sportGroup && !sameLeague(s, s.clubs![o.id]!) : s.storeGroup) && s.cities.includes(t.city)), half = x ? round(x.t!.ask * 0.35) : 0;
      return { icon: "trophy", title: `You beat ${m.name}`, text: `${m.you}–${m.them}. ${me} leaves the stage, and you may choose what for.`, quiet: 0, options: [
        { label: `${fmtM(b.amount!)} from them`, sub: "Paid today", run: () => { get(h, b.amount!); noteMoney(s, `Won from ${m.name}`, b.amount!); goAway(s, m, false); h.say(`🏆 ${m.name} pays you ${fmtM(b.amount!)}.`, "good"); } },
        ...(x ? [{ label: `${x.o.name} for a third of the price`, sub: `Their ${x.t!.word} in ${CITIES[x.t!.city].name} becomes yours`, cost: half + Math.round(half * x.t!.tax), run: () => { const no = buyAt(s, x.o, half, h.say, m.name); if (no) return h.say(no, "bad"); goAway(s, m, false); } }] : []),
        { label: "Shake hands", sub: "A friend for life: others leave you alone three weeks longer, each time", run: () => { goAway(s, m, true); h.say(`🤝 ${m.name} and you shake hands.`, "good"); } }] };
    },
  },
};
const rngOf = (s: GameState, m: Mogul, b: Battle) => Rng.fromSeed(s.seed, `rival:${m.id}:${b.week}:${b.round}`);
/** What goes on between you and a rival now: the question, and until when. */
export function battleOf(s: GameState, m: Mogul): (Dilemma & { until: number; kind: BattleKind }) | null {
  const b = m.battle;
  return b && stands(s, m, b) ? { ...KINDS[b.kind].show({ s, m, b, rng: rngOf(s, m, b), say: () => undefined }), until: b.until, kind: b.kind } : null;
}
/** The rival who waits for your answer. */
export const challenger = (s: GameState): Mogul | undefined => rivals(s).find((m) => battleOf(s, m));

// ───────────────────────── Your own moves ─────────────────────────

export type RivalMove = "hunt" | "dig" | "strike" | "peace" | "buyout";
export interface MoveOption { id: RivalMove; icon: string; label: string; sub: string; cost: Cents; chance?: number; off?: string }
/** What you can do to them yourself. An empty chest makes them weak. */
export function movesFor(s: GameState, m: Mogul): MoveOption[] {
  const W = size(s), me = firstOf(m.name), wait = s.moguls!.turn - s.week, late = wait > 0 ? `Again in ${wait} week${wait === 1 ? "" : "s"}` : undefined, busy = m.battle ? "First answer them" : undefined, fresh = m.truce !== undefined && m.truce > s.week ? "Not while there is peace" : undefined, off = busy ?? fresh ?? late, again = (id: RivalMove) => { const w = (m.did?.[id] ?? -99) + AGAIN[id]! - s.week; return off ?? (w > 0 ? `They expect it now. Again in ${w} weeks` : undefined); };
  const part = theirPart(s, m), list: MoveOption[] = [
    { id: "strike", icon: "tag", label: "Attack their business", sub: chest(m) < 0.4 ? "Their chest is low: a good moment" : "Works best when their chest is low", cost: round(W * 0.0025 * hard(m)), chance: clamp(0.25 + 0.45 * (1 - chest(m)) - less(m), 0.2, 0.7), off: again("strike") },
    { id: "hunt", icon: "person", label: "Take their right hand", sub: "They are quiet for a while, and better people come to you", cost: round(W * 0.0012 * hard(m)), chance: clamp(0.3 + 0.3 * execSkill(s, "chro") - less(m), 0.25, 0.6), off: again("hunt") },
    { id: "dig", icon: "search", label: "Find out what they hide", sub: "A scandal empties their chest. If they notice, they come for you", cost: round(W * 0.0005 * hard(m)), chance: clamp(0.25 + 0.3 * execSkill(s, "gc") - less(m), 0.2, 0.55), off: again("dig") },
    m.truce !== undefined && m.truce > s.week ? { id: "peace", icon: "handshake", label: "Peace", sub: "They leave you alone", cost: 0, off: `Until ${weekToDate(m.truce)}` }
      : { id: "peace", icon: "handshake", label: "Peace for a year", sub: m.style === "sly" ? "Cheap, but they may break it" : m.style === "proud" ? `${me} respects you when you are two ahead` : "They leave you alone, and you them", cost: m.style === "proud" ? 0 : round(W * (m.style === "sly" ? 0.0006 : 0.0015)), off: busy ?? (m.style === "proud" && m.you < m.them + 2 ? "First get two ahead" : undefined) },
  ];
  if (part > 0 && s.ownListing) list.unshift({ id: "buyout", icon: "exchange", label: `Buy back their ${pct(part)}`, sub: `They want ${pct(EXTRA[m.style] - 1)} more than today's price`, cost: Math.round((mainOf(s).shareholders[m.id] ?? 0) * s.ownListing.price * EXTRA[m.style]), off: busy });
  return list;
}
const EXTRA: Record<MogulStyle, number> = { cold: 1.2, proud: 1.5, sly: 1.3 };

export type MogulDecision = { type: "answerRival"; rivalId: string; pick: number } | { type: "rivalMove"; rivalId: string; move: RivalMove };
export function applyMogul(s: GameState, d: MogulDecision, say: Say): string | null {
  const m = rivals(s).find((x) => x.id === d.rivalId);
  if (!m) return "This rival is gone.";
  if (d.type === "answerRival") {
    const b = m.battle, h: Here | null = b && stands(s, m, b) ? { s, m, b, rng: rngOf(s, m, b), say } : null, o = h && KINDS[h.b.kind].show(h).options[d.pick];
    if (!o) return "This is already settled.";
    if (o.off) return "You can't do that now.";
    if (o.cost && groupMoney(s) < o.cost) return `This costs ${fmtM(o.cost)}.`;
    o.run();
    return null;
  }
  const o = movesFor(s, m).find((x) => x.id === d.move), me = m.name, h = { s };
  if (!o) return "You can't do that.";
  if (o.off) return `${o.off}.`;
  if (groupMoney(s) < o.cost) return `This costs ${fmtM(o.cost)}.`;
  const ok = o.chance === undefined || Rng.fromSeed(s.seed, `rivalmove:${m.id}:${d.move}:${s.week}`).chance(o.chance), tell = (who: "you" | "them", text: string, headline?: string) => {
    point(s, m, who, text); say(`⚔️ ${line(text)} ${m.you}–${m.them} against ${me}.`, who === "you" ? "good" : "bad", headline ? paper(m, headline, `${line(text)} It stands ${m.you}–${m.them}.`) : undefined); decide(s, m, say);
  };
  if (d.move === "buyout") {
    const co = mainOf(s), n = co.shareholders[m.id] ?? 0;
    raiseCash(s, co.id, o.cost); post(co, [["equity_capital", o.cost], ["cash", -o.cost]]);
    co.sharesOutstanding -= n; delete co.shareholders[m.id]; delete m.judged; m.purse += Math.round(o.cost * 0.5);
    say(`🧾 ${co.name} buys the shares of ${me} back for ${fmtM(o.cost)}.`, "good");
    return null;
  }
  pay(h, o.cost);
  if (d.move === "peace") { m.truce = s.week + PEACE; theySell(s, m); say(`🤝 Peace with ${me}, for a year.`, "good", paper(m, `${me} and ${mainOf(s).name} make peace`, "For a year, they say.", 80)); return null; }
  s.moguls!.turn = s.week + TURN; (m.did ??= {})[d.move] = s.week;
  if (d.move === "strike") { if (ok) { m.worth = Math.round(m.worth * 0.94); m.purse = Math.round(m.purse * 0.7); tell("you", `You hit ${me} where it hurts: ${m.from}`, `${mainOf(s).name} hits ${me}`); } else tell("them", `Your attack on ${me} goes wrong`); }
  if (d.move === "hunt") {
    if (ok) { m.purse = Math.round(m.purse * 0.85); s.moguls!.next = Math.max(s.moguls!.next, s.week + 6); for (const c of s.execCandidates ?? []) if (c.skill < 0.95) { c.skill = Math.min(0.99, Math.round((c.skill + 0.08) * 100) / 100); } tell("you", `The right hand of ${me} now works for you`, `${me} loses their right hand`); }
    else tell("them", `The right hand of ${me} said no, and told everybody`);
  }
  if (d.move === "dig") { if (ok) { m.worth = Math.round(m.worth * 0.92); m.purse = Math.round(m.purse * 0.5); tell("you", `A scandal around ${me}`, `What ${me} did not tell`); } else { tell("them", `${me} caught your detective`); s.moguls!.next = Math.min(s.moguls!.next, s.week + 1); } }
  return null;
}

// ───────────────────────── Every week ─────────────────────────

/**
 * How rich a rival can be. They are richer than you, but not richer than the richest people there are: if they always had twice
 * what you have, nobody could ever become number one. Once you are, they come from behind.
 */
const richest = (s: GameState, W: Cents): Cents => Math.max(W * 0.85, (richList(s).find((p) => !p.rival)?.worth ?? 0) * 0.92);

/** Somebody who wants your place. */
function arrive(s: GameState, slot: number, W: Cents, rng: Rng, say: Say): void {
  const M = s.moguls!, order = (["cold", "proud", "sly"] as MogulStyle[]).map((x) => ({ x, k: Rng.fromSeed(s.seed, `rivalstyle:${x}`).next() })).sort((a, b) => a.k - b.k).map((o) => o.x), style = order[slot]!;
  let free = CAST.filter((c) => c.style === style && !M.met.includes(c.name));
  if (!free.length) { M.met = M.met.filter((n) => !CAST.some((c) => c.name === n && c.style === style)); free = CAST.filter((c) => c.style === style); }
  const p = rng.pick(free), tough = Math.min(4, M.beaten.length), worth = round(Math.min(richest(s, W) * [0.92, 1, 0.8][slot]!, W * RICHER[slot]! * (1 + 0.2 * tough)) * rng.range(0.9, 1.1));
  const m: Mogul = { id: `rival${s.nextId++}`, name: p.name, from: p.from, style, line: p.line, slot, ...(tough ? { tough } : {}), worth, purse: Math.round(worth * CHEST * 0.8), history: [worth], since: s.week, you: 0, them: 0, owns: [], last: [] };
  M.met.push(p.name); M.list.push(m); M.list.sort((a, b) => a.slot - b.slot);
  M.next = Math.max(M.next, s.week + rng.int(3, 5)); M.arrive = s.week + 8;
  say(`⚔️ ${m.name}, rich from ${m.from}, has an eye on your company.`, "neutral", paper(m, `${m.name} wants what you have`, `${p.line} Worth ${fmtM(worth)}, made with ${m.from}. "${mainOf(s).name}? A nice little company."`, 93));
}
function startBattle(s: GameState, rng: Rng, say: Say): void {
  const M = s.moguls!, pool: { m: Mogul; kind: BattleKind; w: number }[] = [];
  for (const m of M.list) {
    if (m.battle || (m.truce ?? 0) > s.week || chest(m) < 0.08) continue;
    const likes = CAST.find((c) => c.name === m.name)?.likes ?? [];
    for (const kind of ["poach", "player", "auction", "stake", "war", "story", "bet"] as BattleKind[]) pool.push({ m, kind, w: (likes.includes(kind) ? 3 : 1) * (kind === M.recent.at(-1) ? 0.02 : M.recent.includes(kind) ? 0.15 : 1) });
  }
  while (pool.length) {
    let x = rng.next() * pool.reduce((a, p) => a + p.w, 0);
    const i = Math.max(0, pool.findIndex((p) => (x -= p.w) <= 0)), { m, kind } = pool.splice(i, 1)[0]!, b = KINDS[kind].start(s, m, rng);
    if (!b) continue;
    m.battle = { kind, week: s.week, until: s.week + OPEN_WEEKS, round: 0, ...b };
    M.recent = [...M.recent, kind].slice(-3);
    const q = battleOf(s, m)!;
    say(`⚔️ ${q.title}. You have ${OPEN_WEEKS} weeks to answer.`, "bad", paper(m, q.title, q.text, 90));
    return;
  }
  M.next = s.week + 3;
}

export function tickMoguls(s: GameState, { pnlFor, say }: FeatureCtx): void {
  const W = netWorth(s);
  if (!s.moguls && W < RIVALS_FROM[0]!) return;
  const top = s.moguls?.list.length ? richest(s, W) : 0;
  const M = (s.moguls ??= { list: [], next: 0, arrive: 0, turn: 0, met: [], beaten: [], loyal: {}, recent: [] }), rng = Rng.fromSeed(s.seed, `moguls:${s.week}`), co = mainOf(s), pnl = pnlFor(co), L = s.ownListing;
  for (const m of [...M.list]) {
    // They grow with you; the further behind they are, the harder they work. Every fight they lose keeps them smaller.
    // Whoever is above what a rival can have comes down in months, not years.
    const most = top * [0.92, 1, 0.8][m.slot]!, lead = 1 - 0.07 * (m.you - m.them), goal = Math.max(1, Math.min(most * Math.min(1, lead), Math.max(1, W) * RICHER[m.slot]! * (1 + 0.2 * (m.tough ?? 0)) * lead)), over = m.worth > most * 1.05;
    m.worth = Math.max(1_000_000_00, Math.round(m.worth * (1 + 0.0006 + clamp((over ? 0.12 : 0.012) * Math.log(goal / m.worth), over ? -0.05 : -0.002, 0.012) + rng.normal(0, 0.004))));
    m.purse = Math.min(Math.round(m.worth * CHEST), m.purse + Math.round(m.worth * REFILL));
    m.history = [...m.history, m.worth].slice(-60);
    if (m.truce !== undefined && (s.week >= m.truce || (m.style === "sly" && rng.chance(0.006)))) { if (s.week < m.truce) say(`⚔️ ${m.name} breaks the peace.`, "bad", paper(m, `${m.name} breaks the peace`, "A promise is only a promise.", 88)); delete m.truce; }
    if (m.bet && s.week >= m.bet.until) {
      const { goal: g, stake } = m.bet, won = W >= g, x = won ? stake : Math.min(stake, Math.max(0, Math.round(groupMoney(s) * 0.5)));
      delete m.bet;
      if (won) { get({ s, pnl }, x); spend(m, x); } else pay({ s, pnl }, x);
      noteMoney(s, `Bet with ${m.name}`, won ? x : -x);
      point(s, m, won ? "you" : "them", `You ${won ? "win" : "lose"} the bet with ${m.name}: ${fmtM(x)}`);
      say(`⚔️ You ${won ? "win" : "lose"} the bet with ${m.name}: ${fmtM(x)}. ${m.you}–${m.them}.`, won ? "good" : "bad", paper(m, won ? `${m.name} pays up` : `${m.name} wins the bet`, `${co.name} is worth ${fmtM(W)}; the bet was about ${fmtM(g)}.`, 87)); decide(s, m, say);
    }
    // With shares of yours they judge every quarter. Two good ones, and they have seen enough; after a year they go anyway.
    if (m.judged && L?.reported === s.week - 1) {
      const x = L.surprise ?? 0, good = x > 0.02, bad = x < -0.02;
      m.judged.all += 1; if (good) m.judged.good += 1;
      if (good || bad) { point(s, m, good ? "you" : "them", good ? "A good quarter, and they had to clap" : "A bad quarter, and they told everybody"); say(`⚔️ ${good ? "A good" : "A bad"} quarter, with ${m.name} among your owners. ${m.you}–${m.them}.`, good ? "good" : "bad"); }
      if (m.judged.good >= 2 || m.judged.all >= 4) { theySell(s, m); say(`🧾 ${m.name} sells the shares of ${co.name} again.`, "neutral"); }
      decide(s, m, say);
    }
    const b = m.battle;
    if (!b) continue;
    if (!stands(s, m, b)) { delete m.battle; M.next = s.week + 3; continue; }
    if (b.thing?.what === "hotel") { const l = s.brokers!.hotels.find((x) => x.id === b.thing!.id)!; l.weeksLeft = Math.max(l.weeksLeft, 3); }
    if (s.week >= b.until) { const h: Here = { s, m, b, rng: rngOf(s, m, b), say, pnl }, q = KINDS[b.kind].show(h); q.options[q.quiet]!.run(); }
  }
  if (M.gone?.length) M.gone = M.gone.filter((g) => s.week - g.week <= 26);
  for (const [id, until] of Object.entries(M.loyal)) if (until <= s.week) delete M.loyal[id];
  const slot = RIVALS_FROM.findIndex((from, i) => W >= from && !M.list.some((m) => m.slot === i));
  if (slot >= 0 && s.week >= M.arrive) return arrive(s, slot, W, rng, say);
  if (s.week >= M.next && !M.list.some((m) => m.battle)) startBattle(s, rng, say);
}

/** What a rival says about it, in their own way. */
export function quoteOf(s: GameState, m: Mogul): string {
  const k = m.battle?.kind;
  const Q: Record<MogulStyle, Partial<Record<BattleKind, string>> & { peace: string; ahead: string; behind: string; none: string }> = {
    cold: { poach: "Everybody has a price. I know this one.", player: "Business. Nothing personal.", auction: "I know what it is worth. Do you?", stake: "Your shares are cheap. So I buy them.", war: "I can do this for months. You?", story: "It is only paper.", bet: "Numbers don't lie. You are too expensive.", prize: "Fair. Take it, and let me work.", peace: "Quiet is good for business.", ahead: "I told you. Numbers.", behind: "You got lucky. I counted it.", none: "I am watching your books." },
    proud: { poach: "Your best people belong with the best.", player: "With me they would win something.", auction: "I want it. So I will have it.", stake: "Half the city should be mine. Why not you?", war: "There is only room for one of us here.", story: "Everybody is talking about you. Thank me.", bet: "You wouldn't dare.", prize: "Enjoy it. I would have.", peace: "I respect you. A little.", ahead: "Was that all?", behind: "This is not over.", none: "Nice company. For a beginner." },
    sly: { poach: "We only had lunch. A long one.", player: "I only asked how they were doing.", auction: "Go on, bid. I dare you.", stake: "I like your company. A lot.", war: "Low prices? A gift to the city.", story: "I only print what people tell me.", bet: "Just for fun, between friends.", prize: "Well played. Really.", peace: "Friends, for now.", ahead: "Did you not see that coming?", behind: "You are better than I heard.", none: "We should have dinner some day." },
  };
  const q = Q[m.style];
  return (k && q[k]) ?? ((m.truce ?? 0) > s.week ? q.peace : m.you > m.them ? q.behind : m.them > m.you ? q.ahead : q.none);
}
