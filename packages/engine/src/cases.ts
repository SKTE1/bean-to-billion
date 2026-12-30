import { nameFrom } from "./data/names";
import { noteMoney } from "./moneyNotes";
import { cents, type Cents } from "./money";
import { Rng } from "./rng";
import { expense, post } from "./ledger";
import { CITIES } from "./data/cities";
import { CASES, PEOPLE, type CaseDef, type CaseScene, type CaseTarget, type Turn } from "./data/cases";
import { COUNSEL, bigSuit, bigTurn, counselEdge, lawyersOf, legal, openSuits, type Counsel, type Lawsuit } from "./legal";
import { lastWord } from "./shows";
import { groupWeek } from "./scale";
import { groupMoney } from "./groupCash";
import { valuation } from "./ownership";
import type { CityId, GameState, NewsItem, Story } from "./types";

type Say = (t: string, tone: NewsItem["tone"], story?: Story) => void;

/** Someone did you wrong: let it go, write a letter, look for proof, or take them to court. */
export interface MyCase {
  id: string;
  def: string;
  who: CaseTarget;
  title: string;
  text: string;
  /** Who you would sue. */
  against: string;
  city: CityId;
  shopId: string;
  districtId: string;
  rivalId?: string;
  siteId?: string;
  /** What the judge gives you if you win, about. */
  award: Cents;
  /** Chance to win without a lawyer. */
  strength: number;
  filed: number;
  /** Decide by this week, or it is too late. */
  answerBy: number;
  /** new = your move, letter / proof = wait a bit, court = until the verdict. */
  status: "new" | "letter" | "proof" | "court" | "won" | "lost" | "settled" | "dropped";
  /** When the letter is answered, the proof is in, or the judge speaks. */
  dueWeek?: number;
  courtFrom?: number;
  courtWeeks: number;
  letterSent?: boolean;
  proofDone?: boolean;
  /** Half way: something happens in court. */
  twistWeek?: number;
  twist?: string;
  /** They offer this much to stop. */
  offer?: Cents;
  /** About a week of what the whole group earns. */ big?: true;
  /** The lawyers who took it to court: they finish it, and get their part. */ by?: Counsel;
  /** The last offer before the verdict was on the table in this week. */ asked?: number;
  paid: Cents;
  got: Cents;
}

const BY_ID = new Map(CASES.map((d) => [d.id, d]));
export const caseDef = (id: string): CaseDef => BY_ID.get(id)!;

const level = (city: CityId) => CITIES[city].cappuccinoPrice / 3.5;
const cafes = (s: GameState) => Object.values(s.shops).filter((x) => x.status === "open" && x.ownerId === s.mainCompanyId);
const isLive = (x: MyCase) => x.status === "new" || x.status === "letter" || x.status === "proof" || x.status === "court";
export const myCases = (s: GameState): MyCase[] => s.legal?.cases ?? [];
export const liveCases = (s: GameState) => myCases(s).filter(isLive);
/** Cases that wait for you: a new one, or an offer on the table. */
export const casesToAnswer = (s: GameState) => myCases(s).filter((x) => x.status === "new" || (x.status === "court" && x.offer !== undefined));

// ───────────────────────── Odds and prices ─────────────────────────

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const winChance = (s: GameState, x: MyCase) => clamp(x.strength + counselEdge(s, x), 0.05, 0.95);
/** Their part of what they win for you, and what is left. */
export const lawyersPart = (s: GameState, x?: MyCase): number => COUNSEL[lawyersOf(s, x)].part;
export const yoursOf = (s: GameState, x: MyCase, sum: Cents): Cents => sum - Math.round(sum * lawyersPart(s, x));
/** Your lawyers, every week in court. */
export const caseFee = (s: GameState, x: MyCase): Cents => Math.max(cents(150 * level(x.city)), Math.round(x.award * COUNSEL[lawyersOf(s, x)].feeRate));
/** Lose, and you pay their lawyers too. */
export const lossCost = (x: MyCase): Cents => Math.round(x.award * 0.2);
/** Walking away half way costs half of that. */
export const stopCost = (x: MyCase): Cents => Math.round(lossCost(x) / 2);
export const letterFee = (x: MyCase): Cents => Math.max(cents(250 * level(x.city)), Math.round(x.award * 0.01));
export const letterPays = (x: MyCase): Cents => Math.round(x.award * 0.4);
export const letterChance = (s: GameState, x: MyCase) => clamp(0.05 + 0.6 * winChance(s, x), 0.1, 0.65);
export const proofFee = (x: MyCase): Cents => Math.max(cents(500 * level(x.city)), Math.round(x.award * 0.04));
/** Proof lifts your chance by this much, at least and at most. */
export const PROOF_GAIN: readonly [number, number] = [0.05, 0.18];

