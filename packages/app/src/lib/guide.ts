import { START_NEED, casesToAnswer, forecastShop, groupMoney, loanOffer, maxSeats, openingCost, staffGap, suitsToAnswer, whoDoes, type Decision, type Fitout, type GameState, type GroupSector, type Listing, type PartId, type Shop, type TipId } from "@b2b/engine";
import type { Place } from "../store";
import type { Tone } from "../ui/Icon";
import { usdShort } from "./format";

/** A normal café, to compare empty shops with. */
export const standardFit = (l: Listing): Fitout => ({ machine: 2, decor: 1, seats: Math.min(maxSeats(l.sizeM2), 20), beanTier: "specialty" });

export type StepId = "rent" | "hire" | "wait" | "look" | "profit" | "second" | "end";
/**
 * One step of the guide. What to do follows from the game itself, so nothing has to be kept: whoever goes ahead alone
 * simply skips steps.
 */
export interface Step { id: StepId; no: number; title: string; text: string; go?: { label: string; place: Place }; /** The button for the next week lights up. */ week?: true; meter?: { share: number; left: string; right: string } }
export const STEPS = 6;

/** Money that should be left after opening a second café. */
const SPARE = 10_000_00;
/** What a sensible second café costs, with something left: the cheapest one that should make a profit. */
function secondCafe(g: GameState): number | null {
  const all = g.listings.filter((l) => l.city === g.startCity).filter((l) => forecastShop(g, l, standardFit(l)).steadyProfit > 0).map((l) => openingCost(l, standardFit(l)).grandTotal);
  return all.length ? Math.min(...all) + SPARE : null;
}
const hoursComing = (shop: Shop, pending: readonly Decision[]) => pending.reduce((a, d) => a + (d.type === "hire" && d.shopId === shop.id ? d.hoursPerWeek : d.type === "setFounderHours" && d.shopId === shop.id ? d.hours - shop.founderHours : 0), 0);
/** Hours nobody works yet, also counting who you just hired. */
export const openHours = (shop: Shop, pending: readonly Decision[]) => Math.max(0, staffGap(shop) - hoursComing(shop, pending));

/** Where a beginner is on the way to a second café. Null: the guide is done, or this game never had one. */
export function guideStep(g: GameState, pending: readonly Decision[], seen: (id: string) => boolean): Step | null {
  if (!g.parts || g.gameOver || seen("guide")) return null;
  const shops = Object.values(g.shops).filter((s) => s.status !== "closed"), s = shops[0], cash = groupMoney(g);
  if (!s) return { id: "rent", no: 1, title: "Rent your first café", text: "Every green key is an empty shop. Tap one to see how many people walk past, and what it could earn.", go: { label: "Show me a list", place: { kind: "agency" } } };
  if (shops.length > 1) return { id: "end", no: STEPS, title: "You know how it works", text: "From here the choice is yours. When your company gets bigger, new things appear in town: restaurants, hotels, one day an airline." };
  const at: Place = { kind: "shop", shopId: s.id }, building = s.status !== "open";
  if (whoDoes(g, s, "hiring") === "you" && openHours(s, pending) > 8) return { id: "hire", no: 2, title: building ? "Hire your baristas" : "You need more baristas", text: building ? "The builders need two weeks. Find people now, you only pay them once the doors are open." : "Without enough people behind the bar, guests walk out again.", go: { label: "Hire people", place: at } };
  if (building) return { id: "wait", no: 3, title: "Play a week", text: "One tap is one week, and nothing happens until you tap. Your café opens after the builders are done.", week: true };
  if (!seen("look") && s.history.length < 5) return { id: "look", no: 4, title: "You are open!", text: "Go inside. You see how many guests came, and why it earns or loses money.", go: { label: "Go inside", place: at } };
  const good = s.history.filter((k) => k.profit > 0).length;
  if (good < 3) return { id: "profit", no: 5, title: "Get known", text: "The first weeks are often in the red. The more people know you, the more guests you get. Play on, and read your week.", week: true, meter: { share: s.awareness, left: `${Math.round(s.awareness * 100)}% know you`, right: "half the street is good" } };
  const need = secondCafe(g);
  if (need !== null && cash >= need) return { id: "second", no: 6, title: "Time for a second café", text: "You make a profit, and you have the money. A second café earns next to the first one.", go: { label: "See what is for rent", place: { kind: "agency" } } };
  return { id: "second", no: 6, title: "Save for a second café", text: "You make a profit. Keep some money for bad weeks, and put the rest into the next café.", week: true, ...(need !== null ? { meter: { share: cash / need, left: usdShort(cash), right: `about ${usdShort(need)}` } } : {}) };
}
/** Steps that take many weeks: after the first week they wait in the corner. */
export const LONG: readonly StepId[] = ["profit", "second"];

