import { groupParts, netWorth } from "./boards";
import { lastOffer, ruleCase, takeLast, winChance, yoursOf, type MyCase } from "./cases";
import type { CaseTarget } from "./data/cases";
import type { FeatureCtx, Say } from "./features";
import { exitBonus, exitStartup, LISTING_SELLS, listingChoices, listingSells, stakeIn, type Startup } from "./startups";
import { bestModel } from "./ai";
import { allDebts } from "./debts";
import { lastDeal, loseChance, ruleSuit, settleLate, type LawKind, type Lawsuit } from "./legal";
import { expense, post } from "./ledger";
import { noteMoney } from "./moneyNotes";
import type { Cents } from "./money";
import type { MogulStyle } from "./moguls";
import { callAnswers, CALLS, newCall, short, takeCall, type Aftermath, type Call, type Outcome } from "./phone";
import { Rng } from "./rng";
import type { RichPerson } from "./richlist";
import { groupWeek } from "./scale";
import type { GameState } from "./types";
import { finalAhead, finalsOf, finalSoon, kickOff, playOn, type FinalShow } from "./bigmatch";
import { present, snip, type LaunchShow, type RibbonShow } from "./stage";
import { remember } from "./trophies";
import { promise, writeYear, yearDue, type YearPage } from "./yearbook";

/**
 * Big moments: a few times a year something is worth the whole screen. The phone rings, a judge comes back,
 * a company of yours goes to the exchange, somebody buys a startup, you pass a rival on the rich list, or a magazine
 * puts you on the front. A final of your club, a new model on a stage, a ribbon to cut, and once a year a look back. One at a time, never two close together, and the game goes on when you say nothing.
 */
export type ShowKind = "call" | "verdict" | "bell" | "exit" | "passed" | "cover" | "final" | "launch" | "ribbon" | "year";
export interface VerdictShow { side: "you" | "them"; id: string; title: string; text: string; vs: string; icon: CaseTarget | LawKind; /** What it is about. */ sum: Cents; /** What they offer you, or what you pay, to stop now. */ deal: Cents; /** Your chance to win. */ odds: number; /** What you lose, or pay, when the judge says no. */ risk: Cents; /** The part of your lawyers. */ part: number }
export interface BellShow { id: string; name: string; /** At the start of the day, and at the end. */ from: Cents; to: Cents; path: number[]; /** Your part of it, before and after. */ part: number; /** What you or your representative planned, and who. */ plan: number; by?: string; /** Your own company: what came in. */ raised?: Cents }
export interface ExitShow { id: string; name: string; value: Cents; got: Cents; cost: Cents; mult: number; part: number }
export interface PassedShow { who: string; from: string; line: string; rival?: string; style?: MogulStyle; rank: number; was: number | null; worth: Cents; theirs: Cents; /** The next one above you. */ next?: { name: string; gap: Cents } }
export interface CoverShow { id: string; head: string; sub: string; lines: string[]; issue: number }
export type Show = { week: number; done?: Outcome & { pick: number; sum?: Cents } } & (
  | { kind: "call"; call: Call } | { kind: "verdict"; v: VerdictShow } | { kind: "bell"; b: BellShow } | { kind: "exit"; x: ExitShow } | { kind: "passed"; p: PassedShow } | { kind: "cover"; c: CoverShow }
  | { kind: "final"; f: FinalShow } | { kind: "launch"; l: LaunchShow } | { kind: "ribbon"; r: RibbonShow } | { kind: "year"; y: YearPage });
export interface ShowState {
  open?: Show;
  /** The week of the last one, of the last that was no call, of each kind, and the week somebody may call. */ last: number; other?: number; seen: Partial<Record<ShowKind, number>>; call: number;
  /** The last calls and covers, so they don't repeat. */ calls: string[]; covers: string[]; /** When each call was last on the line. */ rang?: Record<string, number>;
  after?: Aftermath[]; /** The week of the last finals that had the stage. */ night?: number;
}
export type ShowDecision = { type: "answerShow"; pick: number } | { type: "closeShow" } | /** To another final of tonight, or the next match of the same one. */ { type: "goFinal"; clubId: string };

/** Weeks between two calls: about two months, never exactly. Between two of the others, whatever they are; and between two of one kind. */
export const CALL_WEEKS: readonly [number, number] = [7, 11];
const APART = 5, OTHERS = 15;
const AGAIN: Record<ShowKind, number> = { call: 0, verdict: 26, bell: 26, exit: 26, passed: 30, cover: 48, final: 0, launch: 26, ribbon: 30, year: 40 };