export type CaseAnswer = "drop" | "letter" | "proof" | "sue" | "accept" | "refuse" | "stop";

/** Share of the sales that goes to each kind of purchase, roughly. */
const COST_SHARE: Record<Extract<Turn, { t: "cost" }>["kind"], number> = { beanCost: 0.06, milkCost: 0.06, cupCost: 0.03, foodCost: 0.08, utilityCost: 0.03 };
/** What a consequence does to your sales or bills, about; 0 when it can't be put in money. */
export function turnValue(s: GameState, x: MyCase, e: Turn): Cents {
  const week = (list: ReturnType<typeof cafes>) => list.reduce((a, c) => { const h = c.history.slice(-4); return a + h.reduce((b, w) => b + w.revenueNet, 0) / Math.max(1, h.length); }, 0);
  const mine = cafes(s), here = mine.filter((c) => c.city === x.city), shop = here.filter((c) => c.id === x.shopId);
  switch (e.t) {
    case "guests": return Math.round((week(here) * e.pct * e.weeks) / 100);
    case "slow": return -Math.round((week(shop) * e.pct * e.weeks * 0.5) / 100);
    case "cost": return -Math.round((week(e.kind === "beanCost" ? mine : here) * COST_SHARE[e.kind] * e.pct * e.weeks) / 100);
    case "rent": return -Math.round((s.shops[x.shopId]?.rentPerWeek ?? 0) * e.pct * 0.52);
    default: return 0;
  }
}
const worth = (s: GameState, x: MyCase, turns: Turn[]) => turns.reduce((a, e) => a + turnValue(s, x, e), 0);

/** What a careful lawyer would do: the money, and what the case does to your sales. */
export function adviseCase(s: GameState, x: MyCase): CaseAnswer {
  const p = winChance(s, x), def = caseDef(x.def), award = yoursOf(s, x, x.award);
  const court = p * (award + worth(s, x, def.win)) - (1 - p) * (lossCost(x) - worth(s, x, def.lose)) - caseFee(s, x) * x.courtWeeks + worth(s, x, def.start);
  if (x.status === "court") return x.offer !== undefined && yoursOf(s, x, x.offer) >= p * award - (1 - p) * lossCost(x) ? "accept" : "refuse";
  const shy = x.big ? 0.12 : x.who === "guest" || x.who === "staff" ? 0.45 : 0.25;
  if (court > x.award * shy) return "sue";
  if (!x.letterSent) return "letter";
  if (!x.proofDone && court > -x.award * 0.2) return "proof";
  return court > x.award * 0.1 ? "sue" : "drop";
}

// ───────────────────────── What a case changes ─────────────────────────

const COST_NAME: Record<Extract<Turn, { t: "cost" }>["kind"], string> = { beanCost: "Beans", milkCost: "Milk", cupCost: "Cups", foodCost: "Food", utilityCost: "Power" };
const rivalOf = (s: GameState, x: MyCase) => (x.rivalId ? s.rivalChains?.[x.rivalId] : undefined);
const siteOf = (s: GameState, id?: string) => (id ? s.buildings?.[id] ?? s.hotels?.[id] : undefined);

