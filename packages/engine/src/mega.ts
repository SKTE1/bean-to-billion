import { lately } from "./scale";
import { feel, trainX } from "./links";
import { ownDeal, takeOwn, waitsFor, type OwnDeal } from "./ownwork";
import { hard } from "./crisisdata";
import type { Cents } from "./money";
import { Rng } from "./rng";
import { expense, post } from "./ledger";
import { payTaxNow } from "./finance";
import { groupCovers, groupMoney, groupWeeklyCosts } from "./groupCash";
import { gapOf } from "./economy";
import { CITIES } from "./data/cities";
import { MEGA_BUILDERS, CARGO, FARES, FLIGHT, ISLE_STYLES, MEGA, MEGA_KINDS, MEGA_MIN_VALUE, PLACE, isleWeek, partDef, railWeek, type Builder, type Cargo, type Fare, type IsleStyle, type MegaKind, type PartDef } from "./megadata";
import { answerMega, runMegaAsks, type MegaAsk } from "./megaasks";
import { FIND_WEEKS, grown, bossChoices, clamp, fmtM, foundSister, sisterUpstream, sisterValue, type Boss, type MakeEntity } from "./sisters";
import type { Pnl } from "./energy";
import { remember } from "./trophies";
import type { Say } from "./features";
import type { CityId, Entity, GameState } from "./types";

/**
 * Megaprojects: a railway, an island, a spaceport. They cost more than a year of a very large group, so they are paid week by
 * week while the work goes on, and the work waits when there is no money. Every part opens and earns by itself, and nobody
 * knows at the start what a part will really cost: that depends on the builder, and on what comes out of the ground.
 */
export interface MegaPart {
  id: string; builder: Builder; /** What is expected now, and what they said on the first day. */ cost: Cents; first: Cents; paid: Cents;
  /** Weeks of work in all, weeks done, and weeks they said on the first day. */ weeks: number; done: number; said: number;
  /** Hidden: how much worse it turns out, told halfway. */ bad: number; told?: true; paused?: true; /** Weeks that nobody could work: no money. */ dry?: number; started: number; opened?: number;
}
export interface Launch { n: number; week: number; cargo: string; /** The weather: 0 fine, 1 wind, 2 storm. */ sky: 0 | 1 | 2; /** An orange light on one of the forty screens. */ light?: true; waits: number }
export interface Space { launch?: Launch; next: number; n: number; good: number; bigGood: number; lost: number; streak: number; walked?: true; /** Your people press the button. */ auto?: true; last?: { week: number; cargo: string; ok: boolean; pay: Cents; big?: true } }
export interface MegaProject {
  kind: MegaKind; city: CityId; style?: IsleStyle; fare?: Fare; /** The countries paid a part: tickets stay cheap until this week. */ grant?: number;
  started: number; parts: MegaPart[]; paid: Cents; worn: Cents; /** Less for good, from promises: 0.1 = a tenth. */ less?: number; space?: Space;
  last?: { sales: Cents; profit: Cents }; total: Cents; history: { week: number; profit: Cents }[]; /** A builder of your own. */ own?: true; wall?: true;
}
export interface MegaState {
  companyId: string; founded: number; projects: MegaProject[]; boss: Boss | null; ask?: MegaAsk; nextAsk: number; lastAsk?: MegaAsk["kind"]; asked?: string[];
  history: { week: number; sales: Cents; profit: Cents; built: Cents }[];
}
export type MegaDecision =
  | { type: "buildPart"; kind: MegaKind; part: string; builder: Builder; city?: CityId; style?: IsleStyle }
  | { type: "pausePart"; kind: MegaKind; part: string; pause: boolean } | { type: "sellMega"; kind: MegaKind } | { type: "setFare"; fare: Fare }
  | { type: "launch"; how: "go" | "wait" | "check" } | { type: "setLaunch"; auto: boolean }
  | { type: "hireMegaBoss"; bossId: string } | { type: "fireMegaBoss" } | { type: "answerMega"; pick: number };