export const shows = (s: GameState): ShowState => (s.shows ??= { last: s.week - APART, seen: {}, call: Math.max(26, s.week) + Rng.fromSeed(s.seed, `firstcall:${s.week}`).int(4, 9), calls: [], covers: [] });
/** Somebody waits for an answer of yours. */
export const waits = (S: ShowState) => !!S.open && !S.open.done;
/** Is the stage free for this one? */
export function free(s: GameState, kind: ShowKind): boolean { const S = shows(s); return !waits(S) && s.week - S.last >= APART && s.week - (S.other ?? -999) >= OTHERS && s.week - (S.seen[kind] ?? -999) >= AGAIN[kind] && !finalSoon(s); }
type Fresh = Show extends infer T ? (T extends Show ? Omit<T, "week" | "done"> : never) : never;
export function open(s: GameState, x: Fresh): void {
  const S = shows(s);
  S.open = { ...x, week: s.week } as Show; S.seen[x.kind] = s.week;
  // A final and New Year have a date of their own: they keep nobody else away for long.
  S.last = x.kind === "final" ? Math.max(S.last, s.week - 3) : s.week;
  if (x.kind === "final" || x.kind === "year") S.call = Math.max(S.call, s.week + 2);
  else if (x.kind !== "call") { S.other = s.week; S.call = Math.max(S.call, s.week + APART + 1); }
}

// ───────────────────────── The verdict ─────────────────────────

/** Before the judge speaks: is this case worth the whole screen? A really big one always is. */
export function lastWord(s: GameState, sum: Cents, big?: boolean): boolean {
  if (big) return !waits(shows(s));
  return free(s, "verdict") && sum >= Math.max(5_000_00, groupWeek(s) * 0.15);
}
function openVerdict(s: GameState): boolean {
  const mine = s.legal?.cases?.find((x) => x.status === "court" && x.asked === s.week), theirs = s.legal?.suits.find((x) => x.status === "court" && x.asked === s.week);
  // Two on one day: the biggest first. The other one gets its verdict next week, as always.
  const m = mine && (!theirs || mine.award >= theirs.claim) ? mine : undefined;
  if (m) open(s, { kind: "verdict", v: ofCase(s, m) });
  else if (theirs) open(s, { kind: "verdict", v: ofSuit(s, theirs) });
  return !!(m || theirs);
}
const ofCase = (s: GameState, x: MyCase): VerdictShow => ({ side: "you", id: x.id, title: x.title, text: x.text, vs: x.against, icon: x.who, sum: x.award, deal: lastOffer(s, x), odds: winChance(s, x), risk: Math.round(x.award * 0.2), part: 1 - yoursOf(s, x, 1e6) / 1e6 });
const ofSuit = (s: GameState, x: Lawsuit): VerdictShow => ({ side: "them", id: x.id, title: x.title, text: x.text, vs: x.plaintiff, icon: x.kind, sum: x.claim, deal: lastDeal(s, x), odds: 1 - loseChance(s, x), risk: x.claim, part: 0 });
/** Settle now, or hear the judge. */
function judge(s: GameState, v: VerdictShow, settle: boolean, say: Say): (Outcome & { sum?: Cents }) | string {
  if (v.side === "you") {
    const x = s.legal?.cases?.find((y) => y.id === v.id);
    if (!x || x.status !== "court") return "This case is over.";
    if (settle) { const sum = takeLast(s, x, say); return { good: true, head: "You shake hands", text: `${v.vs} pays, and nobody has to say who was right.`, sum: yoursOf(s, x, sum) }; }
    const r = ruleCase(s, x, say);
    if (r.won) remember(s, { kind: "verdict", head: v.title, sub: `Won against ${v.vs}` });
    return r.won ? { good: true, head: "You won!", text: `The judge believes every word. ${v.vs} pays.`, sum: yoursOf(s, x, r.sum) } : { good: false, head: "You lost", text: `The judge does not believe you. You also pay the lawyers of ${v.vs}.`, sum: -r.sum };
  }
  const x = s.legal?.suits.find((y) => y.id === v.id);
  if (!x || x.status !== "court") return "This case is over.";
  if (settle) { const sum = settleLate(s, x, say); return { good: null, head: "You settle", text: `${v.vs} takes the money. No verdict, no headlines.`, sum: -sum }; }
  const r = ruleSuit(s, x, say);
  if (r.won) remember(s, { kind: "verdict", head: v.title, sub: `Won against ${v.vs}` });
  return r.won ? { good: true, head: "You won!", text: `${v.vs} goes home with nothing.`, sum: 0 } : { good: false, head: "You lost", text: `The judge is on the side of ${v.vs}.`, sum: -r.sum };
}