/** One consequence in words, and whether it is good for you. */
export function turnText(s: GameState, x: MyCase, e: Turn): { text: string; good: boolean } {
  const city = CITIES[x.city].name, shop = s.shops[x.shopId]?.name ?? "your café", rival = rivalOf(s, x)?.name ?? "A rival", up = (v: number) => (v > 0 ? "+" : "−"), abs = Math.abs;
  switch (e.t) {
    case "guests": return { text: `${up(e.pct)}${abs(e.pct)}% guests in ${city}, ${e.weeks} weeks`, good: e.pct > 0 };
    case "name": return { text: e.pct > 0 ? `More people in ${city} know you (+${e.pct}%)` : `Your name in ${city} −${abs(e.pct)}%`, good: e.pct > 0 };
    case "cost": return { text: `${COST_NAME[e.kind]} ${abs(e.pct)}% ${e.pct > 0 ? "dearer" : "cheaper"}, ${e.weeks} weeks`, good: e.pct < 0 };
    case "mood": return { text: e.delta > 0 ? `Your staff in ${city} like it` : `Your staff in ${city} don't like it`, good: e.delta > 0 };
    case "stars": return { text: `${up(e.delta)}${abs(e.delta)} stars for ${shop}`, good: e.delta > 0 };
    case "slow": return { text: `${shop} serves ${e.pct}% less, ${e.weeks} weeks`, good: false };
    case "rent": return { text: `Rent of ${shop} ${up(e.pct)}${abs(e.pct)}%`, good: e.pct < 0 };
    case "works": return { text: `Your building is ${e.weeks} weeks later`, good: false };
    case "rivalName": return { text: e.pct > 0 ? `${rival} loses fans in ${city}` : `${rival} wins fans in ${city}`, good: e.pct > 0 };
    case "rivalTaste": return { text: `The coffee of ${rival} gets worse`, good: true };
    case "rivalShuts": return { text: `${rival} closes a café in ${city}`, good: true };
    case "copyShuts": return { text: `One café less in ${s.districts[x.districtId]?.name ?? city}`, good: true };
    case "sueBack": return { text: `${e.pct}% chance that they sue you back`, good: false };
  }
}

function applyTurns(s: GameState, x: MyCase, turns: Turn[], step: string, say: Say): void {
  const mine = cafes(s).filter((c) => c.city === x.city), shop = s.shops[x.shopId], chain = rivalOf(s, x);
  const last = (kind: "demand" | "capacity" | Extract<Turn, { t: "cost" }>["kind"], pct: number, weeks: number, where: { city?: CityId; shopId?: string }) =>
    s.modifiers.push({ kind, value: 1 + pct / 100, weeksLeft: weeks, label: x.title, ...where });
  for (const e of turns) {
    switch (e.t) {
      case "guests": last("demand", e.pct, e.weeks, { city: x.city }); break;
      case "name": s.brand[x.city] = Math.round(clamp((s.brand[x.city] ?? 0) + e.pct / 100, 0, 0.95) * 1000) / 1000; break;
      // Beans are bought for the whole group; the rest locally.
      case "cost": last(e.kind, e.pct, e.weeks, e.kind === "beanCost" ? {} : { city: x.city }); break;
      case "mood": for (const c of mine) for (const b of c.staff) b.morale = clamp(b.morale + e.delta, 0, 1); break;
      case "stars": if (shop) shop.rating = clamp(shop.rating + e.delta, 1, 5); break;
      case "slow": if (shop && shop.status === "open") last("capacity", -e.pct, e.weeks, { city: x.city, shopId: shop.id }); break;
      case "rent": if (shop) shop.rentPerWeek = Math.round(shop.rentPerWeek * (1 + e.pct / 100)); break;
      case "works": { const w = siteOf(s, x.siteId)?.works; if (w) w.weeksLeft += e.weeks; break; }
      case "rivalName": if (chain) chain.brand[x.city] = clamp((chain.brand[x.city] ?? 0.4) - e.pct / 100, 0.05, 0.95); break;
      case "rivalTaste": if (chain) chain.quality = clamp(chain.quality + e.delta, 0.2, 0.95); break;
      case "rivalShuts": {
        const here = chain?.stores.filter((st) => st.city === x.city) ?? [], shut = here.find((st) => st.districtId === x.districtId) ?? here[0];
        if (chain && shut) chain.stores = chain.stores.filter((st) => st !== shut);
        break;
      }
      case "copyShuts": { const d = s.districts[x.districtId]; if (d) d.competitors = Math.max(2, d.competitors - 1); break; }
      case "sueBack": if (Rng.fromSeed(s.seed, `back:${x.id}:${step}`).chance(e.pct / 100)) sueBack(s, x, say); break;
    }
  }
}