const money = (x: number): Cents => Math.round(x * 100);
export const megaCo = (s: GameState): Entity | undefined => (s.mega ? s.entities[s.mega.companyId] : undefined);
export const projectOf = (s: Pick<GameState, "mega">, kind: MegaKind): MegaProject | undefined => s.mega?.projects.find((p) => p.kind === kind);
export const openParts = (p: MegaProject | undefined): string[] => (p?.parts ?? []).filter((q) => q.opened !== undefined).map((q) => q.id);
export const inWork = (p: MegaProject | undefined): MegaPart[] => (p?.parts ?? []).filter((q) => q.opened === undefined);
export const partName = (kind: MegaKind, id: string): string => partDef(kind, id).name;
export const megaTitle = (p: MegaProject): string => (p.kind === "rail" ? "the railway" : p.kind === "isle" ? `the island of ${CITIES[p.city].name}` : `the spaceport of ${CITIES[p.city].name}`);
export const megaPay = (s: GameState) => (k: number): number => (16_000 + 80_000 * k * k) * grown(lately(s.entities[s.mega?.companyId ?? ""]).sales, 20e6);
export const megaBosses = (s: GameState): Boss[] => bossChoices(s, "mega", megaPay(s), s.mega?.boss ? [s.mega.boss.id] : []);
export const megaStory = (s: GameState, headline: string, body: string, importance: number, emoji = "🏗️") => ({ headline, body, company: megaCo(s)?.name ?? "", logo: { icon: emoji, color: "#6a5a8c" }, tag: "Megaproject", badge: "you" as const, section: "coffee" as const, importance, kind: "other" as const });
export const megaBlocked = (s: GameState, coValue: Cents): string | null => (!s.mega && coValue < money(MEGA_MIN_VALUE) ? `Your company must be worth ${fmtM(money(MEGA_MIN_VALUE))} first.` : null);

// ───────────────────────── Building ─────────────────────────

export interface PartPlan { def: PartDef; /** What your own factories do for it. */ own: OwnDeal; cost: Cents; /** With a bad day. */ worst: Cents; start: Cents; perWeek: Cents; weeks: number; late: number }
/** A tenth on the first day, the rest week by week. */
const START = 0.1;
export function partPlan(s: GameState, kind: MegaKind, id: string, builder: Builder, city?: CityId): PartPlan {
  const def = partDef(kind, id), B = MEGA_BUILDERS[builder], p = projectOf(s, kind), where = p?.city ?? city, k = kind === "rail" ? 1 : PLACE[where!]?.cost ?? 1;
  const cost = Math.round(money(def.cost * k * B.price * (p?.own ? 0.94 : 1)) / 50_000_000_00) * 50_000_000_00, weeks = Math.round(def.weeks * B.time), bad = B.bad[1] * (1 - 0.35 * (s.mega?.boss?.skill ?? 0));
  const own = ownDeal(s, cost, weeks, id === "rocket" || id === "big" ? { planes: 0.35, chips: 0.05 } : { stone: 0.35 });
  return { def, own, cost: own.cost, worst: Math.round(own.cost * (1 + bad)), start: Math.round(own.cost * START), perWeek: Math.round((own.cost * (1 - START)) / own.weeks), weeks: own.weeks, late: Math.round(own.weeks * bad * 0.8) };
}
/** Parts that nobody started yet, with what is in the way. */
export const partsLeft = (p: MegaProject | undefined, kind: MegaKind): { def: PartDef; wait?: string }[] => MEGA[kind].parts.filter((d) => !p?.parts.some((q) => q.id === d.id)).map((def) => (def.needs && !openParts(p).includes(def.needs) ? { def, wait: partName(kind, def.needs) } : { def }));
export const billOf = (q: MegaPart): Cents => { const left = Math.max(1, q.weeks - q.done), rest = Math.max(0, q.cost - q.paid); return left <= 1 ? rest : Math.round(rest / left); };
/** What all the works of the megaprojects take next week. */
export const megaBill = (s: GameState): Cents => (s.mega?.projects ?? []).reduce((x, p) => x + inWork(p).reduce((y, q) => y + (q.paused ? 0 : billOf(q)), 0), 0);
export const weeksLeft = (q: MegaPart): number => Math.max(1, q.weeks - q.done);