// ───────────────────────── The bell ─────────────────────────

/** The first day on the exchange, from the price they set to where it ends: 24 steps that nobody can guess. */
function firstDay(rng: Rng, to: number): number[] {
  const n = 24, out = [1];
  let v = 1;
  for (let i = 1; i < n; i++) { const left = n - i, pull = (to - v) / left; v = Math.max(0.6, v + pull + (left > 1 ? rng.normal(0, 0.022) : 0)); out.push(Math.round(v * 10000) / 10000); }
  out[n - 1] = to;
  return out;
}
/** Today a startup of yours goes to the exchange. When your part matters, you ring the bell and choose; the sale waits for that. */
export function ringBell(s: GameState, st: Startup): boolean {
  if (!st.listing || !s.exchange) return false;
  const S = shows(s), k = stakeIn(st, s.holdingId), worth = Math.round(st.listing.value * k);
  // Rung last week, and nobody chose: the sale goes on as planned.
  if (S.open?.kind === "bell" && S.open.b.id === st.id) return false;
  if (k <= 0 || !free(s, "bell") || worth < Math.max(20_000_00, groupWeek(s) * 0.04)) return false;
  const rng = Rng.fromSeed(s.seed, `bell:${st.id}`), to = Math.round((1 + rng.range(-0.16, 0.22)) * 1000) / 1000, from = st.listing.value, chosen = st.listing.sell !== undefined || s.hub.onListing !== undefined;
  st.listing.value = Math.round(from * to);
  open(s, { kind: "bell", b: { id: st.id, name: st.name, from, to: st.listing.value, path: firstDay(rng, to), part: k, plan: listingSells(s, st), ...(!chosen && s.executives?.rep && !s.execPolicy?.repAsks ? { by: s.executives.rep.name } : {}) } });
  return true;
}
/** What you get for each choice, on the price of today. */
export function bellChoices(s: GameState, b: BellShow) { const st = s.startups?.[b.id]; return st?.listing && st.status === "active" ? listingChoices(s, st) : []; }
function ring(s: GameState, b: BellShow, pick: number, say: Say): (Outcome & { sum?: Cents }) | string {
  const st = s.startups?.[b.id], sell = LISTING_SELLS[pick];
  if (sell === undefined) return "Sell all, half or nothing.";
  if (!st?.listing || st.status !== "active") return "It is on the exchange already.";
  const c = listingChoices(s, st)[pick]!;
  remember(s, { kind: "bell", head: b.name, sub: "You rang the bell of the exchange" });
  st.listing.sell = sell;
  exitStartup(s, st, "listed", st.listing.value, say);
  return { good: true, head: sell === 1 ? "Sold, all of it" : sell ? "Half sold, half yours" : "You keep every share", text: sell === 1 ? `Let others watch the price of ${b.name}.` : `You still hold ${(c.part * 100).toFixed(1)}% of ${b.name}. Now the price moves every week.`, sum: c.cash };
}
/** Your own company is on the exchange. */
export function ownBell(s: GameState, offer: Cents, first: Cents, raised: Cents, part: number): void {
  const rng = Rng.fromSeed(s.seed, `ownbell:${s.week}`);
  remember(s, { kind: "bell", head: s.companyName, sub: "The first day on the exchange" });
  open(s, { kind: "bell", b: { id: "own", name: s.companyName, from: offer, to: first, path: firstDay(rng, Math.round((first / offer) * 1000) / 1000), part, plan: 0, raised } });
}

// ───────────────────────── A big sale, and somebody you pass ─────────────────────────

export function bigExit(s: GameState, st: Startup, got: Cents, cost: Cents, value: Cents, part: number): void {
  if (cost <= 0 || !free(s, "exit")) return;
  const mult = got / cost, size = groupWeek(s);
  if ((mult >= 2 && got - cost >= size * 0.15) || (mult >= 6 && got - cost >= size * 0.05)) { remember(s, { kind: "exit", head: st.name, sub: `Sold for ${mult >= 10 ? Math.round(mult) : mult.toFixed(1)} times what you paid` }); open(s, { kind: "exit", x: { id: st.id, name: st.name, value, got, cost, mult, part } }); }
}