/** They answer your case with one of their own. */
function sueBack(s: GameState, x: MyCase, say: Say): void {
  if (openSuits(s).length >= 3) return;
  const L = legal(s), rng = Rng.fromSeed(s.seed, `backclaim:${x.id}`), claim = Math.round(x.award * rng.range(0.4, 0.8));
  const suit: Lawsuit = {
    id: `law${L.nextId++}`, kind: "trademark", title: `${x.against} sues you back`, text: `${x.against} says your case hurts its good name, and wants money for it.`, plaintiff: x.against, city: x.city, claim,
    merit: rng.range(0.2, 0.5), filed: s.week, answerBy: s.week + 3, status: "open", fees: 0, paid: 0, insured: 0, policy: null,
  };
  L.suits.push(suit);
  say(`⚖️ ${x.against} sues you back for ${fmt(claim)}. Answer within 3 weeks at Law & insurance.`, "bad");
}

// ───────────────────────── Your answer ─────────────────────────

const pay = (s: GameState, x: MyCase, amount: Cents, what = `Court case against ${x.against}`) => { if (amount > 0) { expense(s.entities[s.mainCompanyId]!, "fees", amount); x.paid += amount; noteMoney(s, what, -amount); } };
const receive = (s: GameState, x: MyCase, amount: Cents) => { post(s.entities[s.mainCompanyId]!, [["cash", amount], ["other_income", -amount]]); x.got += amount; noteMoney(s, `Court case against ${x.against}`, amount); pay(s, x, Math.round(amount * lawyersPart(s, x)), "Your lawyers' part"); };
/** "$1.2M; your lawyers keep $360K of it" */
const paidOut = (s: GameState, x: MyCase, sum: Cents) => `${fmt(sum)}${lawyersPart(s, x) ? `, and your lawyers keep ${fmt(Math.round(sum * lawyersPart(s, x)))} of it` : ""}`;

export function answerCase(s: GameState, caseId: string, how: CaseAnswer, say: Say): string | null {
  const x = s.legal?.cases?.find((y) => y.id === caseId);
  if (!x || !isLive(x)) return "This case is over.";
  if (how === "accept") {
    if (x.status !== "court" || x.offer === undefined) return "There is no offer.";
    const sum = x.offer;
    x.status = "settled"; x.offer = undefined;
    receive(s, x, sum);
    say(`⚖️ You stop the case: ${x.against} pays you ${paidOut(s, x, sum)}.`, "good");
    return null;
  }
  if (how === "refuse") {
    if (x.status !== "court" || x.offer === undefined) return "There is no offer.";
    x.twist = `You said no to ${fmt(x.offer)}. Now the judge decides.`;
    x.offer = undefined;
    say(`⚖️ You said no to ${x.against}. The case goes on.`, "neutral");
    return null;
  }
  if (how === "stop") {
    if (x.status !== "court") return "This case is not in court.";
    const sum = stopCost(x);
    if (groupMoney(s) < sum) return `You need ${fmt(sum)} for their lawyers.`;
    x.status = "dropped"; x.offer = undefined;
    pay(s, x, sum);
    say(`⚖️ You stopped "${x.title}" and paid ${fmt(sum)} to their lawyers.`, "neutral");
    return null;
  }
  if (x.status !== "new") return "Wait for the answer first.";
  if (how === "drop") {
    x.status = "dropped";
    applyTurns(s, x, caseDef(x.def).drop ?? [], "drop", say);
    say(`⚖️ You let "${x.title}" go.`, "neutral");
    return null;
  }
  if (how === "letter") {
    if (x.letterSent) return "You already sent a letter.";
    if (groupMoney(s) < letterFee(x)) return `A letter costs ${fmt(letterFee(x))}.`;
    pay(s, x, letterFee(x));
    x.letterSent = true; x.status = "letter"; x.dueWeek = s.week;
    say(`⚖️ Your letter is on its way to ${x.against}. They answer this week.`, "neutral");
    return null;
  }
  if (how === "proof") {
    if (x.proofDone) return "You already have all the proof there is.";
    if (groupMoney(s) < proofFee(x)) return `Looking for proof costs ${fmt(proofFee(x))}.`;
    pay(s, x, proofFee(x));
    x.proofDone = true; x.status = "proof"; x.dueWeek = s.week + 1;
    say(`⚖️ You look for more proof against ${x.against}. It takes 2 weeks.`, "neutral");
    return null;
  }
  if (groupMoney(s) < caseFee(s, x) * 4) return `You need ${fmt(caseFee(s, x) * 4)} for the first month of lawyers.`;
  x.status = "court"; x.by = legal(s).counsel; x.courtFrom = s.week; x.dueWeek = s.week + x.courtWeeks;
  x.twistWeek = s.week + Math.max(2, Math.round(x.courtWeeks / 2));
  say(`⚖️ You take ${x.against} to court. A verdict comes in about ${x.courtWeeks} weeks.`, "neutral", story(s, x, `${co(s)} goes to court against ${x.against}`, x.text));
  applyTurns(s, x, caseDef(x.def).start, "start", say);
  return null;
}

