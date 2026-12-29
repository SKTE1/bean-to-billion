import type { Cents } from "./money";
import { Rng } from "./rng";
import { expense, post } from "./ledger";
import { groupMoney } from "./groupCash";
import { HALT_WORD, PRODUCTS, type HaltWhy, type ProductId } from "./industrydata";
import { factoriesOf, factoryOut, factorySpeed, type Factory } from "./ownwork";
import { factoryName, industryStory, paidFor, type IndustryState } from "./industry";
import { clamp, fmtM } from "./sisters";
import { CITIES } from "./data/cities";
import type { Pnl } from "./energy";
import type { Dilemma } from "./moments";
import type { Say } from "./features";
import type { Entity, GameState } from "./types";

/** What comes up in the factories. What stands still hurts everything of yours that counts on it. */
export type IndustryAskKind = "strike" | "broken" | "raw" | "foe" | "batch" | "smoke" | "idea" | "robots" | "short";
export interface IndustryAsk { kind: IndustryAskKind; week: number; until: number; /** The factory it is about. */ id: string }
const WEEKS = 3;

interface Here { s: GameState; a: IndustryState; e: Entity; x: IndustryAsk; f: Factory; rng: Rng; say: Say; pnl?: Pnl }
const round = (x: Cents) => Math.max(1_000_000_00, Math.round(x / 1_000_000_00) * 1_000_000_00);
const pay = (h: Here, cost: Cents) => { if (cost > 0) expense(h.e, "fees", cost, h.pnl); };
const out = (f: Factory): Cents => factoryOut(f, f.level);
const mood = (h: Here, x: number) => { h.f.mood = clamp(h.f.mood + x, 0, 1); };
const stop = (h: Here, why: HaltWhy, weeks: number) => { const until = h.s.week + 1 + weeks; if (!h.f.halt || h.f.halt.until < until) h.f.halt = { why, until }; h.say(`🏭 The ${factoryName(h.f).replace(/^./, (x) => x.toLowerCase())} stands still. ${HALT_WORD[why]}: about ${weeks} weeks.`, "bad"); };
const slow = (h: Here, weeks: number) => { h.f.slow = Math.max(h.f.slow ?? 0, h.s.week + 1 + weeks); };
const what = (p: ProductId) => PRODUCTS[p].name.toLowerCase();
/** Who of yours feels it when this factory stops. */
export function countOnIt(s: GameState, p: ProductId): string {
  const a = s.industry!, sites = new Set(a.dues.filter((d) => d.product === p && d.left > 0).map((d) => d.id)).size, shelf = p === "goods" ? Math.round((a.shelf?.dep ?? 0) * 100) : 0, orders = a.orders.filter((o) => o.product === p).length;
  const all = [sites && `${sites} ${sites === 1 ? "site of yours" : "sites of yours"}`, shelf > 1 && `${shelf}% of your shelves`, orders && `${orders} big ${orders === 1 ? "order" : "orders"}`].filter(Boolean);
  return all.length ? `${all.join(" and ")} ${all.length === 1 && sites === 1 && !shelf ? "counts" : "count"} on it` : "Nobody of yours counts on it now";
}
const runs = (s: GameState, a: IndustryState) => a.factories.filter((f) => factorySpeed(s, f) === 1);