/** What cannot wait: it comes before the steps, and says where to go. */
export interface Alarm { id: string; title: string; text: string; label: string; place: Place }
/** Below this a café that still loses money can be broke before it gets going. */
const LOW = 6_000_00;
/** What a beginner has to know now: somebody sues, the money runs out, or the first café has a problem. */
export function alarm(g: GameState): Alarm | null {
  const shops = Object.values(g.shops).filter((s) => s.status !== "closed");
  if (g.gameOver || shops.length > 3) return null;
  const suit = suitsToAnswer(g)[0] ?? casesToAnswer(g)[0];
  if (suit) return { id: `suit:${suit.id}`, title: "There is a letter from a lawyer", text: "Answer it in time. Whoever stays silent pays the full amount.", label: "Read the letter", place: { kind: "law" } };
  const cash = groupMoney(g), co = g.entities[g.mainCompanyId]!;
  const lost = -shops.reduce((a, s) => a + (s.status === "open" ? Math.min(0, s.history.at(-1)?.profit ?? 0) : -s.rentPerWeek), 0);
  if (shops.length && cash < 0) return { id: `red:${Math.floor(g.week / 4)}`, title: "You are below zero", text: "Get back above it within a few weeks, or the game is over. The bank can help: the medium loan is enough.", label: "Go to the bank", place: { kind: "bank" } };
  if (shops.length && !co.loans.length && cash < Math.max(LOW, 4 * lost) && loanOffer(g, 5) > 0) return { id: `low:${Math.floor(g.week / 8)}`, title: "Your money runs low", text: `Only ${usdShort(cash)} left, and a young café needs time. Borrow a bit now, while the bank still says yes. The medium loan is enough.`, label: "Go to the bank", place: { kind: "bank" } };
  const s = shops.find((x) => x.status === "open"), k = s?.history.at(-1);
  if (!s || !k || s.history.length < 3) return null;
  const at: Place = { kind: "shop", shopId: s.id };
  if (k.stockoutRate > 0.05) return { id: "stock", title: "You run out of stock", text: "Guests want coffee, and there is none left. Order more beans and cups under Operations.", label: "Go to the café", place: at };
  if (k.utilization > 0.9) return { id: "busy", title: "Your bar is too busy", text: "At peak hours guests walk out. One more barista helps, or a faster machine.", label: "Go to the café", place: at };
  if (s.staff.some((b) => b.morale < 0.4)) return { id: "morale", title: "Somebody is unhappy", text: "Unhappy baristas work slower, and leave. A bit more pay helps.", label: "Go to the café", place: at };
  return null;
}

