import type { Cents } from "./money";
import { Rng } from "./rng";
import { expense, post } from "./ledger";
import { valuation } from "./ownership";
import { groupCovers, groupMoney, peopleLeave } from "./groupCash";
import { lately } from "./scale";
import { remember } from "./trophies";
import { oilPrice } from "./energydata";
import { answerHard, runHardAsks } from "./crisisasks";
import { CRISES, CRISES_FROM, CRISIS_KINDS, CRISIS_PLANS, PLAN_WEEKS, SPREAD_COST, STUCK, STUCK_LINE, STUCK_SPREAD, cheap, crisisName, depthAt, spreadOut, type CheapKind, type CrisesState, type Crisis, type CrisisKind, type CrisisPlan, type HardSector, type PastCrisis } from "./crisisdata";
import { clamp, fmtM } from "./sisters";
import { noteMoney } from "./moneyNotes";
import type { FeatureCtx, Say } from "./features";
import type { Entity, GameState } from "./types";

export type CrisisDecision = { type: "crisisPlan"; plan: CrisisPlan } | { type: "answerCrisis"; pick: number } | { type: "closeCrisis" } | { type: "spreadCash"; on: boolean };

const cos = (s: GameState): Entity[] => Object.values(s.entities).filter((e) => e.kind === "company" && !e.bankrupt);
export const crisisStory = (s: GameState, headline: string, body: string, importance: number, icon = "🌍") => ({ headline, body, company: "The world", logo: { icon, color: "#5a6786" }, tag: "Economy", section: "world" as const, importance, kind: "other" as const });
const EMOJI: Record<CrisisKind, string> = { freeze: "🥶", oil: "🛢️", banks: "🏦", ai: "🫧", home: "🏠" };

/** Which kind of customers a company lives from: the stores count by what they sell most. */
export function sectorOf(s: GameState, e: Entity): HardSector | null {
  switch (e.sector) {
    case "ai": case "dining": case "hotels": case "property": case "air": case "sports": case "mega": return e.sector;
    case "industry": return "mega";
    case "stores": { const by = { food: 0, beauty: 0, home: 0 }; for (const c of Object.values(s.chains ?? {})) if (c.since !== undefined) by[c.kind] += c.history.at(-1)?.sales ?? 0; return (Object.keys(by) as (keyof typeof by)[]).sort((a, b) => by[b] - by[a])[0]!; }
    case "energy": return null;
    default: return "coffee";
  }
}
/** What is left of the sales of a company at the worst moment. */
export function worstPart(s: GameState, e: Entity, kind: CrisisKind, bite: number): number {
  const D = CRISES[kind], k = sectorOf(s, e);
  return (k ? 1 + ((D.hit[k] ?? 1) - 1) * bite : 1) * (k && k !== "ai" ? 1 + 0.07 * D.world : 1) * (kind === "oil" && e.sector === "energy" ? 1.8 : 1);
}
/** Company by company: a normal week before it started, last week, and the worst that can still come. */
export function crisisRows(s: GameState, c: Crisis) {
  return cos(s).filter((e) => (c.before.by[e.id] ?? 0) > 0).map((e) => { const was = c.before.by[e.id]!; return { e, was, now: lately(e, 1).sales, worst: worstPart(s, e, c.kind, c.bite) }; }).sort((a, b) => b.was - a.was);
}
/** What this kind of bad times would do to you a week, at its worst: company by company, the hardest first. */
export function ifItHits(s: GameState, kind: CrisisKind) {
  const bite = biteOf(s), rows = cos(s).map((e) => { const x = lately(e, 8), part = worstPart(s, e, kind, bite); return { e, sales: x.sales, part, lost: Math.round(x.sales * (1 - part)) }; }).filter((r) => r.sales > 0).sort((a, b) => b.lost - a.lost);
  // Goods are not bought when nothing is sold; people, rent and power stay.
  const lost = rows.reduce((a, r) => a + r.lost, 0), sales = rows.reduce((a, r) => a + r.sales, 0), now = cos(s).reduce((a, e) => a + lately(e, 8).profit, 0), then = Math.round(now - lost * 0.75), fuel = kind === "oil" && s.air && !s.air.fixed ? Math.round(s.air.routes.reduce((x, r) => x + (r.last?.fuel ?? 0), 0) * (2.3 / oilPrice(s) - 1)) : 0;
  const left = then - fuel, cash = groupMoney(s);
  return { rows, sales, lost, now, then: left, /** Weeks your cash lasts, when it is not enough. */ weeks: left < 0 ? Math.floor(cash / -left) : null };
}
/** How much of it reaches you: a giant stands in the wind, and there is more to lose. */
export const biteOf = (s: GameState): number => clamp(0.5 + 0.38 * Math.log10(Math.max(1, valuation(s).equity / CRISES_FROM)), 0.5, 1.25);