export function applyMega(s: GameState, d: MegaDecision, coValue: Cents, make: MakeEntity, say: Say): string | null {
  const co = s.entities[s.mainCompanyId]!;
  if (d.type === "buildPart") {
    const M = MEGA[d.kind], def = M?.parts.find((x) => x.id === d.part), had = projectOf(s, d.kind), city = had?.city ?? (d.kind === "rail" ? "lisbon" : d.city);
    if (!M || !def || !MEGA_BUILDERS[d.builder]) return "What do you want to build?";
    const why = megaBlocked(s, coValue);
    if (why) return why;
    if (!city || !M.places.includes(city)) return "Choose a place first.";
    if (d.kind === "isle" && !had && !ISLE_STYLES[d.style!]) return "What should the island be for?";
    if (had?.parts.some((q) => q.id === d.part)) return "They are working on this already.";
    if (def.needs && !openParts(had).includes(def.needs)) return `First comes: ${partName(d.kind, def.needs).toLowerCase()}.`;
    const plan = partPlan(s, d.kind, d.part, d.builder, city);
    if (groupMoney(s) < plan.start) return `The first day costs ${fmtM(plan.start)}.`;
    if (!s.mega) {
      const e = foundSister(s, "mega", `${co.name.replace(/[.\s]+$/, "")} Works`, make);
      s.mega = { companyId: e.id, founded: s.week, projects: [], boss: null, nextAsk: s.week + Rng.fromSeed(s.seed, `megastart:${s.week}`).int(6, 10), history: [] };
    }
    const m = s.mega, e = megaCo(s)!;
    if (!groupCovers(s, e, plan.start)) return `The first day costs ${fmtM(plan.start)}.`;
    let p = had;
    if (!p) { p = { kind: d.kind, city, started: s.week, parts: [], paid: 0, worn: 0, total: 0, history: [], ...(d.kind === "isle" ? { style: d.style! } : {}), ...(d.kind === "rail" ? { fare: "normal" as const } : {}) }; m.projects.push(p); }
    const B = MEGA_BUILDERS[d.builder], rng = Rng.fromSeed(s.seed, `megapart:${d.kind}:${d.part}:${s.week}`), at = rng.range(0, 1) * 0.6 + rng.range(0, 1) * 0.4, bad = (B.bad[0] + (B.bad[1] - B.bad[0]) * at) * (p.own ? 0.6 : 1);
    post(e, [["fixed_assets", plan.start], ["cash", -plan.start]]);
    p.paid += plan.start; p.parts.push({ id: d.part, builder: d.builder, cost: plan.cost, first: plan.cost, paid: plan.start, weeks: plan.weeks, said: plan.weeks, done: 0, bad: Math.round(bad * 1000) / 1000, started: s.week });
    takeOwn(s, plan.own, `mega:${d.kind}:${d.part}`, def.name);
    say(`🏗️ Work starts: ${def.name.toLowerCase()}. ${plan.weeks} weeks, they say.`, "good", !had ? megaStory(s, d.kind === "rail" ? "A line through half of Europe" : d.kind === "isle" ? `${CITIES[city].name} gets a new island` : `A road to space from ${CITIES[city].name}`, `${e.name} starts on ${M.name.toLowerCase()}. ${d.kind === "isle" ? "The fish were not asked." : d.kind === "rail" ? "Ministers fight about who may stand in the picture." : "The neighbours bought earplugs, and a very good telescope."}`, 96, M.emoji) : undefined);
    return null;
  }
  const m = s.mega, e = megaCo(s);
  if (!m || !e) return "Start a megaproject first.";
  switch (d.type) {
    case "pausePart": {
      const q = projectOf(s, d.kind)?.parts.find((x) => x.id === d.part);
      if (!q || q.opened !== undefined) return "Nobody works on this.";
      if (d.pause) q.paused = true; else delete q.paused;
      return null;
    }
    case "setFare": {
      const p = projectOf(s, "rail");
      if (!p || !FARES[d.fare]) return "You have no railway.";
      if (p.grant && p.grant > s.week && d.fare !== "low") return `The countries paid for cheap tickets: ${p.grant - s.week} weeks to go.`;
      p.fare = d.fare;
      return null;
    }
    case "setLaunch": { const sp = projectOf(s, "space")?.space; if (!sp) return "Nothing flies yet."; if (d.auto) sp.auto = true; else delete sp.auto; return null; }
    case "launch": return pressButton(s, m, e, d.how, say);
    case "sellMega": {
      const p = projectOf(s, d.kind);
      if (!p) return "This is not yours.";
      const price = megaWorth(s, p), book = p.paid - p.worn;
      post(e, [["cash", price], ["fixed_assets", -p.paid], ["accum_depreciation", p.worn], ["other_income", book - price]]); payTaxNow(e);
      m.projects = m.projects.filter((x) => x !== p); if (m.ask?.on === d.kind) delete m.ask;
      say(`💰 You sell ${megaTitle(p)} for ${fmtM(price)}.`, "neutral", megaStory(s, `${megaTitle(p).replace(/^t/, "T")} is sold`, `${e.name} lets go of it for ${fmtM(price)}. The new owner has already ordered other letters for the roof.`, 86, MEGA[d.kind].emoji));
      return null;
    }
    case "hireMegaBoss": {
      const b = megaBosses(s).find((x) => x.id === d.bossId);
      if (!b) return "This candidate took another job.";
      if (e.ledger.cash < b.salaryWeek * FIND_WEEKS) return "Not enough cash.";
      expense(e, "fees", b.salaryWeek * FIND_WEEKS); m.boss = { ...b, since: s.week };
      say(`🤝 ${b.name} leads the works from now on.`, "good");
      return null;
    }
    case "fireMegaBoss":
      if (!m.boss) return "Nobody leads the works.";
      expense(e, "wages", m.boss.salaryWeek * 8); say(`👋 ${m.boss.name} leaves ${e.name}.`, "neutral"); m.boss = null;
      return null;
    case "answerMega": return answerMega(s, m, e, d.pick, say);
  }
}