const LINES: Record<MogulStyle | "any", string[]> = {
  cold: ["\"I counted twice. It is right. For now.\"", "\"A number. I will change it.\"", "\"Enjoy the chair. I am not done with it.\""],
  proud: ["\"There must be a mistake in that list.\"", "\"I let you go first. I am polite.\"", "\"Second is a disease. I will be better soon.\""],
  sly: ["\"Congratulations! No, really. Sleep well tonight.\"", "\"I always believed in you. Ask anybody I paid.\"", "\"Wonderful. Now everybody looks at you, not at me.\""],
  any: ["\"Who?\"", "\"I bought a boat this month. That explains it.\"", "\"With coffee? Really?\"", "\"My children say you deserve it. I will talk to my children.\"", "\"The view was nice while it lasted.\"", "\"Wait until my shares wake up.\"", "\"Send me one of those coffees, then.\"", "\"It is only money. Give it back.\""],
};
/** The new rich list is out: did you pass somebody? A rival counts more than anybody else. */
export function passSomebody(s: GameState, list: RichPerson[], old: RichPerson[], rank: number | null, was: number | null, best: number | null, worth: Cents): void {
  if (!rank || (was !== null && rank >= was)) return;
  // On the list you are not in: everybody from your place down has less than you.
  const before = new Map(old.map((p, i) => [p.name, i])), hop = list.slice(rank - 1).filter((p) => (before.get(p.name) ?? 999) < (was ?? 501) - 1);
  const who = hop.find((p) => p.rival) ?? hop[0];
  if (!who || !free(s, "passed") || (!who.rival && best !== null && rank >= best)) return;
  const m = who.rival ? s.moguls?.list.find((x) => x.id === who.rival) : undefined, rng = Rng.fromSeed(s.seed, `passed:${s.week}`), up = rank > 1 ? list[rank - 2] : undefined;
  open(s, { kind: "passed", p: { who: who.name, from: who.from, line: rng.pick(LINES[m?.style ?? "any"]), ...(m ? { rival: m.id, style: m.style } : {}), rank, was, worth, theirs: who.worth, ...(up ? { next: { name: up.name, gap: up.worth - worth } } : {}) } });
}

// ───────────────────────── The cover ─────────────────────────