const fresh = (s: GameState): CrisesState => { const rng = Rng.fromSeed(s.seed, "crises:first"); return { since: s.week, dials: Object.fromEntries(CRISIS_KINDS.map((k) => [k, rng.range(0.1, 0.3)])) as Record<CrisisKind, number>, next: s.week + rng.int(8, 34), past: [], asked: [] }; };

/** Which one comes: never the same as last time, and rather one that you feel. */
function choose(s: GameState, C: CrisesState, rng: Rng): CrisisKind {
  const last = [C.past.at(-1)?.kind, C.past.at(-2)?.kind], w = CRISIS_KINDS.map((k) => ({ k, w: k === last[0] ? 0 : (k === last[1] ? 0.4 : 1) * (k === "ai" ? (s.ai && s.ai.models.length ? 1.3 : 0) : k === "oil" ? (s.air || s.energy ? 1.1 : 0.7) : 1) }));
  let x = rng.next() * w.reduce((a, y) => a + y.w, 0); for (const y of w) if ((x -= y.w) < 0) return y.k;
  return "freeze";
}
export function startCrisis(s: GameState, C: CrisesState, kind: CrisisKind, say: Say, pnlFor: FeatureCtx["pnlFor"]): Crisis {
  const rng = Rng.fromSeed(s.seed, `crisis:${s.week}`), D = CRISES[kind], weeks = rng.int(...D.weeks), list = cos(s), n = 12, line = Array.from({ length: n }, (_, i) => list.reduce((a, e) => a + (e.credit?.weekly?.at(i - n)?.revenue ?? 0), 0)).filter((x) => x > 0);
  const by = Object.fromEntries(list.map((e) => [e.id, lately(e, 8).sales])), c: Crisis = { id: `${kind}:${s.week}`, kind, week: s.week, end: s.week + weeks, depth: 0, bite: biteOf(s), plan: "hold", planWeek: s.week - PLAN_WEEKS, ran: { hold: 0, save: 0, push: 0 }, extra: 0, later: 0, before: { sales: Object.values(by).reduce((a, x) => a + x, 0), worth: valuation(s).equity, by }, line, start: line.length, missed: 0, saved: 0, spent: 0, owed: 0, nextAsk: s.week + rng.int(2, 4) };
  C.now = c; delete C.rumour; delete C.after; C.dials[kind] = 1;
  if (kind === "oil" && s.oil) s.oil.held = { at: rng.range(2.15, 2.55), until: c.end - 5 };
  if ((kind === "freeze" || kind === "banks") && s.economy) { s.economy.phase = "recession"; s.economy.phaseWeeks = 0; }
  say(`${EMOJI[kind]} ${D.name}. ${D.line}.`, "bad", crisisStory(s, D.head, D.text, 99, EMOJI[kind]));
  // Bills that nobody pays any more, and in a crash the money that lies behind a closed door.
  for (const e of list) {
    const x = Math.min(Math.round(by[e.id]! * D.owed * c.bite * (e.sector === "ai" || kind !== "ai" ? 1 : 0.1)), Math.round(Math.max(0, e.ledger.cash) * 0.25));
    if (x > 0) { expense(e, "fees", x, pnlFor(e)); c.owed += x; }
  }
  if (kind === "banks") {
    const all = groupMoney(s), part = (spreadOut(s) ? STUCK_SPREAD : STUCK) * Math.min(1, c.bite), take = Math.max(0, all - peopleLeave(s, 8)) * part;
    if (take > 0) { c.stuck = {}; for (const e of list) { const x = Math.floor((Math.max(0, e.ledger.cash) / Math.max(1, all)) * take); if (x > 0) { post(e, [["deposits", x], ["cash", -x]]); c.stuck[e.id] = x; } } noteMoney(s, "Locked in a bank that stays shut", -stuckIn(c), { line: STUCK_LINE }); }
  }
  return c;
}
export const stuckIn = (c: Pick<Crisis, "stuck">): Cents => Object.values(c.stuck ?? {}).reduce((a, x) => a + x, 0);
/** The door opens: a part of what lies behind it comes back. */
export function unlock(s: GameState, c: Crisis, part = 1): Cents {
  let back = 0;
  for (const [id, x] of Object.entries(c.stuck ?? {})) { const e = s.entities[id], y = Math.round(x * part); if (!e || y <= 0) continue; post(e, [["cash", y], ["deposits", -y]]); c.stuck![id] = x - y; back += y; }
  if (part >= 1) delete c.stuck;
  noteMoney(s, "The bank gives your money back", back, { line: STUCK_LINE });
  return back;
}
/** Prices of everything that is for sale move along with how bad it is. */
function reprice(s: GameState, was: { hotels: number; property: number }): void {
  const h = cheap(s, "hotels") / was.hotels, p = cheap(s, "property") / was.property, to = (x: Cents, k: number) => Math.round((x * k) / 1e5) * 1e5;
  if (h !== 1) for (const l of s.brokers?.hotels ?? []) l.price = to(l.price, h);
  if (p !== 1) for (const l of s.property?.listings ?? []) l.price = to(l.price, p);
  for (const x of s.brokers?.packages ?? []) { const k = x.kind === "hotels" ? h : p; if (k !== 1) { x.price = to(x.price, k); x.apart = to(x.apart, k); } }
}
function finish(s: GameState, C: CrisesState, c: Crisis, say: Say): void {
  const all = Math.max(1, c.ran.hold + c.ran.save + c.ran.push), D = CRISES[c.kind], plan = (Object.keys(c.ran) as CrisisPlan[]).sort((a, b) => c.ran[b] - c.ran[a])[0]!, after = Math.round((clamp((Object.keys(c.ran) as CrisisPlan[]).reduce((a, k) => a + (CRISIS_PLANS[k].after * c.ran[k]) / all, 0) + c.later, -0.06, 0.09)) * 1000) / 1000;
  const x: PastCrisis = { id: c.id, kind: c.kind, week: c.week, weeks: s.week - c.week, missed: c.missed, saved: c.saved, spent: c.spent, plan, after, worth: [c.before.worth, valuation(s).equity] };
  delete C.now; C.done = x; C.past = [...C.past, x].slice(-12); C.dials[c.kind] = 0.35; if (after) C.after = { until: s.week + 52, x: after };
  C.next = s.week + Rng.fromSeed(s.seed, `crises:next:${s.week}`).int(85, 190);
  if (s.economy && s.economy.phase === "recession") { s.economy.phase = "recovery"; s.economy.phaseWeeks = 0; }
  if (s.oil?.held) delete s.oil.held;
  if (c.stuck) { const back = unlock(s, c); say(`🏦 The banks are open again. ${fmtM(back)} of yours was still there.`, "good"); }
  remember(s, { kind: "crisis", head: `You got through ${crisisName(c.kind)}`, sub: `${x.weeks} weeks, and ${fmtM(c.missed)} of sales that never came` });
  say(`🌤️ It is over. ${D.name} took ${x.weeks} weeks.`, "good", crisisStory(s, "It is over", D.over, 97, "🌤️"));
}