// ───────────────────────── The rocket ─────────────────────────

export const cargoOf = (l: Pick<Launch, "cargo">): Cargo => CARGO.find((c) => c.id === l.cargo)!;
/** The chance that it goes wrong today. */
export function launchRisk(s: GameState, sp: Space, l: Launch): number {
  const big = !!cargoOf(l).big, F = FLIGHT[big ? "big" : "small"], good = big ? sp.bigGood + Math.min(4, sp.good * 0.25) : sp.good;
  return clamp(F.risk * Math.pow(0.93, good) * (1.1 - 0.35 * (s.mega?.boss?.skill ?? 0)) * [1, 2, 4.5][l.sky]! * (l.light ? 1.9 : 1), 0.02, 0.75);
}
const newSky = (rng: Rng, city: CityId): 0 | 1 | 2 => { const k = PLACE[city]?.sky ?? 0.2; return rng.chance(k * 0.4) ? 2 : rng.chance(k) ? 1 : 0; };
export const CHECK_COST = 12_000_000_00;
function pressButton(s: GameState, m: MegaState, e: Entity, how: "go" | "wait" | "check", say: Say, pnl?: Pnl): string | null {
  const p = projectOf(s, "space"), sp = p?.space, l = sp?.launch;
  if (!p || !sp || !l || l.week > s.week) return "There is no rocket on the pad.";
  const c = cargoOf(l), F = FLIGHT[c.big ? "big" : "small"], rng = Rng.fromSeed(s.seed, `launch:${l.n}:${l.waits}`);
  if (how !== "go") {
    if (how === "check") { if (e.ledger.cash < CHECK_COST) return `This costs ${fmtM(CHECK_COST)}.`; expense(e, "maintenance", CHECK_COST, pnl); delete l.light; }
    l.week = s.week + 1; l.waits++; l.sky = newSky(rng, p.city); if (how === "wait" && !l.light && rng.chance(0.12)) l.light = true;
    return null;
  }
  const ok = !rng.chance(launchRisk(s, sp, l)), pay = money(c.pay), cost = money(F.cost);
  if (!groupCovers(s, e, cost)) return `A launch costs ${fmtM(cost)}.`;
  expense(e, "cogs", cost, pnl); sp.n++; delete sp.launch;
  if (ok) {
    post(e, [["cash", pay], ["revenue", -pay]], pnl); sp.good++; if (c.big) sp.bigGood++; sp.streak++; if (c.first) { sp.walked = true; remember(s, { kind: "ribbon", head: "Four people on the moon", sub: `From ${CITIES[p.city].name}` }); }
    const news = c.id === "walk" ? megaStory(s, "Four people walk on the moon", `They flew with ${e.name}, from ${CITIES[p.city].name}. One of them fell over, laughing. The whole world saw it.`, 99, "🌕") : sp.good === 1 ? megaStory(s, `${CITIES[p.city].name} counts to zero`, `The first rocket of ${e.name} goes up, turns, and lands on its own feet. Grown people cry in a car park.`, 97, "🚀") : undefined;
    say(`🚀 ${c.name}: up, and well. ${fmtM(pay)}.`, "good", news);
  } else {
    const lost = Math.min(money(F.lost), Math.max(0, groupMoney(s)));
    if (lost && groupCovers(s, e, lost)) expense(e, "maintenance", lost, pnl);
    sp.lost++; sp.streak = 0;
    say(`💥 The rocket with ${c.name.toLowerCase()} is lost. ${fmtM(lost)} for a new one.${c.people ? " The capsule with the people came down safely." : ""}`, "bad", megaStory(s, c.people ? "They came down by parachute" : "Eleven seconds", c.people ? `The rocket of ${e.name} broke, and the capsule did what it was made for. Everybody is safe, and nobody wants to go again.` : `That is how long the rocket of ${e.name} flew. Pieces came down in the sea, as planned, but not as planned.`, 95, "💥"));
  }
  sp.last = { week: s.week, cargo: c.id, ok, pay: ok ? pay : 0, ...(c.big ? { big: true as const } : {}) };
  sp.next = s.week + (ok ? rng.int(3, 5) : rng.int(8, 12));
  return null;
}
/** A new customer on the pad, and somebody who presses the button when you don't. */
function runSpace(s: GameState, m: MegaState, e: Entity, p: MegaProject, say: Say, pnl: Pnl): void {
  const open = openParts(p);
  if (!open.includes("rocket")) return;
  const sp = (p.space ??= { next: s.week + 2, n: 0, good: 0, bigGood: 0, lost: 0, streak: 0 }), rng = Rng.fromSeed(s.seed, `space:${s.week}`);
  if (sp.launch && sp.launch.week <= s.week) {
    const risk = launchRisk(s, sp, sp.launch);
    if (risk < 0.1 || (sp.launch.waits > 1 && !sp.launch.sky && !sp.launch.light)) pressButton(s, m, e, "go", say, pnl); else pressButton(s, m, e, sp.launch.light ? "check" : "wait", say, pnl);
  }
  if (!sp.launch && s.week + 1 >= sp.next) {
    const big = open.includes("big"), cans = CARGO.filter((c) => (!c.big || big) && !(c.first && (sp.walked || sp.bigGood < 4)) && !(c.people && sp.good < 3) && c.id !== sp.last?.cargo);
    const walk = cans.find((c) => c.first), c = walk ?? rng.pick(big && rng.chance(0.62) ? cans.filter((x) => x.big) : cans.filter((x) => !x.big));
    sp.launch = { n: sp.n, week: s.week + 1, cargo: c.id, sky: newSky(rng, p.city), waits: 0, ...(rng.chance(0.22) ? { light: true as const } : {}) };
  }
}

