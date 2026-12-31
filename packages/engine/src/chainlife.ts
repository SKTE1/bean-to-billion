import { Rng } from "./rng";
import { cents, type Cents } from "./money";
import { expense, post } from "./ledger";
import { CITIES } from "./data/cities";
import { groupMoney } from "./groupCash";
import { CHAIN_KINDS, OPEN_WEEKS, chainRefitCost, chainWeek, chains, openCost, roomFor, takenOver, type ChainKind, type StoreChain, type StoreGroup } from "./stores";
import { allStores } from "./regions";
import { clamp, fmtM } from "./sisters";
import { notLately, noteAsked, type Dilemma } from "./moments";
import type { Say } from "./features";
import type { Account, CityId, Entity, GameState } from "./types";

type Pnl = Partial<Record<Account, Cents>>;

/**
 * What keeps a chain you took over from running by itself. A rival in every city wants your shoppers, and grows where people
 * don't love your stores. You choose what your stores offer next to what is on the shelves, and what the boss works for. And
 * every month or two something comes up that a boss does not decide alone.
 */

// ───────────────────────── The rival ─────────────────────────

export interface Rival { name: string; /** 0..1 */ strength: number }
const RIVALS: Record<ChainKind, string[]> = {
  food: ["Happy Cart", "Kilo & Co.", "Green Crate", "Penny Pantry", "Honest Basket", "Corner Harvest"],
  beauty: ["Petal & Powder", "Velvet Mirror", "Rosy Lane", "Golden Comb", "Silk & Soap", "Little Vanity"],
  home: ["Nest & Nook", "Flat & Fine", "Cosy Corner", "Plain Pine", "Room Nine", "Lamp & Linen"],
};
/** The most a rival takes from stores nobody loves, and how fast it gets where it is going. */
const BITE = 0.37, RIVAL_PACE = 0.022;
export const rivalOf = (s: GameState, c: Pick<StoreChain, "city" | "kind">): string => Rng.fromSeed(s.seed, `rival:${c.city}:${c.kind}`).pick([...RIVALS[c.kind]]);
/** What a buyer reckons with: every chain gets a rival sooner or later. */
export const USUAL_RIVAL = 0.5;
/** The part of the shoppers that goes to the rival. */
export const rivalTakes = (s: GameState, c: StoreChain, t: { liked?: number; services?: ServiceId[]; rival?: number } = {}): number =>
  clamp(BITE * (t.rival ?? c.rival?.strength ?? 0) * (1.2 - (t.liked ?? c.liked)) * (1 - servicesDo(s, c, t.services).guard), 0, 0.35);
/** Where the rival is heading: up where people don't love your stores or where you have one on every corner. */
export function rivalGoal(s: GameState, c: StoreChain): number {
  const base = Rng.fromSeed(s.seed, `rivalbase:${c.city}:${c.kind}`).range(0.42, 0.75), full = c.stores / roomFor(c).best;
  return clamp(base + 0.6 * (0.65 - c.liked) + 0.2 * clamp(full - 0.9, 0, 0.6) - 0.25 * servicesDo(s, c).guard - PLANS[planOf(s)].rival + 0.15 * (s.industry?.fed.goods ?? 0), 0.05, 0.95);
}

// ───────────────────────── What the stores offer ─────────────────────────

export type ServiceId = "card" | "late" | "delivery" | "kitchen" | "selfpay" | "treat" | "try" | "draw" | "build";
interface Service { label: string; icon: string; tone: "green" | "gold" | "blue" | "violet" | "rose" | "teal"; text: string; kinds: ChainKind[]; /** To start it, in dollars a store. */ start: number; sales?: number; margin?: number; fixed?: number; liked?: number; /** How much it keeps the rival away. */ guard?: number }
export const SERVICES: Record<ServiceId, Service> = {
  card: { label: "Loyalty card", icon: "card", tone: "violet", text: "Points for every visit: the rival takes fewer people", kinds: ["food", "beauty", "home"], start: 35_000, margin: -0.003, liked: 0.025, guard: 0.45 },
  late: { label: "Open until late", icon: "moon", tone: "blue", text: "More sales, more hours to pay", kinds: ["food", "beauty", "home"], start: 38_000, sales: 0.047, fixed: 1.035 },
  delivery: { label: "Home delivery", icon: "truck", tone: "teal", text: "Vans that bring it home, a little less on every sale", kinds: ["food", "beauty", "home"], start: 80_000, sales: 0.072, margin: -0.004, fixed: 1.015, guard: 0.1 },
  kitchen: { label: "Fresh kitchen", icon: "bread", tone: "gold", text: "Warm bread and meals: more on every sale", kinds: ["food"], start: 100_000, margin: 0.0095, fixed: 1.03, liked: 0.03 },
  selfpay: { label: "Pay by yourself", icon: "phone", tone: "green", text: "No queue and fewer staff, but nobody says hello", kinds: ["food"], start: 90_000, fixed: 0.93, liked: -0.02 },
  treat: { label: "Make-up and nails", icon: "brush", tone: "rose", text: "A chair and someone who knows how", kinds: ["beauty"], start: 48_000, margin: 0.011, fixed: 1.035, liked: 0.04 },
  try: { label: "Try everything", icon: "flask", tone: "gold", text: "Every pot may be opened: more sales, more waste", kinds: ["beauty"], start: 55_000, sales: 0.062, margin: -0.006, liked: 0.02 },
  draw: { label: "We draw your room", icon: "ruler", tone: "violet", text: "Free advice, and people buy the whole room", kinds: ["home"], start: 140_000, sales: 0.065, fixed: 1.03, liked: 0.02 },
  build: { label: "We put it together", icon: "hammer", tone: "green", text: "Paid help at home: more on every sale", kinds: ["home"], start: 95_000, margin: 0.011, fixed: 1.03, liked: 0.03 },
};
export const SERVICE_SLOTS = 2, SERVICE_WEEKS = 8;
export const servicesFor = (kind: ChainKind): ServiceId[] => (Object.keys(SERVICES) as ServiceId[]).filter((id) => SERVICES[id].kinds.includes(kind));
/** How much shoppers of a city want it: hardly, some or many. It is another thing in every city. */
export function wantsService(s: GameState, c: Pick<StoreChain, "city" | "kind">, id: ServiceId): "few" | "some" | "many" { const x = Rng.fromSeed(s.seed, `service:${c.kind}:${c.city}:${id}`).next(); return x < 0.32 ? "few" : x < 0.72 ? "some" : "many"; }
const WANTED = { few: 0.4, some: 1, many: 1.55 };
/** What the services of a chain do to its sales, margin and costs. */
export function servicesDo(s: GameState, c: Pick<StoreChain, "city" | "kind" | "services">, list: ServiceId[] = c.services ?? []) {
  const out = { sales: 0, margin: 0, fixed: 1, liked: 0, guard: 0 }, up = (x: number, m: number) => (x > 0 ? x * m : x);
  for (const id of list) {
    const x = SERVICES[id], m = WANTED[wantsService(s, c, id)];
    out.sales += up(x.sales ?? 0, m); out.margin += up(x.margin ?? 0, m); out.liked += up(x.liked ?? 0, m); out.fixed *= (x.fixed ?? 1) < 1 ? 1 - (1 - x.fixed!) * m : x.fixed ?? 1; out.guard = Math.min(0.8, out.guard + (x.guard ?? 0) * m);
  }
  return out;
}
export const serviceCost = (c: StoreChain, id: ServiceId): Cents => cents(SERVICES[id].start * CITIES[c.city].constructionIndex) * allStores(c);
/** What a service adds a week after tax once people are used to it, or what stopping one costs. */
export function serviceGain(s: GameState, c: StoreChain, id: ServiceId): Cents {
  const now = c.services ?? [], has = now.includes(id), without = now.filter((x) => x !== id), withIt = [...without, id], add = servicesDo(s, c, withIt).liked - servicesDo(s, c, without).liked, tax = 1 - CITIES[c.city].corporateTax;
  // A rival that is still small will not stay small.
  const rival = Math.max(c.rival?.strength ?? 0, USUAL_RIVAL), at = (services: ServiceId[], liked: number) => chainWeek(s, c, { services, liked, rival, plain: true }).profit;
  return Math.round((at(withIt, clamp(c.liked + (has ? 0 : add), 0.05, 0.97)) - at(without, clamp(c.liked - (has ? add : 0), 0.05, 0.97))) * tax);
}