interface Head { id: string; fit: number; head: string; sub: string }
/** What a magazine would write about you, the best fit first. */
export function coverHeads(s: GameState): Head[] {
  const parts = groupParts(s).filter((p) => p.id !== "cash"), whole = Math.max(1, parts.reduce((a, p) => a + Math.max(0, p.value), 0)), part = (id: string) => Math.max(0, parts.find((p) => p.id === id)?.value ?? 0) / whole;
  const cafes = Object.values(s.shops).filter((x) => x.status === "open" && x.ownerId === s.mainCompanyId).length, clubs = Object.values(s.clubs ?? {}).filter((c) => c.since !== undefined), cups = clubs.reduce((a, c) => a + c.titles.length, 0), beaten = s.moguls?.beaten.length ?? 0;
  const owes = allDebts(s).reduce((a, x) => a + x.balance, 0) / Math.max(1, netWorth(s)), st = s.stats ?? [], now = st.slice(-13).reduce((a, x) => a + x.profit, 0), then = st.slice(-65, -52).reduce((a, x) => a + x.profit, 0), lab = bestModel(s), ahead = !!lab && !!s.ai && s.ai.rivals.every((r) => r.score < lab.score);
  const beds = Object.values(s.hotels ?? {}).reduce((a, x) => a + (x.status === "open" ? x.rooms : 0), 0), mons = Object.keys(s.monuments?.owned ?? {}).length;
  const list: (Head | false)[] = [
    { id: "coffee", fit: part("coffee") * 0.9 + (cafes >= 3 ? 0.1 : 0), head: "Still smells of coffee", sub: `${cafes} café${cafes === 1 ? "" : "s"}, and no plan to stop.` },
    beds > 200 && { id: "hotels", fit: part("hotels") * 1.3, head: "Owns every bed in town", sub: `${beds.toLocaleString("en-US")} rooms, and still says: \"I sleep fine at home.\"` },
    { id: "property", fit: part("property") * 1.3, head: "The street is taken", sub: "First one house. Then the one next to it. Then the street." },
    { id: "dining", fit: part("dining") * 1.4, head: "A table for two million", sub: "Everybody has eaten there. Most of them twice." },
    { id: "stores", fit: part("stores") * 1.3, head: "Everything you buy", sub: "Milk, shoes, lamps: chances are the money ends up here." },
    !!lab && { id: "ai", fit: part("ai") * 1.05 + (ahead ? 0.15 : 0), head: ahead ? "Smarter than all of us" : "Taught a machine to think", sub: ahead ? "The best model in the world is run by somebody who began with one cup." : "From a coffee machine to a thinking one." },
    clubs.length > 0 && { id: "clubs", fit: 0.12 * clubs.length + 0.08 * cups, head: clubs.length > 2 ? "One trophy is not enough" : "In love with a ball", sub: `${clubs.length} club${clubs.length === 1 ? "" : "s"}, ${cups} title${cups === 1 ? "" : "s"}, and no voice left.` },
    owes > 0.35 && { id: "debt", fit: owes * 1.6, head: "Built on borrowed money", sub: "The bank sleeps badly. The boss does not." },
    owes < 0.03 && s.week > 104 && { id: "free", fit: 0.3, head: "Owes nobody a cent", sub: "The bank sent flowers, and a form. Both came back." },
    beaten > 0 && { id: "fighter", fit: 0.25 + 0.15 * beaten, head: "Don't start a fight with this one", sub: `${beaten} rival${beaten === 1 ? "" : "s"} tried. ${beaten === 1 ? "It was" : "They were"} very expensive.` },
    mons > 1 && { id: "monuments", fit: 0.16 * mons, head: "Others take a photo", sub: `This one takes the monument. ${mons} so far.` },
    then > 0 && now > then * 1.8 && { id: "rocket", fit: 0.55, head: "Nobody saw this coming", sub: "The profit almost doubled in a year. We asked how. We got a coffee." },
    then > 0 && now < then * 0.6 && { id: "fall", fit: 0.6, head: "What went wrong?", sub: "Much less profit than a year ago. The boss says: \"Wait.\"" },
  ];
  return list.flatMap((x) => (x && x.fit > 0.05 ? [x] : [])).sort((a, b) => b.fit - a.fit);
}
const COVER_FROM: Cents = 5_000_000_00;
function newCover(s: GameState, say: Say): void {
  const S = shows(s), worth = netWorth(s), rng = Rng.fromSeed(s.seed, `cover:${s.week}`);
  if (worth < COVER_FROM || s.week < 40 || !free(s, "cover") || !rng.chance(0.09)) return;
  const all = coverHeads(s), fresh = all.filter((h) => !S.covers.slice(-4).includes(h.id)), h = fresh[0] ?? all[0];
  if (!h) return;
  S.covers = [...S.covers, h.id].slice(-12);
  for (const c of s.cities) s.brand[c] = Math.round(Math.min(0.95, (s.brand[c] ?? 0) + 0.01) * 1000) / 1000;
  const more = ["The desk that fits in a bag", "Is water the new coffee?", "Nap rooms: do they pay?", "My first shop: 9 stories", "The meeting that never ended", "Who still uses cash?", "Bosses and their dogs", "Get up at four. Or don't"], first = rng.int(0, more.length - 1);
  remember(s, { kind: "cover", head: h.head, sub: h.sub });
  open(s, { kind: "cover", c: { id: h.id, head: h.head, sub: h.sub, lines: [more[first]!, more[(first + 3) % more.length]!], issue: 100 + Math.floor(s.week / 4) } });
  say(`📰 You are on the cover of The Ladder: "${h.head}". More people know your name.`, "good");
}

// ───────────────────────── Week by week ─────────────────────────