// ───────────────────────── Every week ─────────────────────────

function openPart(s: GameState, e: Entity, p: MegaProject, q: MegaPart, say: Say, pnl: Pnl): void {
  const M = MEGA[p.kind], def = partDef(p.kind, q.id), late = q.done - q.said, over = q.paid - q.first;
  q.opened = s.week;
  if (p.kind === "isle" && p.style && ISLE_STYLES[p.style].sold && (q.id === "east" || q.id === "west")) {
    // Houses are sold: that part of the island is no longer yours.
    const book = Math.round(q.paid * 0.45), price = Math.round(q.first * ISLE_STYLES[p.style].sold * (1 + 0.12 * gapOf(s, p.city)) * (PLACE[p.city]?.pull ?? 1));
    post(e, [["cash", price], ["fixed_assets", -book], ["other_income", book - price]], pnl); p.paid -= book;
    say(`🔑 The houses on ${def.name.toLowerCase()} are sold: ${fmtM(price)}.`, "good");
  }
  const all = openParts(p).length === M.parts.length; if (all) remember(s, { kind: "ribbon", head: M.own, sub: p.kind === "rail" ? "Lisbon to London" : CITIES[p.city].name });
  const how = `${late > 0 ? `${late} weeks late` : late < 0 ? `${-late} weeks early` : "On time"}, and ${over > q.first * 0.02 ? `${Math.round((over / q.first) * 100)}% dearer than they said` : "for the price they said"}.`;
  say(`🎉 ${def.name} is ready. ${how}`, "good", megaStory(s, all ? (p.kind === "rail" ? "Breakfast in Lisbon, dinner in London" : p.kind === "isle" ? "The sea is a little smaller" : "To the moon, twice a month") : p.kind === "rail" ? `The first train ${def.name.replace(" to ", " and ").replace(/^/, "between ")}` : p.kind === "isle" ? `${def.name}: ready` : q.id === "rocket" ? "It stands there, and it points up" : `${def.name}: ready`, `${e.name} opens it with a band, a ribbon and too many speeches. ${how}`, all ? 99 : 90, M.emoji));
}