// ───────────────────────── What the boss works for ─────────────────────────

export type StorePlan = "steady" | "grow" | "earn" | "loved";
export const PLANS: Record<StorePlan, { label: string; icon: string; text: string; fixed: number; liked: number; rival: number; /** Stores in one go, and the years a new one may take. */ batch: number; years: number }> = {
  steady: { label: "Steady", icon: "smile", text: "New stores that pay back in 5 years, nothing special", fixed: 1, liked: 0, rival: 0, batch: 5, years: 5 },
  grow: { label: "Grow", icon: "crane", text: "Up to 10 new stores at a time, also those that need 7 years. The stores get a bit messy", fixed: 1.005, liked: -0.03, rival: 0.03, batch: 10, years: 7 },
  earn: { label: "Earn", icon: "coins", text: "3% lower costs and no new stores. People like it less, and the rival notices", fixed: 0.97, liked: -0.045, rival: -0.06, batch: 0, years: 0 },
  loved: { label: "Be loved", icon: "heart", text: "More staff: 2% higher costs. People like it more, and the rival loses ground", fixed: 1.02, liked: 0.05, rival: 0.12, batch: 3, years: 5 },
};
export const planOf = (s: GameState): StorePlan => (s.storeGroup?.boss ? s.storeGroup.plan ?? "steady" : "steady");

// ───────────────────────── What comes up ─────────────────────────

export interface ChainMod { what: string; until: number; sales?: number; margin?: number; costs?: number }
/** What is going on in a chain now: a strike, a price war, dearer supplies. */
export const modsOf = (s: GameState, c: StoreChain): ChainMod[] => (c.mods ?? []).filter((m) => m.until > s.week);
export type SceneKind = "war" | "pay" | "supplier" | "rivalsale" | "theft" | "warehouse" | "online" | "hype" | "tired" | "headhunt" | "film" | "station" | "deal" | "newcomer" | "sunday" | "fridge" | "mouse" | "parking" | "lottery" | "grandma" | "music" | "tomorrow";
export interface StoreScene { kind: SceneKind; chainId: string; week: number; until: number; n?: number }
export const SCENE_WEEKS = 4;

interface Here { s: GameState; G: StoreGroup; e: Entity; c: StoreChain; /** All chains of the same kind. */ same: StoreChain[]; x: StoreScene; rng: Rng; say: Say; /** The books of the week, when this happens during the week. */ pnl?: Pnl }
const salesOf = (s: GameState, list: StoreChain[]): Cents => list.reduce((a, c) => a + (c.history.at(-1)?.sales ?? chainWeek(s, c).sales), 0);
const round = (x: Cents) => Math.max(10_000_00, Math.round(x / 10_000_00) * 10_000_00);
const mod = (h: Here, list: StoreChain[], weeks: number, m: Omit<ChainMod, "until">) => { for (const c of list) (c.mods ??= []).push({ ...m, until: h.s.week + weeks }); };
const like = (list: StoreChain[], x: number) => { for (const c of list) c.liked = clamp(c.liked + x, 0.05, 0.97); };
const push = (c: StoreChain, x: number) => { if (c.rival) c.rival.strength = clamp(c.rival.strength + x, 0.03, 0.97); };
const pay = (h: Here, cost: Cents, how: "marketing" | "wages" | "cogs" | "maintenance" | "fees" = "marketing") => { if (cost > 0) expense(h.e, how, cost, h.pnl); };
const builds = (h: Here, n: number, cost: Cents): void => { post(h.e, [["fixed_assets", cost], ["cash", -cost]]); h.c.paid = (h.c.paid ?? 0) + cost; h.c.opening = { stores: n, weeksLeft: OPEN_WEEKS }; };
const space = (c: StoreChain) => (c.opening ? 0 : roomFor(c).most - c.stores);
const KIND_WORD: Record<ChainKind, string> = { food: "supermarkets", beauty: "beauty stores", home: "home stores" };