/** How a part of the game looks and where it is. */
export const PART_LOOK: Record<PartId, { icon: string; tone: Tone; place: Place }> = {
  law: { icon: "law", tone: "blue", place: { kind: "law" } }, roastery: { icon: "roastery", tone: "gold", place: { kind: "office", dept: "supply" } }, exchange: { icon: "exchange", tone: "green", place: { kind: "exchange" } },
  dining: { icon: "dining", tone: "rose", place: { kind: "dining" } }, hub: { icon: "hub", tone: "accent", place: { kind: "hub" } }, property: { icon: "property", tone: "teal", place: { kind: "property" } },
  stores: { icon: "cart", tone: "rose", place: { kind: "stores" } }, funds: { icon: "fund", tone: "gold", place: { kind: "funds" } }, hotels: { icon: "hotel", tone: "violet", place: { kind: "hotels" } },
  sports: { icon: "trophy", tone: "blue", place: { kind: "sports" } }, ai: { icon: "ai", tone: "violet", place: { kind: "ai" } }, air: { icon: "plane", tone: "blue", place: { kind: "air" } },
  energy: { icon: "bolt", tone: "green", place: { kind: "energy" } }, industry: { icon: "factory", tone: "gold", place: { kind: "industry" } }, mega: { icon: "crane", tone: "violet", place: { kind: "mega" } },
};
/** How it works, in three points: for the popup when a part appears. */
export const PART_HOW: Record<PartId, How> = {
  law: [["gavel", "You see your chance to win before you go to court"], ["handshake", "Or settle, and it is over today"], ["shield", "A lawyer in your office can take it off your hands"]],
  roastery: [["beans", "Your cafés get fresher beans, for less"], ["truck", "What you do not need, you sell to others"], ["leaf", "Later you can buy the farm too"]],
  exchange: [["news", "Prices move on news, so read the paper first"], ["coins", "Good companies pay you a part of the profit"], ["warning", "Prices fall too. Spread your money"]],
  dining: [["chef", "Pick the kitchen, the menu and a head chef"], ["star", "Good food brings stars, and stars bring guests"], ["clock", "Lunch or dinner: every street has its own crowd"]],
  hub: [["search", "Look at the team and the idea before you buy"], ["vote", "With a big enough share you have a say in the board"], ["warning", "Most stay small. One good one pays for all"]],
  property: [["land", "Buy land and build, or buy a building with people in it"], ["coins", "Rent comes in every week"], ["hammer", "Fix up what is old, and ask more"]],
  stores: [["cart", "Buy a chain that is there, or start a brand"], ["person", "A Retail Director runs it, and you choose the plan"], ["swords", "Another chain fights back"]],
  funds: [["handshake", "Investors trust you with their money"], ["percent", "You get a fee for it, and more when it grows"], ["warning", "Do badly, and they leave"]],
  hotels: [["ruler", "Choose the stars, the rooms and what is in it"], ["bed", "Set the price, or let somebody do it"], ["sun", "Busy in summer, quiet in winter"]],
  sports: [["ticket", "Tickets, sponsors and prizes bring money in"], ["team", "Choose your own stars, within a limit for wages"], ["trophy", "Win, and you go up"]],
  ai: [["chip", "Chips do the work: build a hall, and fill it"], ["flask", "Train a model, and see how it ranks"], ["coins", "Sell it to companies, or make an app"]],
  air: [["plane", "Buy planes, and choose where they go"], ["ticket", "A full plane? Add one, or ask more"], ["tower", "Now and then an airport is for sale"]],
  energy: [["drill", "Look for oil: it can be a lot, or nothing"], ["wind", "Wind and sun bring in money for years"], ["bolt", "Your own companies use it too"]],
  industry: [["factory", "One factory in a city, for one product"], ["truck", "Your own companies buy first, the rest is sold"], ["up", "Start small, and make it bigger later"]],
  mega: [["money", "It costs billions, and takes years"], ["warning", "Work can run late, and get dearer"], ["flag", "Once it is open, more people visit the city"]],
};
export type How = [icon: string, text: string][];
/** Features that come later: the same popup. Without a place there is nothing to open, the button is already there. */
export const TIPS: Record<TipId, { name: string; line: string; icon: string; tone: Tone; how: How; place?: Place }> = {
  fill: { name: "Empty quarters", line: "Your growth advisor can fill the quarters where you have few places.", icon: "homes", tone: "green", place: { kind: "office", dept: "growth" },
    how: [["map", "See which quarters of your cities have the most room"], ["pushpin", "Ask for a plan for one of them, and it is there at once"], ["refresh", "Or let your advisor do it: every week one quarter"]] },
  small: { name: "Small things", line: "Your group is big now. Your people can settle the small stuff.", icon: "check", tone: "teal", place: { kind: "office", dept: "desk" },
    how: [["money", "You choose a limit. What costs less, they decide"], ["scroll", "The week report tells you what they did"], ["stop", "You can turn it off again at any time"]] },
  playon: { name: "Play on", line: "Let the weeks run by themselves, until something needs you.", icon: "play", tone: "accent",
    how: [["play", "The button stands below Next week"], ["bell", "It stops for a rival, a final, or when money goes the wrong way"], ["news", "Then you read what happened in those weeks"]] },
};
/** What must be on the balance before you can start there; null when it costs nothing to begin. */
export const startMoney = (id: PartId): number | null => (id in START_NEED ? START_NEED[id as GroupSector] : null);