const ASKS: Record<IndustryAskKind, { about: (s: GameState, a: IndustryState) => string[]; show: (h: Here) => Dilemma }> = {
  strike: { about: (s, a) => runs(s, a).filter((f) => !f.robots && f.mood < 0.72).map((f) => f.id), show: (h) => {
    const { f } = h, more = round(out(f) * 0.9);
    return { icon: "flag", title: `They stand at the gate in ${CITIES[f.city].name}`, text: `Four thousand people, one drum and a lot of soup. They want better hours and more money. ${countOnIt(h.s, f.product)}.`, quiet: 0, options: [
      { label: "Give them what they ask", sub: "They go in again on Monday, and sing", cost: more, run: () => { pay(h, more); mood(h, 0.18); } },
      { label: "Half of it, and talk", sub: "1 in 2 that they strike for 3 weeks", cost: round(more * 0.45), run: () => { pay(h, round(more * 0.45)); mood(h, 0.05); if (h.rng.chance(0.5)) stop(h, "strike", 3); } },
      { label: "Wait until the soup is gone", sub: "They strike for 4 to 7 weeks, and don't forget it", run: () => { mood(h, -0.12); stop(h, "strike", h.rng.int(4, 7)); } }] };
  } },
  broken: { about: (s, a) => runs(s, a).map((f) => f.id), show: (h) => {
    const { f } = h, cost = round(out(f) * 1.2), word = { stone: "The oven has a crack", goods: "The biggest line stands still", chips: "A grain of dust got in", planes: "The great press is bent" }[f.product];
    return { icon: "gear", title: word, text: `It happened at night, in ${CITIES[f.city].name}. Everybody was looking the other way. ${countOnIt(h.s, f.product)}.`, quiet: 0, options: [
      { label: "Fly in a new part", sub: "It works again in a week", cost, run: () => { pay(h, cost); slow(h, 1); } },
      { label: "Send it by ship", sub: "Half speed for 6 weeks", run: () => { slow(h, 6); h.say(`🔧 The ${factoryName(f).replace(/^./, (x) => x.toLowerCase())} runs at half speed for 6 weeks.`, "neutral"); } },
      { label: "Tape, and hope", sub: "2 in 5 that everything stands still for 7 weeks", run: () => { if (h.rng.chance(0.4)) stop(h, "broken", 7); else h.say("🔧 The tape holds. Nobody dares to touch it.", "good"); } }] };
  } },
  raw: { about: (s, a) => runs(s, a).map((f) => f.id), show: (h) => {
    const { f } = h, cost = round(out(f) * 0.8), text = { stone: "The mine is under water, and it still rains.", goods: "The ships with cotton and flour wait outside the harbour. There are two hundred of them.", chips: "Only one factory in the world makes the glass you need, and it burned down.", planes: "The man who sold you metal sold it to somebody else too." }[f.product];
    return { icon: "truck", title: `Nothing left to make ${what(f.product)} from`, text: `${text} ${countOnIt(h.s, f.product)}.`, quiet: 1, options: [
      { label: "Buy it elsewhere, at any price", sub: "Everything goes on", cost, run: () => pay(h, cost) },
      { label: "Work with half", sub: "Half speed for 5 weeks", run: () => slow(h, 5) },
      { label: "Send everybody home", sub: "It stands still for 3 to 5 weeks. The people like it, for the first days", run: () => { mood(h, 0.04); stop(h, "raw", h.rng.int(3, 5)); } }] };
  } },
  foe: { about: (_, a) => a.factories.filter((f) => f.level > 0 && PRODUCTS[f.product].rivals && !a.foes[f.product]).map((f) => f.id), show: (h) => {
    const { f, a } = h, P = PRODUCTS[f.product], gift = round(out(f) * 2);
    return { icon: "handshake", title: `Your rivals want your ${what(f.product)}`, text: `The big ${P.rivals} stand in line in ${CITIES[f.city].name}, with flowers. They pay well, and they pay today.`, quiet: 2, options: [
      { label: "Sell to them", sub: `${fmtM(gift)} at once and a third more to sell to. They get stronger`, run: () => { a.foes[f.product] = true; payIn(h, gift); h.say(`🤝 ${h.e.name} sells to your rivals from now on.`, "neutral"); } },
      { label: "Only the oldest ones", sub: `${fmtM(gift * 0.3)} for what you don't want any more`, run: () => payIn(h, round(gift * 0.3)) },
      { label: "Never", sub: "They have to wait at somebody else's door", run: () => h.say("🚪 The flowers stay at the gate.", "neutral") }] };
  } },
  batch: { about: (s, a) => runs(s, a).map((f) => f.id), show: (h) => {
    const { f } = h, cost = round(out(f) * 1.1), bad = round(out(f) * 4), text = { stone: "The cement of last month is soft. You can write your name in it.", goods: "The soap turns people a little green.", chips: "They count well. Only not on Tuesdays.", planes: "A wing sings when it is windy. It should not." }[f.product];
    return { icon: "warning", title: "Something is wrong with what you made", text: `${text} It is on its way to customers.`, quiet: 0, options: [
      { label: "Get everything back", sub: "It costs a week of work. People respect it", cost, run: () => { pay(h, cost); mood(h, 0.02); } },
      { label: "Only when somebody complains", sub: `1 in 3 that it costs ${fmtM(bad)}`, run: () => { if (h.rng.chance(0.33)) { pay(h, Math.min(bad, Math.max(0, h.e.ledger.cash))); h.say(`⚠️ They found out. It costs ${h.e.name} ${fmtM(bad)}.`, "bad", industryStory(h.s, "They knew", `${text} ${h.e.name} said nothing, until somebody else did.`, 84)); } } }] };
  } },
  smoke: { about: (s, a) => runs(s, a).filter((f) => f.product !== "chips").map((f) => f.id), show: (h) => {
    const { f } = h, cost = round(paidFor(f) * 0.03);
    return { icon: "cloud", title: `The washing in ${CITIES[f.city].name} is grey`, text: "People hung their sheets out white. They bring them to your office, all of them.", quiet: 0, options: [
      { label: "Build filters", sub: "White sheets, and better air for your people too", cost, run: () => { pay(h, cost); mood(h, 0.06); } },
      { label: "Give everybody a dryer", sub: "It helps for a while. 1 in 4 that the city closes you for 4 weeks", cost: round(cost * 0.2), run: () => { pay(h, round(cost * 0.2)); if (h.rng.chance(0.25)) stop(h, "dirt", 4); } },
      { label: "It is only fog", sub: "1 in 2 that the city closes you for 4 weeks", run: () => { if (h.rng.chance(0.5)) { stop(h, "dirt", 4); } } }] };
  } },
  idea: { about: (_, a) => a.factories.filter((f) => f.level > 0 && (f.plus ?? 0) < 0.2).map((f) => f.id), show: (h) => {
    const { f } = h, cost = round(paidFor(f) * 0.05);
    return { icon: "bulb", title: "Somebody from the night shift has an idea", text: `She drew it on the back of a lunch box. When it works, the factory in ${CITIES[f.city].name} makes more from the same halls.`, quiet: 0, options: [
      { label: "Try it everywhere", sub: "3 in 4 that you make 6% more, for good", cost, run: () => { pay(h, cost); if (h.rng.chance(0.75)) { f.plus = Math.round(((f.plus ?? 0) + 0.06) * 100) / 100; mood(h, 0.04); h.say(`💡 It works: ${CITIES[f.city].name} makes 6% more.`, "good"); } else h.say("💡 It was a good idea. It does not work.", "neutral"); } },
      { label: "Try it on one machine", sub: "1 in 2 that you make 3% more, for good", cost: round(cost * 0.25), run: () => { pay(h, round(cost * 0.25)); if (h.rng.chance(0.5)) { f.plus = Math.round(((f.plus ?? 0) + 0.03) * 100) / 100; h.say(`💡 It works: ${CITIES[f.city].name} makes 3% more.`, "good"); } } },
      { label: "Thank her", sub: "She goes back to work, and keeps the lunch box", run: () => mood(h, -0.03) }] };
  } },
  robots: { about: (_, a) => a.factories.filter((f) => f.level > 1 && !f.robots).map((f) => f.id), show: (h) => {
    const { f } = h, cost = round(paidFor(f) * 0.09);
    return { icon: "chip", title: "Arms that never get tired", text: `Robots can do half of the work in ${CITIES[f.city].name}. They don't drink coffee, which is a shame for your cafés.`, quiet: 1, options: [
      { label: "Bring them in", sub: "5% lower costs and no more strikes. The people strike one last time, for 5 weeks", cost, run: () => { pay(h, cost); f.robots = true; mood(h, -0.2); stop(h, "strike", 5); } },
      { label: "Only for the heavy work", sub: "The people like it", cost: round(cost * 0.25), run: () => { pay(h, round(cost * 0.25)); mood(h, 0.12); } },
      { label: "People make better things", sub: "They hang that sentence on the wall", run: () => mood(h, 0.05) }] };
  } },
  short: { about: (s, a) => a.factories.filter((f) => f.level > 0 && a.prices[f.product].x > 1.18 && factorySpeed(s, f) > 0).map((f) => f.id), show: (h) => {
    const { f, a } = h, P = PRODUCTS[f.product], have = a.stock[f.product] ?? 0, big = Math.round(have * a.prices[f.product].x * 1.25);
    return { icon: "price", title: `Everybody runs after ${what(f.product)}`, text: `Somebody offers a suitcase for whatever is in your store room. ${countOnIt(h.s, f.product)}.`, quiet: 1, options: [
      { label: "Sell the store room", sub: have > 0 ? `${fmtM(big)} today. Your own companies have to wait for the next ones` : "It is empty", off: have <= 0, run: () => { a.stock[f.product] = 0; payIn(h, big); if (a.made[f.product]) { post(h.e, [["inventory", -a.made[f.product]!], ["cogs", a.made[f.product]!]], h.pnl); a.made[f.product] = 0; } } },
      { label: "Your own companies first", sub: `${P.for} go on as planned`, run: () => undefined }] };
  } },
};
const payIn = (h: Here, x: Cents) => { if (x > 0) post(h.e, [["cash", x], ["other_income", -x]], h.pnl); };
const KINDS = Object.keys(ASKS) as IndustryAskKind[];
/** How often each of them comes up, next to the others. */
const OFTEN: Partial<Record<IndustryAskKind, number>> = { strike: 1.4, broken: 1.3, raw: 1.3, foe: 1.6, robots: 0.6, idea: 0.9 };