/** Every kind of question: when it can come up, and what it is about. `quiet` is what the boss does when you say nothing. */
const SCENES: Record<SceneKind, { can: (c: StoreChain, s: GameState) => boolean; show: (h: Here) => Dilemma }> = {
  war: { can: (c) => (c.rival?.strength ?? 0) > 0.25, show: (h) => {
    const { c } = h, lose = 0.05 + 0.2 * (1.1 - c.liked), cost = round(salesOf(h.s, [c]) * 0.35), city = CITIES[c.city].name, r = c.rival!.name;
    return { icon: "swords", title: `${r} cuts its prices in ${city}`, text: c.liked > 0.7 ? `People love ${c.name}, so most of them will stay.` : `People don't love ${c.name} yet, so many will go and look.`, quiet: 1, options: [
      { label: "Cut ours too", sub: "3 cents less on a dollar for 12 weeks, and the rival gives up sooner", run: () => { mod(h, [c], 12, { what: "Low prices against the rival", margin: -0.03 }); push(c, -0.16); h.say(`🏷️ ${c.name} cuts its prices too.`, "neutral"); } },
      { label: "Let them", sub: `${Math.round(lose * 100)}% fewer sales for 12 weeks`, run: () => { mod(h, [c], 12, { what: "Price war", sales: -lose }); push(c, 0.06); } },
      { label: "Show what we are worth", sub: `A campaign: ${Math.round(lose * 40)}% fewer sales, and people like us more`, cost, run: () => { pay(h, cost); mod(h, [c], 12, { what: "Price war", sales: -lose * 0.4 }); like([c], 0.04); push(c, -0.05); h.say(`📣 ${c.name} shows why it is worth a little more.`, "good"); } }] };
  } },
  pay: { can: () => true, show: (h) => {
    const { same } = h, K = KIND_WORD[h.c.kind];
    return { icon: "team", title: `The staff of your ${K} want more pay`, text: `They all ask together, in ${same.length === 1 ? CITIES[h.c.city].name : `${same.length} cities`}. If it goes wrong, the doors stay shut.`, quiet: 1, options: [
      { label: "Pay them what they ask", sub: "3% higher costs for a year, and happier stores", run: () => { mod(h, same, 52, { what: "Better pay", costs: 0.03 }); like(same, 0.03); h.say(`🤝 Better pay for everybody in your ${K}.`, "good"); } },
      { label: "Meet halfway", sub: "1.5% higher costs for a year. 1 in 3: they strike anyway", run: () => { mod(h, same, 52, { what: "Better pay", costs: 0.015 }); if (h.rng.chance(1 / 3)) strike(h, same); else h.say(`🤝 Your ${K} and their staff meet halfway.`, "good"); } },
      { label: "Say no", sub: "Most likely 3 weeks of strike", run: () => { if (h.rng.chance(0.75)) strike(h, same); else h.say(`The staff of your ${K} grumble, and go on.`, "neutral"); } }] };
  } },
  supplier: { can: () => true, show: (h) => {
    const { same } = h, all = salesOf(h.s, same), own = same.reduce((a, c) => a + c.ownBrand, 0) / same.length, cost = round(all * 0.5);
    return { icon: "truck", title: "Your biggest supplier wants more", text: `It asks 6% more for everything it sells in your ${KIND_WORD[h.c.kind]}. Its brands are well known.`, quiet: 0, options: [
      { label: "Pay it", sub: "0.8 cent less on a dollar, half a year", run: () => { mod(h, same, 26, { what: "Dearer supplies", margin: -0.008 }); } },
      { label: "Off the shelves", sub: "6% fewer sales for 10 weeks, then it comes back cheaper", run: () => { mod(h, same, 10, { what: "A big brand is gone", sales: -0.06 }); mod(h, same, 52, { what: "Cheaper supplies", margin: 0.004 }); h.say("📦 Empty places on the shelves: your stores throw out a big supplier.", "neutral"); } },
      { label: "Make it ourselves", sub: own >= 0.15 ? "Your own brand takes its place and grows by 6%" : "Your own brand is still too small for that (15%)", cost, off: own < 0.15, run: () => { pay(h, cost, "cogs"); for (const c of same) c.ownBrand = clamp(c.ownBrand + 0.06, 0, 0.5); h.say("🏷️ Your own brand takes the place of a big supplier.", "good"); } }] };
  } },
  rivalsale: { can: (c) => (c.rival?.strength ?? 0) > 0.3 && space(c) >= 4, show: (h) => {
    const { c, x } = h, n = x.n ?? 4, few = Math.max(2, Math.round(n / 3)), one = openCost(c), city = CITIES[c.city].name, r = c.rival!.name;
    return { icon: "handshake", title: `${r} is for sale in ${city}`, text: `The owners stop. Whoever buys the ${n} stores has the city almost for themselves.`, quiet: 2, options: [
      { label: `Buy all ${n} stores`, sub: "They become yours, and there is hardly a rival left", cost: Math.round(one * 0.95) * n, run: () => { builds(h, n, Math.round(one * 0.95) * n); c.rival!.strength = 0.05; h.say(`🛍️ ${h.e.name} buys ${r} in ${city}. Its ${n} stores become ${c.name}.`, "good"); } },
      { label: `Only the ${few} best`, sub: "The rest closes, and someone new may come", cost: Math.round(one * 1.05) * few, run: () => { builds(h, few, Math.round(one * 1.05) * few); push(c, -0.15); } },
      { label: "Leave it", sub: "A stronger owner takes over", run: () => { push(c, 0.22); h.say(`⚠️ ${r} in ${city} has a new owner with deep pockets.`, "bad"); } }] };
  } },
  mouse: { can: (c) => c.kind === "food", show: (h) => {
    const { c } = h, all = salesOf(h.s, [c]), cost = round(all * 0.25);
    return { icon: "warning", title: `There is a mouse in ${CITIES[c.city].name}`, text: `In the window of ${c.name}, next to the cheese, looking out. Nine thousand people took a picture. It is a very photogenic mouse.`, quiet: 0, options: [
      { label: "Close, clean, and open again", sub: "A week less of sales in that city, and nobody talks about it any more", cost, run: () => { pay(h, cost, "maintenance"); like([c], 0.01); } },
      { label: "Give it a name", sub: "Half a chance that people laugh. If not, 7% fewer sales for 10 weeks", run: () => { if (h.rng.chance(0.5)) { like([c], 0.03); h.say("🐭 Its name is Gerard. Children bring him cheese.", "good"); } else { mod(h, [c], 10, { what: "The mouse", sales: -0.07 }); h.say("🐭 The inspectors don't know that it has a name.", "bad"); } } },
      { label: "It is a toy", sub: "It blinks. 4% fewer sales for 8 weeks", run: () => { mod(h, [c], 8, { what: "The mouse", sales: -0.04 }); } }] };
  } },
  parking: { can: (c) => c.stores >= 5, show: (h) => {
    const { c } = h, city = CITIES[c.city].name, cost = round(salesOf(h.s, [c]) * 0.55);
    return { icon: "car", title: `No more cars in the centre of ${city}`, text: `From next month people walk. ${c.name} has a very large car park there, and a duck lives on it now.`, quiet: 1, options: [
      { label: "Make a square of it, with trees", sub: "4% more sales there for a year, and people like us more", cost, run: () => { pay(h, cost, "maintenance"); mod(h, [c], 52, { what: "The square", sales: 0.04 }); like([c], 0.03); h.say(`🌳 The nicest square of ${city} belongs to ${c.name}. The duck stays.`, "good"); } },
      { label: "Bring it to their door", sub: "2 cents less on a dollar for 20 weeks. Nobody goes away", run: () => { mod(h, [c], 20, { what: "Brought to the door", margin: -0.02 }); } },
      { label: "They can walk", sub: "5% fewer sales for 26 weeks", run: () => { mod(h, [c], 26, { what: "No cars in the centre", sales: -0.05 }); } }] };
  } },
  lottery: { can: () => true, show: (h) => {
    const { c, same } = h, all = salesOf(h.s, same), cost = round(all * 0.3);
    return { icon: "ticket", title: "Four hundred winners, one prize", text: `${c.name} had a lottery with one car. Somebody printed the winning number four hundred times. They are all here, and they all brought their family.`, quiet: 1, options: [
      { label: "A car for everybody", sub: "Small ones. Nobody will ever forget it: 5% more sales for 16 weeks", cost: round(cost * 2.2), run: () => { pay(h, round(cost * 2.2)); mod(h, same, 16, { what: "Four hundred cars", sales: 0.05 }); like(same, 0.03); h.say("🚗 Four hundred small red cars drive through the city, one behind the other.", "good"); } },
      { label: "Draw again, and dinner for the others", sub: "Most of them like dinner", cost: round(cost * 0.5), run: () => { pay(h, round(cost * 0.5)); } },
      { label: "Only the first one wins", sub: "The other 399 stay for a while", run: () => { like([c], -0.05); h.say(`🎟️ 399 people stand in front of ${c.name} with a ticket.`, "bad"); } }] };
  } },
  grandma: { can: (c) => c.stores >= 3, show: (h) => {
    const { c } = h, all = salesOf(h.s, [c]), cost = round(all * 0.2), food = c.kind === "food";
    return { icon: "heart", title: food ? "The best jam comes from number 14" : "The best soap comes from number 14", text: `She is 82, she makes it in her kitchen in ${CITIES[c.city].name}, and people ask for it at ${c.name} every day. She can make nine a day. Ten when it rains.`, quiet: 1, options: [
      { label: "Build her a larger kitchen", sub: "2 in 3 that it still tastes the same: 5% more sales for 26 weeks".replace("tastes", food ? "tastes" : "smells"), cost, run: () => { pay(h, cost); if (h.rng.chance(2 / 3)) { mod(h, [c], 26, { what: "From number 14", sales: 0.05 }); like([c], 0.02); h.say("👵 She has eleven people now, and all of them do it wrong, she says. It sells out every day.", "good"); } else h.say("👵 It was the old spoon. Nobody can find the old spoon.", "neutral"); } },
      { label: "Nine a day", sub: "People stand in line for it, and buy something else too", run: () => { mod(h, [c], 12, { what: "Nine a day", sales: 0.015 }); } },
      { label: "Make it ourselves, with her face on it", sub: "0.6 cent more on a dollar for half a year. 1 in 2 that she calls a newspaper", run: () => { mod(h, [c], 26, { what: "Her face on it", margin: 0.006 }); if (h.rng.chance(0.5)) { like([c], -0.06); h.say(`👵 "That is not my jam," she says on television.`.replace("jam", food ? "jam" : "soap"), "bad"); } } }] };
  } },
  music: { can: () => true, show: (h) => {
    const { same, c } = h, all = salesOf(h.s, same), cost = round(all * 0.12);
    return { icon: "mic", title: "The same song since 2011", text: `A woman at the till of ${c.name} heard it forty thousand times. She wrote you a letter. It rhymes.`, quiet: 1, options: [
      { label: "Musicians in every store, on Saturday", sub: "3% more sales for 20 weeks", cost, run: () => { pay(h, cost); mod(h, same, 20, { what: "Music on Saturday", sales: 0.03 }); like(same, 0.01); h.say("🎻 On Saturday people shop to a violin. They walk slower, and they buy more.", "good"); } },
      { label: "Let the people at the till choose", sub: "It is loud on Mondays. They like it", run: () => { like(same, 0.01); } },
      { label: "It is a good song", sub: "She hums it at you", run: () => { like(same, -0.01); } }] };
  } },
  tomorrow: { can: (c) => c.kind === "food" && c.stores >= 4, show: (h) => {
    const { c, same } = h, all = salesOf(h.s, same), cost = round(all * 0.18);
    return { icon: "bread", title: "Forty trucks of good bread, in the bin", text: `Every night, at ten past nine. A student stood behind ${c.name} in ${CITIES[c.city].name} with a camera and a spoon.`, quiet: 0, options: [
      { label: "Give it away, every night", sub: "To who needs it. People like us a lot more", cost, run: () => { pay(h, cost); like(same, 0.045); h.say("🥖 At ten past nine there is a table outside. The student helps, with the spoon.", "good"); } },
      { label: "Half price after eight", sub: "2% more sales, and a little less on each, for a year", run: () => { mod(h, same, 52, { what: "Half price after eight", sales: 0.02, margin: -0.003 }); } },
      { label: "Put a lock on the bin", sub: "The film gets a second part", run: () => { like(same, -0.05); } }] };
  } },
  theft: { can: (c) => c.stores >= 4, show: (h) => {
    const { c } = h, cost = round(cents(9_000) * c.stores);
    return { icon: "siren", title: `A lot is stolen in ${CITIES[c.city].name}`, text: `Every week more disappears from the shelves of ${c.name}.`, quiet: 1, options: [
      { label: "Guards at the door", sub: "2.5% higher costs for half a year. It stops at once, but it is less cosy", run: () => { mod(h, [c], 26, { what: "Guards at the door", costs: 0.025 }); like([c], -0.02); } },
      { label: "Cameras and gates", sub: "Pay once, half a cent less on a dollar until they hang", cost, run: () => { pay(h, cost, "maintenance"); mod(h, [c], 8, { what: "Theft", margin: -0.005 }); } },
      { label: "Live with it", sub: "1.2 cents less on a dollar for half a year", run: () => { mod(h, [c], 26, { what: "Theft", margin: -0.012 }); } }] };
  } },
  warehouse: { can: (c) => c.stores >= 6, show: (h) => {
    const { c, s } = h, cost = round(salesOf(s, [c]) * 0.55), others = takenOver(s).filter((o) => o !== c && o.city === c.city);
    return { icon: "fire", title: `Fire in the warehouse of ${c.name}`, text: "Nobody is hurt, but nothing is left. The stores have goods for three days.", quiet: 0, options: [
      { label: "Rent another one today", sub: "Dear, and the shelves stay full", cost, run: () => { pay(h, cost, "cogs"); h.say(`🚚 ${c.name} rents a warehouse within a day.`, "good"); } },
      { label: "Share with a sister", sub: others.length ? `${others[0]!.name} makes room: 1 cent less on a dollar in both, 8 weeks` : "You have no other chain in this city", off: !others.length, run: () => { mod(h, [c, others[0]!], 8, { what: "Sharing a warehouse", margin: -0.01 }); } },
      { label: "Wait for the builders", sub: "Half-empty shelves: 25% fewer sales for 7 weeks", run: () => { mod(h, [c], 7, { what: "Half-empty shelves", sales: -0.25 }); like([c], -0.04); push(c, 0.08); } }] };
  } },
  online: { can: (c) => !c.services?.includes("delivery") && !c.adding, show: (h) => {
    const { c } = h, full = (c.services?.length ?? 0) >= SERVICE_SLOTS, cost = Math.round(serviceCost(c, "delivery") * 0.5), nicer = round(salesOf(h.s, [c]) * 0.3);
    return { icon: "phone", title: "Everything online, free to your door", text: `A web shop in ${CITIES[c.city].name} sells what ${c.name} sells. Young people like it.`, quiet: 2, options: [
      { label: "Deliver at home ourselves", sub: full ? "Your stores already do two extra things" : "Home delivery for half the price, ready in 8 weeks", cost, off: full, run: () => { pay(h, cost, "maintenance"); c.adding = { id: "delivery", weeksLeft: SERVICE_WEEKS }; } },
      { label: "Make coming here a treat", sub: "People like the stores more, 3% fewer sales for 20 weeks", cost: nicer, run: () => { pay(h, nicer); like([c], 0.05); mod(h, [c], 20, { what: "A web shop", sales: -0.03 }); } },
      { label: "It will pass", sub: "Half a chance that it does. If not: 10% fewer sales for half a year", run: () => { if (h.rng.chance(0.5)) h.say(`The web shop in ${CITIES[c.city].name} is gone already.`, "good"); else { mod(h, [c], 26, { what: "A web shop", sales: -0.1 }); h.say(`📱 The web shop in ${CITIES[c.city].name} takes a tenth of what ${c.name} sells.`, "bad"); } } }] };
  } },
  hype: { can: () => true, show: (h) => {
    const { same } = h, all = salesOf(h.s, same), big = round(all * 0.7), small = round(all * 0.2), what = { food: "a green lemonade", beauty: "a lipstick that changes colour", home: "a lamp shaped like a mushroom" }[h.c.kind];
    return { icon: "burst", title: `Everybody wants ${what}`, text: "All phones are full of it. The maker sells to whoever orders first. Nobody knows how long it lasts.", quiet: 1, options: [
      { label: "Buy the whole lot", sub: "3 in 5: 15% more sales for 10 weeks. Otherwise it stays on the shelf", cost: big, run: () => { pay(h, big, "cogs"); if (h.rng.chance(0.6)) { mod(h, same, 10, { what: "Only you have it", sales: 0.15, margin: 0.012 }); h.say(`🔥 Queues at your ${KIND_WORD[h.c.kind]}: only you have ${what}.`, "good"); } else h.say(`📦 The hype is over, and your stores are full of it.`, "bad"); } },
      { label: "A small order", sub: "3% more sales for 8 weeks", cost: small, run: () => { pay(h, small, "cogs"); mod(h, same, 8, { what: "A popular product", sales: 0.03, margin: 0.004 }); } },
      { label: "Not for us", sub: "Your rivals sell it: they get a bit stronger", run: () => { for (const c of same) push(c, 0.04); } }] };
  } },
  tired: { can: (c) => c.stores >= 10, show: (h) => {
    const { c } = h, n = h.x.n ?? 3, cost = round(cents(CHAIN_KINDS[c.kind].refit * CITIES[c.city].constructionIndex) * n * 1.6), back = Math.round(openCost(c) * 0.25) * n;
    return { icon: "trend_down", title: `${n} stores of ${c.name} lose money`, text: `The street around them has changed. They pull the others in ${CITIES[c.city].name} down.`, quiet: 0, options: [
      { label: `Close the ${n}`, sub: `The leases bring in ${fmtM(back)}. Some shoppers go to the rival`, run: () => { c.stores -= n; const book = Math.min(back, Math.max(0, h.e.ledger.fixed_assets + h.e.ledger.accum_depreciation)); post(h.e, [["cash", back], ["fixed_assets", -book], ["other_income", -(back - book)]], h.pnl); c.paid = Math.max(0, (c.paid ?? 0) - book); push(c, 0.05); h.say(`🔒 ${c.name} closes ${n} weak stores.`, "neutral"); } },
      { label: "Something new there", sub: "Smaller stores for the people who live there now", cost, run: () => { pay(h, cost, "maintenance"); like([c], 0.04); push(c, -0.04); h.say(`✨ ${c.name} turns ${n} weak stores into something the street wants.`, "good"); } },
      { label: "Give them a year", sub: "2% higher costs for a year", run: () => { mod(h, [c], 52, { what: "Weak stores", costs: 0.02 }); } }] };
  } },
  headhunt: { can: (_c, s) => !!s.storeGroup?.boss && s.week - (s.storeGroup.boss.since ?? 0) > 26 && s.storeGroup.boss.skill > 0.55, show: (h) => {
    const b = h.G.boss!, first = b.name.split(" ")[0]!, bonus = b.salaryWeek * 40;
    return { icon: "suit", title: `Another company wants ${b.name}`, text: `They offer half as much again. ${first} tells you first.`, quiet: 0, options: [
      { label: "Match it", sub: `From ${fmtM(b.salaryWeek)} to ${fmtM(Math.round(b.salaryWeek * 1.45))} a week. ${first} stays`, run: () => { b.salaryWeek = Math.round(b.salaryWeek * 1.45); b.since = h.s.week; h.say(`🤝 ${b.name} stays at ${h.e.name}.`, "good"); } },
      { label: "A bonus and a good talk", sub: `3 in 4 that ${first} stays`, cost: bonus, run: () => { pay(h, bonus, "wages"); if (h.rng.chance(0.75)) { b.since = h.s.week; h.say(`🤝 ${b.name} stays at ${h.e.name}.`, "good"); } else { h.G.boss = null; h.say(`👋 ${b.name} takes the bonus and leaves ${h.e.name}.`, "bad"); } } },
      { label: "Good luck there", sub: "You need someone new", run: () => { h.G.boss = null; h.say(`👋 ${b.name} leaves ${h.e.name}.`, "neutral"); } }] };
  } },
  film: { can: () => true, show: (h) => {
    const { same } = h, cost = round(salesOf(h.s, same) * 0.12);
    return { icon: "film", title: "A film about one of your suppliers", text: "It shows long days and low pay in the factory. Your name is in it twice.", quiet: 1, options: [
      { label: "Stop buying there", sub: "Half a cent less on a dollar for half a year. People respect it", run: () => { mod(h, same, 26, { what: "A dearer supplier", margin: -0.005 }); like(same, 0.02); h.say("🎬 Your stores stop buying from the factory in the film.", "good"); } },
      { label: "Send somebody to look", sub: "2 in 3 that it gets better there. Otherwise people are angry", cost, run: () => { pay(h, cost, "fees"); if (h.rng.chance(2 / 3)) h.say("🎬 The factory in the film pays better now, because of you.", "good"); else { like(same, -0.04); h.say("🎬 Nothing changed at the factory in the film. People noticed.", "bad"); } } },
      { label: "Say nothing", sub: "Maybe nobody sees it. Maybe everybody does", run: () => { if (h.rng.chance(0.45)) h.say("The film about your supplier had few viewers.", "neutral"); else { like(same, -0.07); mod(h, same, 12, { what: "The film", sales: -0.04 }); h.say("🎬 Everybody talks about the film, and about your stores.", "bad"); } } }] };
  } },
  station: { can: (c) => !c.spot && space(c) >= 2, show: (h) => {
    const { c } = h, one = openCost(c), city = CITIES[c.city].name;
    return { icon: "train", title: `A place in the station of ${city}`, text: "Eighty thousand people walk past it every day. The railway wants an answer this month.", quiet: 2, options: [
      { label: "Our finest store", sub: `4% more sales in all of ${city}, for good`, cost: one * 6, run: () => { builds(h, 1, one * 6); c.spot = true; like([c], 0.02); h.say(`🚉 ${c.name} gets the best place in the station of ${city}.`, "good"); } },
      { label: "A small one", sub: "Two normal stores' worth of sales", cost: Math.round(one * 2.3), run: () => { builds(h, 2, Math.round(one * 2.3)); } },
      { label: "Leave it", sub: `${c.rival?.name ?? "Another chain"} takes it`, run: () => { push(c, 0.08); } }] };
  } },
  deal: { can: (c) => (c.rival?.strength ?? 0) > 0.35, show: (h) => {
    const { c } = h, r = c.rival!.name, city = CITIES[c.city].name, fine = round(salesOf(h.s, [c]) * 1.6);
    return { icon: "eye", title: `A quiet word from ${r}`, text: `"Why do we fight? If we both keep our prices up in ${city}, we both win." That is against the law.`, quiet: 1, options: [
      { label: "Shake hands", sub: `3 cents more on a dollar for 30 weeks. 2 in 5: a fine of ${fmtM(fine)}`, run: () => { if (h.rng.chance(0.4)) { pay(h, fine, "fees"); like([c], -0.08); h.say(`⚖️ ${c.name} and ${r} made a secret price deal in ${city}: a fine of ${fmtM(fine)}.`, "bad"); } else mod(h, [c], 30, { what: "A quiet deal", margin: 0.03 }); } },
      { label: "No, thank you", sub: "Everything stays as it is", run: () => undefined },
      { label: "Tell the watchdog", sub: `${r} gets into trouble, and people trust you more`, run: () => { push(c, -0.14); like([c], 0.02); mod(h, takenOver(h.s).filter((o) => o !== c && o.city === c.city), 10, { what: "The watchdog looks at everyone", costs: 0.02 }); mod(h, [c], 10, { what: "Letters from lawyers", costs: 0.03 }); h.say(`⚖️ ${r} wanted a secret price deal. ${c.name} told the watchdog.`, "good"); } }] };
  } },
  newcomer: { can: (c) => !!c.rival && c.rival.strength < 0.6 && c.stores >= 5, show: (h) => {
    const { c } = h, city = CITIES[c.city].name, cost = round(salesOf(h.s, [c]) * 0.6), r = c.rival!.name;
    return { icon: "flag", title: `${r} has big plans in ${city}`, text: "It has found new money and looks at the streets around your stores.", quiet: 2, options: [
      { label: "Be there first", sub: "Rent the best corners before them, and keep them empty", cost, run: () => { pay(h, cost, "fees"); push(c, 0.03); h.say(`🔑 ${c.name} takes the best corners of ${city} before ${r} can.`, "good"); } },
      { label: "A big party for our shoppers", sub: "People like us more, and the rival grows less", cost: Math.round(cost / 2), run: () => { pay(h, Math.round(cost / 2)); like([c], 0.03); push(c, 0.12); } },
      { label: "Wait and see", sub: "The rival gets a lot stronger", run: () => { push(c, 0.28); h.say(`🏗️ ${r} opens around the corner of your stores in ${city}.`, "bad"); } }] };
  } },
  sunday: { can: () => true, show: (h) => {
    const { c, s } = h, here = takenOver(s).filter((o) => o.city === c.city), city = CITIES[c.city].name, cost = round(salesOf(s, here) * 0.15);
    return { icon: "calendar", title: `${city} wants quiet Sundays`, text: `From next month shops there close on Sunday. That is ${here.length === 1 ? "one chain" : `${here.length} chains`} of yours.`, quiet: 0, options: [
      { label: "Close, and open longer on Saturday", sub: "3% fewer sales and 1% higher costs, for a year", run: () => { mod(h, here, 52, { what: "Quiet Sundays", sales: -0.03, costs: 0.01 }); } },
      { label: "Ask for an exception", sub: "Half a chance. Otherwise 5% fewer sales for a year", cost, run: () => { pay(h, cost, "fees"); if (h.rng.chance(0.5)) h.say(`⚖️ Your stores in ${city} may stay open on Sunday.`, "good"); else { mod(h, here, 52, { what: "Quiet Sundays", sales: -0.05 }); h.say(`⚖️ No exception: your stores in ${city} close on Sunday.`, "bad"); } } },
      { label: "Give everybody the day off", sub: "5% fewer sales, 2% lower costs, and staff and shoppers like it", run: () => { mod(h, here, 52, { what: "Quiet Sundays", sales: -0.05, costs: -0.02 }); like(here, 0.04); h.say(`☀️ Your stores in ${city} give everybody the Sunday off.`, "good"); } }] };
  } },
  fridge: { can: (c) => c.look < 0.8 && !c.refit, show: (h) => {
    const { c } = h, cost = Math.round(chainRefitCost(c) * 0.35);
    return { icon: "bolt", title: `Old machines at ${c.name}`, text: `${c.kind === "food" ? "Three fridges broke last week." : "The lights go out twice a week."} It costs power, and people see it.`, quiet: 1, options: [
      { label: "All new, and green", sub: "2% lower costs for two years, and the stores look better", cost, run: () => { pay(h, cost, "maintenance"); mod(h, [c], 104, { what: "New machines", costs: -0.02 }); c.look = clamp(c.look + 0.12, 0.2, 1); h.say(`🌱 New machines in all stores of ${c.name}.`, "good"); } },
      { label: "Repair the worst", sub: "Goes well for a while: 1% higher costs for a year", run: () => { mod(h, [c], 52, { what: "Old machines", costs: 0.01 }); } },
      { label: "Leave it", sub: "Half a chance of 10 weeks with 6% fewer sales", run: () => { c.look = clamp(c.look - 0.06, 0.2, 1); if (h.rng.chance(0.5)) { mod(h, [c], 10, { what: "Broken machines", sales: -0.06 }); h.say(`💡 Doors shut at ${c.name}: the machines broke down.`, "bad"); } } }] };
  } },
};
function strike(h: Here, list: StoreChain[]): void { mod(h, list, 3, { what: "Strike", sales: -0.5 }); like(list, -0.04); h.say(`🪧 Strike in your ${KIND_WORD[h.c.kind]}: half of the doors stay shut for three weeks.`, "bad"); }