export function tickCrises(s: GameState, { pnlFor, say }: FeatureCtx): void {
  if (!s.crises) { if (valuation(s).equity >= CRISES_FROM) s.crises = fresh(s); return; }
  const C = s.crises, rng = Rng.fromSeed(s.seed, `crises:${s.week}`), was = { hotels: cheap(s, "hotels"), property: cheap(s, "property") };
  if (C.after && C.after.until <= s.week) delete C.after;
  for (const k of CRISIS_KINDS) {
    const r = C.rumour?.kind === k ? C.rumour : undefined, gap = s.economy?.world ?? 0, usual = k === "oil" ? 0.2 + 0.28 * (oilPrice(s) - 1) : k === "freeze" ? 0.22 - 0.2 * gap : k === "banks" ? 0.2 - 0.12 * gap : k === "ai" ? 0.25 : 0.14;
    const goal = C.now?.kind === k ? 1 : r ? 0.62 + 0.33 * clamp((s.week - r.from) / Math.max(1, r.until - r.from), 0, 1) : clamp(usual, 0.06, 0.55);
    C.dials[k] = Math.round(clamp(C.dials[k] + (goal - C.dials[k]) * (r ? 0.3 : 0.12) + rng.normal(0, 0.022), 0.03, C.now?.kind === k ? 1 : 0.96) * 1000) / 1000;
  }
  if (C.spread !== undefined) { const e = s.entities[s.mainCompanyId]!, x = Math.round(Math.max(0, groupMoney(s)) * SPREAD_COST); if (x > 0) expense(e, "fees", x, pnlFor(e)); }
  const c = C.now;
  if (!c) {
    if (C.done && s.week <= C.done.week + C.done.weeks + 6) return;
    delete C.done;
    if (C.rumour) {
      const r = C.rumour;
      if (s.week < r.until) return;
      if (r.real) { const x = startCrisis(s, C, r.kind, say, pnlFor); x.depth = depthAt(0, x.end - x.week); reprice(s, was); }
      else { delete C.rumour; C.next = s.week + rng.int(18, 48); say(`🌤️ It blew over. Nobody talks about ${crisisName(r.kind)} any more.`, "good"); }
    } else if (s.week >= C.next) {
      const kind = choose(s, C, rng), first = !C.past.length && !C.asked.includes("rumour"), D = CRISES[kind], [head, body] = rng.pick(D.signs);
      C.rumour = { kind, from: s.week, until: s.week + rng.int(6, 15), real: first || rng.chance(0.62) }; if (first) C.asked = [...C.asked, "rumour"];
      say(`👀 ${head}. ${body}`, "neutral", crisisStory(s, head, body, 84, "👀"));
    }
    return;
  }
  // The week itself: what came in, against what usually came in.
  const list = cos(s), sold = (e: Entity) => Math.max(0, -(pnlFor(e).revenue ?? 0)), total = list.reduce((a, e) => a + sold(e), 0), P = CRISIS_PLANS[c.plan];
  c.line = [...c.line, total].slice(-90); c.missed += Math.max(0, c.before.sales - total); c.ran[c.plan] += 1;
  for (const e of list) {
    const x = Math.round(sold(e) * Math.abs(P.money) * c.depth); if (x <= 0) continue;
    if (P.money > 0) { post(e, [["cash", x], ["wages", -x]], pnlFor(e)); c.saved += x; }
    else if (groupCovers(s, e, x)) { expense(e, "marketing", x, pnlFor(e)); c.spent += x; }
    else if (c.plan === "push") { c.plan = "hold"; c.planWeek = s.week; say("📣 There was no money left to be louder than the others. You keep everybody, and wait.", "bad"); break; }
  }
  if (s.economy) { const E = s.economy, w = CRISES[c.kind].world; if (E.world > w) E.world = Math.round((E.world + (w - E.world) * 0.16 * c.depth) * 1000) / 1000; }
  if (s.week >= c.end) { finish(s, C, c, say); reprice(s, was); return; }
  c.depth = depthAt(s.week - c.week, c.end - c.week); reprice(s, was);
  runHardAsks(s, C, c, say, pnlFor(s.entities[s.mainCompanyId]!));
}