// ───────────────────────── Week by week ─────────────────────────

/** Something happens half way, so no two cases run the same. */
function twist(s: GameState, x: MyCase, say: Say): void {
  const rng = Rng.fromSeed(s.seed, `twist:${x.id}`), p = winChance(s, x), r = rng.next();
  const lift = (d: number, text: string, tone: NewsItem["tone"]) => { x.strength = clamp(x.strength + d, 0.05, 0.95); x.twist = text; say(`⚖️ ${x.title}: ${text}`, tone); };
  if (r < 0.34 && !x.big) {
    x.offer = Math.round(x.award * (0.25 + 0.45 * p) * rng.range(0.85, 1.15));
    x.twist = `${x.against} offers ${fmt(x.offer)} to stop.`;
    say(`⚖️ ${x.against} offers you ${fmt(x.offer)} to stop the case.`, "good");
  } else if (r < 0.5) lift(rng.range(0.08, 0.16), rng.pick(["A witness backs your story.", "An old email proves you right.", "Their own accountant is on your side."]), "good");
  else if (r < 0.64) lift(-rng.range(0.08, 0.16), rng.pick(["The judge throws out part of your proof.", "Your best witness changes their story.", "Their lawyer finds a mistake in your papers."]), "bad");
  else if (r < 0.73) { applyTurns(s, x, [{ t: "name", pct: 3 }], "twist", say); lift(0, "The papers take your side.", "good"); }
  else if (r < 0.82) { applyTurns(s, x, [{ t: "guests", pct: -3, weeks: 4 }], "twist", say); lift(0, "The papers call you a bully.", "bad"); }
  else if (r < 0.9) { x.dueWeek! += 3; lift(0, "The judge is ill. The verdict comes 3 weeks later.", "neutral"); }
}

/** The judge has spoken. */
export function ruleCase(s: GameState, x: MyCase, say: Say): { won: boolean; sum: Cents } {
  const def = caseDef(x.def), won = Rng.fromSeed(s.seed, `ruling:${x.id}`).chance(winChance(s, x));
  x.offer = undefined;
  if (won) {
    const sum = Math.round(x.award * Rng.fromSeed(s.seed, `sum:${x.id}`).range(0.85, 1.2));
    x.status = "won";
    receive(s, x, sum);
    say(`⚖️ You won! ${x.against} pays you ${paidOut(s, x, sum)}.`, "good", story(s, x, `${co(s)} wins against ${x.against}`, `The judge gives ${co(s)} ${fmt(sum)}.`));
    applyTurns(s, x, def.win, "win", say);
    return { won, sum };
  } else {
    x.status = "lost";
    pay(s, x, lossCost(x));
    say(`⚖️ You lost against ${x.against}, and pay ${fmt(lossCost(x))} for their lawyers.`, "bad", story(s, x, `${co(s)} loses against ${x.against}`, `The judge does not believe ${co(s)}.`));
    applyTurns(s, x, def.lose, "lose", say);
    return { won, sum: lossCost(x) };
  }
}
/** What they offer on the steps of the court: a little less than it is worth on average. */
export const lastOffer = (s: GameState, x: MyCase): Cents => { const p = winChance(s, x); return Math.round(x.award * Math.max(0.1, p - 0.2 * (1 - p)) * Rng.fromSeed(s.seed, `steps:${x.id}`).range(0.75, 1.1)); };
export function takeLast(s: GameState, x: MyCase, say: Say): Cents { x.offer = lastOffer(s, x); const sum = x.offer; answerCase(s, x.id, "accept", say); return sum; }