function here(s: GameState, e: Entity, say: Say, pnl?: Pnl): Here | null {
  const G = s.storeGroup, x = G?.scene, c = x && s.chains?.[x.chainId];
  return G && x && c && c.since !== undefined && !c.label ? { s, G, e, c, x, say, pnl, same: takenOver(s).filter((o) => o.kind === c.kind), rng: Rng.fromSeed(s.seed, `sceneanswer:${x.kind}:${x.week}`) } : null;
}
/** The question on the table for the chains you took over, or null. */
export function storeMoment(s: GameState): (Dilemma & { chainId: string; until: number }) | null {
  const G = s.storeGroup, h = G ? here(s, s.entities[G.companyId]!, () => undefined) : null;
  return h && SCENES[h.x.kind].can(h.c, s) ? { ...SCENES[h.x.kind].show(h), chainId: h.c.id, until: h.x.until } : null;
}
function settle(G: StoreGroup, week: number, rng: Rng): void { delete G.scene; G.nextScene = week + rng.int(4, 8); }
/** You choose. */
export function answerStores(s: GameState, e: Entity, pick: number, say: Say): string | null {
  const h = here(s, e, say), o = h && SCENES[h.x.kind].show(h).options[pick];
  if (!h || !o) return "This is already settled.";
  if (o.off) return `${o.sub}.`;
  if (o.cost && e.ledger.cash < o.cost) return `This costs ${fmtM(o.cost)}.`;
  o.run(); settle(h.G, s.week, h.rng);
  return null;
}
/** The boss, or nobody: what happens when you say nothing. Never something dear. */
function byItself(h: Here): void {
  const m = SCENES[h.x.kind].show(h), can = (i: number) => { const o = m.options[i]; return !!o && !o.off && (o.cost ?? 0) <= Math.min(h.e.ledger.cash, groupMoney(h.s) * 0.1); };
  const i = h.G.boss && can(m.quiet) ? m.quiet : [2, 1, 0].find(can) ?? -1;
  if (i >= 0) { h.say(`🛍️ ${h.G.boss && h.x.kind !== "headhunt" ? `${h.G.boss.name} decides` : "Nobody decided"}, ${m.title.charAt(0).toLowerCase()}${m.title.slice(1)}: ${m.options[i]!.label.toLowerCase()}.`, "neutral"); m.options[i]!.run(); }
  settle(h.G, h.s.week, h.rng);
}