/** What still comes and goes after a call, and what happens with a moment nobody answered. Before interest and taxes. */
export function tickShows(s: GameState, c: FeatureCtx): void {
  const S = s.shows;
  if (!S) return;
  // What opened this very week stays.
  const x = S.open && S.open.week < s.week ? S.open : undefined;
  // The film is ready in any case.
  if (x?.kind === "launch" && !x.done) present(s, x.l, 0);
  if (x?.kind === "call" && !x.done) {
    const r = takeCall(s, x.call, CALLS[x.call.def]?.quiet ?? 0, (S.after ??= []));
    if (typeof r !== "string") c.say(`📞 ${x.call.title}: nobody picked up. ${r.head}. ${r.text}`, r.good === false ? "bad" : "neutral");
  }
  // A bell or a verdict that waits is dealt with later this week, by the startups and the lawyers.
  if (x && x.kind !== "bell") delete S.open;
  if (!S.after?.length) return;
  for (const a of S.after) {
    const e = s.entities[a.companyId];
    if (!e || e.bankrupt || a.until <= s.week) continue;
    if (a.perWeek > 0) post(e, [["cash", a.perWeek], ["other_income", -a.perWeek]], c.pnlFor(e));
    else expense(e, "fees", -a.perWeek, c.pnlFor(e));
    noteMoney(s, a.what, a.perWeek);
  }
  S.after = S.after.filter((a) => a.until > s.week + 1 && s.entities[a.companyId]);
}
/** The finals of your clubs on one night: the biggest one stands ready, and you may go to every other one too. */
function stageFinal(s: GameState, ahead: 0 | 1): boolean {
  const S = shows(s), week = s.week + ahead, f = S.night === week || s.gameOver ? null : finalAhead(s, ahead);
  if (f) { open(s, { kind: "final", f }); S.night = week; }
  return !!f;
}
/** At the end of the week: is there something for the whole screen? */
export function stageShows(s: GameState, say: Say): void {
  const S = shows(s);
  // The bell of last week that nobody answered: the sale is done by now.
  if (S.open?.kind === "bell" && S.open.week < s.week) delete S.open;
  if (s.gameOver || openVerdict(s) || waits(S)) return;
  // A final waits for nobody.
  if (stageFinal(s, 1)) return;
  // One party at a time.
  if (s.party) return;
  if (yearDue(s)) { open(s, { kind: "year", y: writeYear(s) }); return; }
  if (s.week >= S.call && s.week - S.last >= APART) {
    const rng = Rng.fromSeed(s.seed, `ring:${s.week}`), call = newCall(s, rng, S.calls, undefined, S.rang);
    S.call = s.week + rng.int(...CALL_WEEKS);
    if (call) { S.calls = [...S.calls, call.def].slice(-16); (S.rang ??= {})[call.def] = s.week; open(s, { kind: "call", call }); return; }
  }
  newCover(s, say);
}
export const showWaits = (s: GameState): Show | undefined => s.shows?.open;

export function applyShow(s: GameState, d: ShowDecision, say: Say): string | null {
  const S = s.shows, x = S?.open;
  if (!S || !x) return d.type === "closeShow" ? null : "That moment has passed.";
  if (d.type === "closeShow") {
    // Only the ones that ask something can be left open: then others decide, next week.
    if (x.done || x.kind === "exit" || x.kind === "passed" || x.kind === "cover" || (x.kind === "bell" && x.b.raised !== undefined)) { delete S.open; if (x.kind !== "final") stageFinal(s, 0); }
    return null;
  }
  if (d.type === "goFinal") {
    if (x.kind !== "final" || (!x.done && x.f.rest)) return "That night has passed.";
    const to = finalsOf(s).find((y) => y.c.id === d.clubId);
    if (!to) return "This final is played already.";
    open(s, { kind: "final", f: kickOff(s, to.c, to.x) }); S.night = s.week;
    return null;
  }
  if (x.done) return "You already chose.";
  const r = x.kind === "call" ? takeCall(s, x.call, d.pick, (S.after ??= [])) : x.kind === "verdict" ? (d.pick === 0 || d.pick === 1 ? judge(s, x.v, d.pick === 0, say) : "Settle, or wait for the judge.") : x.kind === "bell" ? ring(s, x.b, d.pick, say)
    : x.kind === "final" ? playOn(s, x.f, d.pick) : x.kind === "launch" ? present(s, x.l, d.pick, say) : x.kind === "ribbon" ? snip(s, x.r, d.pick) : x.kind === "year" ? promise(s, x.y.year, d.pick) : "There is nothing to choose.";
  if (typeof r === "string") return r;
  x.done = { ...r, pick: d.pick };
  if (x.kind === "call") say(`📞 ${x.call.title}: ${r.head}. ${r.text}`, r.good === false ? "bad" : r.good ? "good" : "neutral");
  return null;
}
export { callAnswers, short as shortMoney };
export const bellBonus = (s: GameState, b: BellShow): number => { const st = s.startups?.[b.id]; return st ? exitBonus(s, st) : 0; };