export function runMega(s: GameState, say: Say): Pnl {
  const pnl: Pnl = {}, m = s.mega, e = megaCo(s);
  if (!m || !e || e.bankrupt) return pnl;
  let sales = 0, profit = 0, built = 0;
  for (const p of m.projects) {
    // Workers go home when the group can't pay its other bills any more: nobody borrows for this by itself.
    for (const q of inWork(p)) {
      if (q.paused || waitsFor(s, `mega:${p.kind}:${q.id}`)) continue;
      const bill = billOf(q);
      if (groupMoney(s) < bill + groupWeeklyCosts(s) || !groupCovers(s, e, bill)) {
        q.dry = (q.dry ?? 0) + 1; if (q.dry % 4 === 1) say(`🚧 No money for the builders of ${megaTitle(p)}: they went home. ${fmtM(bill)} a week and they come back.`, "bad");
        if (q.dry % 4 === 0) q.cost += Math.round(q.first * 0.004);
        continue;
      }
      if (bill > 0) post(e, [["fixed_assets", bill], ["cash", -bill]]);
      q.paid += bill; p.paid += bill; built += bill; q.done++; delete q.dry;
      if (!q.told && q.done >= q.weeks * 0.42) {
        q.told = true; const bad = q.bad * (q.bad > 0 ? 1 - 0.35 * (m.boss?.skill ?? 0) : 1), more = Math.round(q.first * bad), later = Math.round(q.said * bad * 0.8); q.cost += more; q.weeks += later;
        if (bad > 0.03) say(`📐 The builders counted again: ${partName(p.kind, q.id).toLowerCase()} costs ${fmtM(more)} more${later > 0 ? `, and ${later} weeks` : ""}.`, "bad", bad > 0.25 ? megaStory(s, `${Math.round(bad * 100)}% more`, `The builders of ${megaTitle(p)} counted again. They say the first number was more of a feeling.`, 88, MEGA[p.kind].emoji) : undefined);
        else if (bad < -0.005) say(`📐 ${partName(p.kind, q.id)} turns out a little cheaper than they said.`, "good");
      }
      if (q.done >= q.weeks) openPart(s, e, p, q, say, pnl);
    }
    // What is open earns, a little more every week for half a year.
    const open = openParts(p), rng = Rng.fromSeed(s.seed, `mega:${p.kind}:${s.week}`), gap = p.kind === "rail" ? MEGA.rail.places.reduce((x, c) => x + gapOf(s, c), 0) / 5 : gapOf(s, p.city);
    if (!open.length) continue;
    const fresh = p.parts.reduce((x, q) => x + (q.opened !== undefined ? q.paid * clamp(0.45 + (0.55 * (s.week - q.opened)) / 26, 0.45, 1) : 0), 0) / Math.max(1, p.parts.reduce((x, q) => x + (q.opened !== undefined ? q.paid : 0), 0));
    let got = 0, cost = 0;
    if (p.kind === "rail") { const w = railWeek(open) * FARES[p.fare ?? "normal"].week * (p.fare === "high" ? 1 + 0.12 * gap : 1) * (1 - (p.less ?? 0)), full = w / 0.42; got = full * fresh * hard(s, "mega") * (1 + 0.1 * gap) * trainX(s) * clamp(rng.normal(1, 0.03), 0.88, 1.12); feel(s, "oil", "mega", money(got * (1 - 1 / trainX(s)))); cost = full * 0.58 * (0.35 + 0.65 * fresh); }
    if (p.kind === "isle") {
      const S = ISLE_STYLES[p.style ?? "port"], w = isleWeek(open, p.style ?? "port", p.city) * (1 - (p.less ?? 0)), full = w / 0.55, summer = Math.cos((((s.week % 52) - 28) / 52) * 2 * Math.PI);
      got = full * fresh * hard(s, "mega") * (1 + 0.09 * gap * S.swing + (p.style === "beach" ? 0.16 * summer : 0)) * clamp(rng.normal(1, 0.025), 0.9, 1.1); cost = full * 0.45 * (0.35 + 0.65 * fresh);
    }
    if (p.kind === "space") cost = open.includes("rocket") ? 4.5e6 : 0.6e6;
    const S = money(got), C = money(cost), wear = Math.min(Math.round(p.parts.reduce((x, q) => x + (q.opened !== undefined ? q.paid : 0), 0) / 2600), p.paid - p.worn);
    if (S) post(e, [["cash", S], ["revenue", -S]], pnl);
    if (C) expense(e, "wages", C, pnl);
    if (wear > 0) { post(e, [["depreciation", wear], ["accum_depreciation", -wear]], pnl); p.worn += wear; }
    if (p.kind === "space") runSpace(s, m, e, p, say, pnl);
    // Launches post by themselves: count what moved.
    const flew = p.kind === "space" && p.space?.last?.week === s.week ? p.space.last : undefined, extra = flew ? flew.pay - money(FLIGHT[flew.big ? "big" : "small"].cost) - (flew.ok ? 0 : money(FLIGHT[flew.big ? "big" : "small"].lost)) : 0;
    p.last = { sales: S + (flew?.pay ?? 0), profit: S - C + extra }; p.total += S - C + extra; p.history = [...p.history, { week: s.week, profit: S - C + extra }].slice(-156);
    sales += p.last.sales; profit += S - C - wear + extra;
  }
  const office = money(m.projects.length ? 90_000 + 60_000 * m.projects.reduce((x, p) => x + inWork(p).length, 0) : 0) + (m.boss?.salaryWeek ?? 0);
  if (office) expense(e, "wages", office, pnl);
  m.history = [...m.history, { week: s.week, sales, profit: profit - office, built }].slice(-156);
  runMegaAsks(s, m, e, say, pnl);
  return pnl;
}