// ───────────────────────── Every week ─────────────────────────

/** Rivals move, builders finish what your stores will offer, and now and then something comes up. */
export function runChainLife(s: GameState, e: Entity, say: Say, pnl: Pnl): void {
  const G = s.storeGroup!, list = takenOver(s), rng = Rng.fromSeed(s.seed, `chainlife:${s.week}`);
  for (const c of list) {
    c.rival ??= { name: rivalOf(s, c), strength: 0.05 };
    const was = c.rival.strength, now = clamp(was + (rivalGoal(s, c) - was) * RIVAL_PACE + rng.normal(0, 0.006), 0.03, 0.97);
    c.rival.strength = now;
    if (was < 0.5 && now >= 0.5) say(`⚠️ ${c.rival.name} now takes ${Math.round(rivalTakes(s, c) * 100)}% of the shoppers of ${c.name} in ${CITIES[c.city].name}.`, "bad");
    if (c.mods?.length) c.mods = c.mods.filter((m) => m.until > s.week);
    if (c.adding && (c.adding.weeksLeft -= 1) <= 0) { const id = c.adding.id; delete c.adding; c.services = [...(c.services ?? []).filter((x) => x !== id), id].slice(-SERVICE_SLOTS); say(`✨ New at ${c.name}: ${SERVICES[id].label.toLowerCase()}.`, "good"); }
  }
  if (G.scene) {
    const h = here(s, e, say, pnl);
    if (!h || !SCENES[h.x.kind].can(h.c, s)) settle(G, s.week, rng); else if (s.week >= h.x.until) byItself(h);
    return;
  }
  if (!list.length) return;
  G.nextScene ??= s.week + rng.int(2, 5);
  if (s.week < G.nextScene) return;
  // Something new, in a chain where it can happen; not what came up lately.
  const open = notLately((Object.keys(SCENES) as SceneKind[]).map((k) => ({ k, at: list.filter((c) => SCENES[k].can(c, s)) })).filter((x) => x.at.length), G.lastScenes);
  if (!open.length) { G.nextScene = s.week + 3; return; }
  const { k, at } = rng.pick(open), c = rng.pick(at), n = k === "rivalsale" ? clamp(Math.round(c.stores * 0.25), 3, Math.min(20, space(c))) : k === "tired" ? clamp(Math.round(c.stores * 0.08), 2, 8) : undefined;
  G.scene = { kind: k, chainId: c.id, week: s.week, until: s.week + SCENE_WEEKS, ...(n ? { n } : {}) };
  G.lastScenes = noteAsked(G.lastScenes, k);
}