export function runCases(s: GameState, say: Say): void {
  for (const x of s.legal?.cases ?? []) {
    if (x.status === "letter" && s.week >= x.dueWeek!) {
      if (Rng.fromSeed(s.seed, `letter:${x.id}`).chance(letterChance(s, x))) {
        x.status = "settled";
        receive(s, x, letterPays(x));
        say(`⚖️ Your letter worked: ${x.against} pays you ${paidOut(s, x, letterPays(x))}.`, "good");
      } else {
        x.status = "new"; x.answerBy = Math.max(x.answerBy, s.week + 3);
        say(`⚖️ ${x.against} laughs at your letter. Go to court, or let it go.`, "bad");
      }
    } else if (x.status === "proof" && s.week >= x.dueWeek!) {
      const gain = Rng.fromSeed(s.seed, `proof:${x.id}`).range(...PROOF_GAIN);
      x.strength = clamp(x.strength + gain, 0.05, 0.95);
      x.status = "new"; x.answerBy = Math.max(x.answerBy, s.week + 3);
      say(`⚖️ You found proof against ${x.against}: ${Math.round(gain * 100)}% more chance to win.`, "good");
    } else if (x.status === "court") {
      pay(s, x, caseFee(s, x));
      if (s.week >= x.dueWeek!) { if (x.asked === undefined && lastWord(s, x.award, x.big)) x.asked = s.week; else ruleCase(s, x, say); }
      else if (x.twistWeek !== undefined && s.week >= x.twistWeek) { x.twistWeek = undefined; twist(s, x, say); }
    } else if (x.status === "new" && s.week >= x.answerBy) {
      if (x.big) { answerCase(s, x.id, s.executives?.gc && adviseCase(s, x) === "sue" ? "sue" : "drop", say); continue; }
      // Your lawyers write a letter when you forget: cheap, and it never hurts your name.
      if ((s.executives?.gc || legal(s).counsel !== "none") && !x.letterSent && groupMoney(s) >= letterFee(x)) answerCase(s, x.id, "letter", say);
      else answerCase(s, x.id, "drop", say);
    }
  }
  if (s.legal?.cases) s.legal.cases = s.legal.cases.filter((x) => isLive(x) || x.filed > s.week - 156).slice(-30);
  newCase(s, say);
  const turn = bigTurn(s);
  if (turn === "them") bigSuit(s, say);
  if (turn === "you") bigCase(s, say);
}

/** The scenarios of the last times do not come back until the others had their turn. */
const REMEMBER = 14;
const MIN_GAP = 4;

function newCase(s: GameState, say: Say): void {
  const mine = cafes(s), L = s.legal, last = L?.lastCase;
  if (!mine.length || s.week < 8 || liveCases(s).length >= 3 || myCases(s).some((x) => x.status === "new")) return;
  if (last !== undefined && s.week - last < MIN_GAP) return;
  const rng = Rng.fromSeed(s.seed, `case:${s.week}`);
  if (!rng.chance(last === undefined ? 0.4 : Math.min(0.2, 0.11 + 0.008 * Math.sqrt(mine.length)))) return;
  const x = makeCase(s, rng);
  if (!x) return;
  const L2 = legal(s);
  (L2.cases ??= []).push(x);
  L2.lastCase = s.week;
  L2.seenCases = [...(L2.seenCases ?? []), x.def].slice(-REMEMBER);
  say(`⚖️ ${x.title}. You can sue ${x.against} for about ${fmt(x.award)}: see Law & insurance.`, "neutral");
}

/** Somebody did the whole group wrong: about a week of what it earns. */
export function bigCase(s: GameState, say: Say, only?: string): MyCase | null {
  if (!cafes(s).length) return null;
  const rng = Rng.fromSeed(s.seed, `bigcase:${s.week}`), L = legal(s), seen = L.cases?.filter((x) => x.big).map((x) => x.def) ?? [], c = scene(s, rng);
  const can = CASES.filter((d) => d.big && (!d.when || d.when(c)) && !seen.includes(d.id)), x = can.length || only ? makeCase(s, rng, only ?? rng.pick(can).id) : null;
  if (!x) return null;
  (L.cases ??= []).push(x);
  say(`⚖️ ${x.title}. You can sue ${x.against} for about ${fmt(x.award)}: see Law & insurance.`, "neutral", { ...story(s, x, x.title, x.text), importance: 93 });
  return x;
}