export function applyCrisis(s: GameState, d: CrisisDecision, say: Say): string | null {
  const C = s.crises, c = C?.now;
  if (d.type === "closeCrisis") { if (C) delete C.done; return null; }
  if (d.type === "spreadCash") { if (!C) return "One bank is enough for you."; if (c?.kind === "banks") return "The banks are shut. It is too late for that now."; if (d.on) C.spread ??= s.week; else delete C.spread; return null; }
  if (!C || !c) return "The world is quiet now.";
  if (d.type === "answerCrisis") return answerHard(s, C, c, d.pick, say);
  if (!CRISIS_PLANS[d.plan]) return "How do you want to get through this?";
  if (d.plan === c.plan) return null;
  const wait = c.planWeek + PLAN_WEEKS - s.week;
  if (wait > 0) return `Give it a chance: you can change your plan in ${wait} ${wait === 1 ? "week" : "weeks"}.`;
  c.plan = d.plan; c.planWeek = s.week;
  return null;
}
/** What a plan brings or costs in a week like this one. */
export const planWeek = (s: GameState, plan: CrisisPlan): Cents => Math.round((s.crises?.now?.line.at(-1) ?? 0) * CRISIS_PLANS[plan].money);
/** Between which weeks the clever people think it ends. */
export function guessEnd(s: GameState, c: Crisis): [number, number] {
  if (c.told !== undefined) return [c.told, c.told];
  const [a, b] = CRISES[c.kind].weeks, off = Rng.fromSeed(s.seed, `guess:${c.id}`).int(-4, 4);
  return [Math.max(s.week + 1, c.week + a + off), Math.max(s.week + 4, c.week + b + off)];
}

/** What is cheaper now than in a normal year, the cheapest first: a part of the price that is off. */
export function cheapNow(s: GameState): { id: CheapKind | "shares"; off: number; count: number }[] {
  const c = s.crises?.now; if (!c) return [];
  const count: Record<CheapKind, number> = { hotels: s.brokers?.hotels.length ?? 0, property: s.property?.listings.length ?? 0, stores: Object.values(s.chains ?? {}).filter((x) => x.since === undefined).length, sports: Object.values(s.clubs ?? {}).filter((x) => x.since === undefined).length };
  const I = s.exchange?.index ?? [], was = Math.max(...I.slice(-(s.week - c.week + 8)), 1), list: ReturnType<typeof cheapNow> = (Object.keys(count) as CheapKind[]).map((id) => ({ id, off: 1 - cheap(s, id), count: count[id] }));
  if (I.length > 8) list.push({ id: "shares", off: Math.max(0, 1 - I.at(-1)! / was), count: Object.keys(s.exchange!.companies).length });
  return list.filter((x) => x.off >= 0.03 && x.count > 0).sort((a, b) => b.off - a.off);
}