function here(s: GameState, say: Say, pnl?: Pnl): Here | null {
  const a = s.industry, e = a && s.entities[a.companyId], x = a?.ask, f = x && a!.factories.find((y) => y.id === x.id);
  return a && e && x && f && f.level > 0 ? { s, a, e, x, f, say, pnl, rng: Rng.fromSeed(s.seed, `industryanswer:${x.kind}:${x.week}`) } : null;
}
/** The question of this week, or null. */
export function industryMoment(s: GameState): (Dilemma & { until: number; where: string }) | null { const h = here(s, () => undefined); return h && { ...ASKS[h.x.kind].show(h), until: h.x.until, where: factoryName(h.f) }; }
function settle(a: IndustryState, week: number, rng: Rng): void { delete a.ask; a.nextAsk = week + rng.int(6, 12); }
export function answerIndustry(s: GameState, a: IndustryState, e: Entity, pick: number, say: Say): string | null {
  const h = here(s, say), o = h && ASKS[h.x.kind].show(h).options[pick];
  if (!h || !o) return "This is already settled.";
  if (o.off) return `${o.sub}.`;
  if (o.cost && e.ledger.cash < o.cost) return `This costs ${fmtM(o.cost)}.`;
  o.run(); settle(a, s.week, h.rng);
  return null;
}
/** Once a week: a new question now and then, and the boss who answers when you don't. */
export function runIndustryAsks(s: GameState, a: IndustryState, e: Entity, say: Say, pnl: Pnl): void {
  const rng = Rng.fromSeed(s.seed, `industryasks:${s.week}`);
  if (a.ask) {
    const h = here(s, say, pnl);
    if (!h) settle(a, s.week, rng);
    else if (s.week >= h.x.until) {
      const m = ASKS[h.x.kind].show(h), can = (i: number) => { const o = m.options[i]; return !!o && !o.off && (o.cost ?? 0) <= Math.min(e.ledger.cash, groupMoney(s) * 0.1); }, i = a.boss && can(m.quiet) ? m.quiet : [2, 1, 0].find(can) ?? -1;
      if (i >= 0) { say(`🏭 ${a.boss ? `${a.boss.name} decides` : "Nobody decided"}: ${m.options[i]!.label.toLowerCase()}.`, "neutral"); m.options[i]!.run(); }
      settle(a, s.week, rng);
    }
    return;
  }
  if (s.week < a.nextAsk || !factoriesOf(s).some((f) => f.level > 0)) return;
  const cans = KINDS.flatMap((k) => { const about = ASKS[k].about(s, a); return about.length && a.lastAsk !== k ? [{ k, id: rng.pick(about), w: OFTEN[k] ?? 1 }] : []; }), sum = cans.reduce((x, c) => x + c.w, 0);
  if (!cans.length) { a.nextAsk = s.week + 4; return; }
  let at = rng.range(0, 1) * sum; const x = cans.find((c) => (at -= c.w) <= 0) ?? cans[0]!;
  a.ask = { kind: x.k, week: s.week, until: s.week + WEEKS, id: x.id }; a.lastAsk = x.k;
}