/** The scene in which something goes wrong: a café of yours, the rival next door, a building site. */
function scene(s: GameState, rng: Rng): CaseScene {
  const mine = cafes(s), shop = rng.pick(mine);
  const rivals = Object.values(s.rivalChains ?? {}).filter((c) => c.status === "active" && c.stores.some((st) => st.city === shop.city));
  const sites = [...Object.values(s.buildings ?? {}).filter((b) => b.status === "building"), ...Object.values(s.hotels ?? {}).filter((h) => h.status === "building")]
    .filter((b) => b.works && b.works.weeksLeft > 6 && b.works.perWeek > 0).map((b) => ({ id: b.id, name: b.name, city: b.city, perWeek: b.works!.perWeek }));
  return { s, city: shop.city, shop, cafes: mine.length, rng, ...(rivals.length ? { rival: rng.pick(rivals) } : {}), ...(sites.length ? { site: rng.pick(sites) } : {}) };
}

/** Scenarios that can happen here and now, the ones you had lately left out. */
export function possibleCases(c: CaseScene): CaseDef[] {
  const can = CASES.filter((d) => !d.big && c.cafes >= (d.minCafes ?? 1) && (!d.when || d.when(c))), seen = c.s.legal?.seenCases ?? [];
  // Early on only a few fit: leave out as many of the latest as still keeps a choice.
  const skip = new Set(seen.slice(-Math.max(0, Math.min(REMEMBER, can.length - 3))));
  return can.filter((d) => !skip.has(d.id));
}

export function makeCase(s: GameState, rng: Rng, only?: string): MyCase | null {
  const c = scene(s, rng), list = only ? CASES.filter((d) => d.id === only) : possibleCases(c);
  if (!list.length) return null;
  const def = rng.pick(list), site = def.id === "late_builder" ? c.site : undefined, city = site?.city ?? c.city;
  const against = def.names === PEOPLE ? nameFrom(rng.next(), city) : def.names.length ? rng.pick(def.names) : c.rival!.name;
  const [low, high] = def.range, size = Math.pow(Math.max(1, Math.sqrt(c.cafes / 3)), def.grow);
  // Never more than a slice of what the company is worth: a case is a side story, not the way to get rich.
  const most = Math.max(cents(low), Math.round(valuation(s).equity * 0.12));
  const award = def.big ? Math.min(most, Math.round(groupWeek(s) * rng.range(0.5, 1.6))) : def.amount ? cents(def.amount(c)) : Math.min(most, cents(rng.range(low, high) * level(city) * size));
  const fill = (t: string) => t.replaceAll("{p}", against).replaceAll("{shop}", c.shop.name).replaceAll("{city}", CITIES[city].name).replaceAll("{co}", co(s)).replaceAll("{site}", site?.name ?? "");
  return {
    id: `case${legal(s).nextId++}`, def: def.id, who: def.who, title: def.title, text: fill(rng.pick(def.texts)), against, city, shopId: c.shop.id, districtId: c.shop.districtId,
    ...(c.rival ? { rivalId: c.rival.id } : {}), ...(site ? { siteId: site.id } : {}),
    ...(def.big ? { big: true as const, letterSent: true } : {}), award, strength: rng.range(...def.strength), filed: s.week, answerBy: s.week + 4, status: "new", courtWeeks: rng.int(...def.weeks), paid: 0, got: 0,
  };
}

const co = (s: GameState) => s.entities[s.mainCompanyId]!.name;

function story(s: GameState, x: MyCase, headline: string, body: string): Story {
  return { headline, body, company: co(s), logo: { icon: "⚖️", color: "#6b5b95" }, tag: "Legal", badge: "you", section: "coffee", importance: Math.min(85, 35 + Math.round(Math.log10(Math.max(10, x.award / 100)) * 8)), kind: "other" };
}

const fmt = (c: Cents) => {
  const d = c / 100;
  return d >= 1e9 ? `$${(d / 1e9).toFixed(1)}B` : d >= 1e6 ? `$${(d / 1e6).toFixed(1)}M` : d >= 1e4 ? `$${Math.round(d / 1000)}K` : `$${Math.round(d).toLocaleString("en-US")}`;
};