export type ChainLifeDecision = { type: "answerStores"; pick: number } | { type: "addService"; chainId: string; service: ServiceId; /** Instead of this one, when there are two already. */ instead?: ServiceId; /** In every chain of this kind that has room for it, not only here. */ all?: boolean } | { type: "dropService"; chainId: string; service: ServiceId } | { type: "setStorePlan"; plan: StorePlan };
export function applyChainLife(s: GameState, e: Entity, d: ChainLifeDecision, say: Say): string | null {
  const G = s.storeGroup!;
  if (d.type === "answerStores") return answerStores(s, e, d.pick, say);
  if (d.type === "setStorePlan") { if (!PLANS[d.plan]) return "Choose a plan."; if (!G.boss) return "Hire a Retail Director first."; G.plan = d.plan; say(`🧭 ${G.boss.name} goes for "${PLANS[d.plan].label.toLowerCase()}".`, "neutral"); return null; }
  const c = s.chains?.[d.chainId];
  if (!c || c.since === undefined || c.label) return "That chain is not yours to steer.";
  if (d.type === "dropService") { if (!c.services?.includes(d.service)) return "Your stores don't do that."; c.services = c.services.filter((x) => x !== d.service); return null; }
  const S = SERVICES[d.service];
  if (!S?.kinds.includes(c.kind)) return "That does not fit these stores.";
  const can = (x: StoreChain) => !x.adding && !x.services?.includes(d.service) && (x.services?.length ?? 0) - (x === c && d.instead ? 1 : 0) < SERVICE_SLOTS;
  if (!can(c)) return c.adding ? "The builders are still at work." : c.services?.includes(d.service) ? "Your stores already do that." : "Two extra things are enough for one store.";
  // The others only where people want it.
  const list = [c, ...(d.all ? takenOver(s).filter((x) => x !== c && x.kind === c.kind && can(x) && wantsService(s, x, d.service) !== "few") : [])], cost = list.reduce((a, x) => a + serviceCost(x, d.service), 0);
  if (e.ledger.cash < cost) return `This costs ${fmtM(cost)}.`;
  expense(e, "maintenance", cost);
  if (d.instead) c.services = (c.services ?? []).filter((x) => x !== d.instead);
  for (const x of list) x.adding = { id: d.service, weeksLeft: SERVICE_WEEKS };
  say(`🔧 ${list.length > 1 ? `${list.length} of your chains get` : `${c.name} gets`} something new: ${S.label.toLowerCase()}, for ${fmtM(cost)}.`, "good");
  return null;
}
/** The other chains of the same kind where this would go along with it, and the price of all together. */
export function serviceElsewhere(s: GameState, c: StoreChain, id: ServiceId): { list: StoreChain[]; cost: Cents } {
  const list = takenOver(s).filter((x) => x !== c && x.kind === c.kind && !x.adding && !x.services?.includes(id) && (x.services?.length ?? 0) < SERVICE_SLOTS && wantsService(s, x, id) !== "few");
  return { list, cost: list.reduce((a, x) => a + serviceCost(x, id), serviceCost(c, id)) };
}
export const chainCity = (c: StoreChain): string => CITIES[c.city as CityId].name;
/** Chains you took over that still have room for something extra. */
export const roomForMore = (s: GameState): StoreChain[] => chains(s).filter((c) => c.since !== undefined && !c.label && !c.adding && (c.services?.length ?? 0) < SERVICE_SLOTS);
/** Everything that can come up here, to check it. */
export { SCENES as STORE_SCENES };