/** Somebody dreams out loud, once, when the group is large enough for it. */
export function hintMega(s: GameState, coValue: Cents, say: Say): void {
  if (s.mega || s.megaHint || coValue < money(MEGA_MIN_VALUE)) return;
  s.megaHint = true;
  say("🏗️ You are large enough now for something that will still stand in a hundred years: a railway through Europe, an island, or a spaceport. Look for the crane on the map of your home city.", "good");
}
/** What a buyer pays for one project: years of what it earns where it is open, and less than it cost where it is a building site. */
export function megaWorth(s: GameState, p: MegaProject): Cents {
  const open = p.parts.reduce((x, q) => x + (q.opened !== undefined ? q.paid : 0), 0), sold = p.parts.reduce((x, q) => x + q.paid, 0) - p.paid, works = inWork(p).reduce((x, q) => x + q.paid, 0);
  if (!open) return Math.round(works * 0.7);
  const h = p.history.slice(-40), year = h.length >= 12 ? (h.reduce((x, w) => x + w.profit, 0) / h.length) * 52 : 0, base = Math.max(0, open - sold);
  return Math.round(clamp(year * 11, base * 0.55, base * 1.35) + works * 0.7);
}
export function megaValue(s: GameState): Cents {
  const m = s.mega, e = megaCo(s);
  return m && e ? sisterValue(e, 0, 0, m.projects.reduce((x, p) => x + megaWorth(s, p), 0)) : 0;
}
export const megaUpstream = (s: GameState): Cents => sisterUpstream(s, megaCo(s), Math.max(50_000_000_00, megaBill(s) * 4));
/** What the whole thing costs and brings, for the page before you start. */
export function megaDream(s: GameState, kind: MegaKind, city: CityId, style: IsleStyle = "port"): { cost: Cents; weeks: number; week: Cents; back: number } {
  const all = MEGA[kind].parts.map((d) => d.id), cost = money(MEGA[kind].parts.reduce((x, d) => x + d.cost, 0) * (kind === "rail" ? 1 : PLACE[city]!.cost));
  const week = money(kind === "rail" ? railWeek(all) : kind === "isle" ? isleWeek(all, style, city) : 68e6), got = kind === "isle" ? ISLE_STYLES[style].sold * 10e9 * 100 * PLACE[city]!.pull : 0;
  return { cost, weeks: kind === "rail" ? 40 : kind === "isle" ? 58 : 106, week, back: (week * 52) / Math.max(1, cost - got) };
}
export { MEGA_KINDS };
