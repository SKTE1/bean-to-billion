import { perkOf } from "./aiperks";
import { GPU_RENT_WEEK, aiCo, aiWeek, apiShare, bestModel, recentSales, researchCost, weeksToFinish, type AiState, type RivalLab } from "./ai";
import { APP_FEE, appSales } from "./aiapp";
import { isBuilding, kindOf } from "./aiwork";
import { groupCovers, groupMoney } from "./groupCash";
import { expense } from "./ledger";
import type { Dilemma } from "./moments";
import type { Cents } from "./money";
import { Rng } from "./rng";
import { clamp, fmtM } from "./sisters";
import type { Account, Entity, GameState, NewsItem, Story } from "./types";

type Say = (t: string, tone: NewsItem["tone"], story?: Story) => void;
type Pnl = Partial<Record<Account, Cents>>;

/**
 * The race with the other labs. Whoever leads is copied: the labs behind you come with a new model every few months, and the further you are
 * ahead the bigger their steps. Each has its own way, and now and then one of them goes after a part of what you sell. Labs that are ahead of
 * you take it easy, so a young lab can catch up as before.
 */
export type LabStyle = "first" | "cheap" | "work" | "app";
interface LabKind { style: LabStyle; line: string; model: string }
const LABS: Record<string, LabKind> = {
  halcyon: { style: "first", line: "Wants the best model", model: "Dawn" },
  meridian: { style: "cheap", line: "Good, and cheap", model: "Sextant" },
  kestrel: { style: "work", line: "Hunts big clients", model: "Talon" },
  vantage: { style: "app", line: "On every phone", model: "Skyline" },
};
export const labKind = (r: RivalLab): LabKind => LABS[r.id] ?? LABS.kestrel!;

/**
 * For labs that are behind you, or just in front: weeks between two models, what a new one adds by itself, and the part of your lead it takes back.
 * The first is a race you can win by doing more than they do; the second is small, or doing more would never pay.
 */
const PACE: Record<LabStyle, { every: [number, number]; step: [number, number]; chase: number }> = {
  first: { every: [26, 36], step: [3.8, 5.4], chase: 0.35 },
  cheap: { every: [16, 24], step: [1.9, 3.1], chase: 0.13 },
  work: { every: [20, 30], step: [2.4, 3.8], chase: 0.17 },
  app: { every: [20, 30], step: [2.2, 3.6], chase: 0.15 },
};
/** They work hardest against a lab that has a third of the customers, and at half strength against a small one. */
const hunger = (s: GameState) => 0.5 + 0.5 * clamp((apiShare(s) - 0.1) / 0.25, 0, 1);
/** A lab this far in front of you feels safe: a new model once in one or two years. */
const SAFE = 2;
const EASY = { every: [60, 106] as [number, number], step: [1.5, 3.5] as [number, number] };
/** New kinds of chips are there for them too: each one makes their steps bigger. */
const RIVAL_CHIPS = 0.35;
/** Chips from your own factory make their steps bigger; without them they are smaller. */
const FED = 0.3;
/** So long before it comes out the world hears about a new model. */
export const RUMOUR_WEEKS = 12;

const tenth = (x: number) => Math.round(x * 10) / 10;
const near = (r: RivalLab, lead: number) => r.score < lead + SAFE;
const modelNo = (r: RivalLab) => r.n ?? Math.max(1, Math.round((r.score - 48) / 6));
/** The model they sell now, by name. */
export const rivalModel = (r: RivalLab): string => `${labKind(r).model} ${modelNo(r)}`;
/** Weeks until their next model, once people talk about it. */
export function rumour(s: GameState, r: RivalLab): number | null {
  const left = (r.next ?? Infinity) - s.week;
  return left <= RUMOUR_WEEKS ? Math.max(1, left) : null;
}

/** A week in the other labs: they improve a little, and bring out the models they planned. */
export function runRivals(s: GameState, a: AiState, say: Say): void {
  const rng = Rng.fromSeed(s.seed, `airace:${s.week}`), lead = bestModel(s)?.score ?? 0, more = RIVAL_CHIPS * (a.shop?.gen ?? 0), hard = hunger(s), fed = 1 + FED * (s.industry?.fed.chips ?? 0);
  for (const r of a.rivals) {
    const k = labKind(r), hurry = near(r, lead), pace = hurry ? PACE[k.style] : EASY;
    if (r.pull && r.pull.until <= s.week) delete r.pull;
    r.score = tenth(r.score + (rng.chance(0.25) ? 0.1 : 0));
    r.next ??= s.week + rng.int(4, pace.every[1]);
    if (hurry && r.next - s.week > pace.every[1]) r.next = s.week + rng.int(Math.round(pace.every[0] / 2), pace.every[1]);
    if (s.week < r.next) continue;
    const was = r.score, top = Math.max(lead, ...a.rivals.filter((x) => x !== r).map((x) => x.score));
    r.n = modelNo(r) + 1;
    r.score = tenth(was + rng.range(...pace.step) * (hurry ? hard : 1) * fed * (1 - perkOf(a, "secret")) + more + (hurry ? PACE[k.style].chase * Math.max(0, lead - was) : 0));
    r.next = s.week + rng.int(...pace.every);
    const passed = lead > 0 && was <= lead && r.score > lead, best = r.score > top, name = rivalModel(r);
    say(`${r.icon} ${r.name} brings out ${name}: ${r.score.toFixed(1)}${passed ? `. That is better than your ${lead.toFixed(1)}` : lead ? `, against your ${lead.toFixed(1)}` : ""}.`, passed ? "bad" : "neutral", {
      headline: best ? `${name} is the best AI in the world` : passed ? `${name} passes ${bestModel(s)!.name}` : `${r.name} comes closer with ${name}`,
      body: best ? `${r.name} scores ${r.score.toFixed(1)}, more than anybody before.` : `The new model scores ${r.score.toFixed(1)}. The best one stands at ${top.toFixed(1)}.`,
      company: r.name, logo: { icon: r.icon, color: "#8a5a2b" }, tag: "AI", section: "coffee", importance: best ? 82 : passed ? 78 : 58, kind: "other",
    });
    if (passed && best && !a.race && worthAFight(s, a)) a.race = { kind: "first", lab: r.id, week: s.week, until: s.week + RACE_WEEKS };
  }
}

// ───────────────────────── They come for what you sell ─────────────────────────

export interface LabRace { kind: LabStyle; lab: string; week: number; until: number; /** The contracts they are after. */ deals?: string[] }
export const RACE_WEEKS = 4;
/** Below this nobody bothers. */
const FIGHT_SALES: Cents = 5_000_000_00, FIGHT_SHARE = 0.15, FIGHT_USERS = 3_000_000;
const CHEAP_X = 1.9, CHEAP_WEEKS = 26;
export const FREE_WEEKS = 8;
/** What is left of the app's sales while you give it away for a while. */
export const FREE_PART = 0.7;
const worthAFight = (s: GameState, a: AiState) => recentSales(a) >= FIGHT_SALES && apiShare(s) >= FIGHT_SHARE;

const round = (x: Cents) => Math.max(10_000_00, Math.round(x / 10_000_00) * 10_000_00);
const pct = (x: number) => `${Math.round(x * 100)}%`;
const loyal = (s: GameState, r: RivalLab) => clamp(0.6 + ((bestModel(s)?.score ?? 0) - r.score) * 0.03, 0.1, 0.92);
const sought = (a: AiState) => a.deals.filter((d) => d.status === "active" && !isBuilding(d) && !d.pause && d.weeksLeft > 10 && kindOf(d) !== "pilot").sort((x, y) => y.perWeek - x.perWeek).slice(0, 3);

interface Here { s: GameState; a: AiState; e: Entity; r: RivalLab; x: LabRace; rng: Rng; say: Say; pnl?: Pnl }
const pay = (h: Here, cost: Cents) => { if (cost > 0) expense(h.e, "fees", cost, h.pnl); };
const mood = (h: Here, what: string, x: number, weeks: number) => { (h.a.moods ??= []).push({ what, x, until: h.s.week + weeks }); };

const FIGHTS: Record<LabStyle, { can: (s: GameState, a: AiState, x?: LabRace) => boolean; show: (h: Here) => Dilemma }> = {
  first: { can: (s) => !!bestModel(s), show: (h) => {
    const { s, a, r } = h, m = bestModel(s)!, t = a.training, part = t ? 0.35 * Math.max(0, t.gpuWeeks - t.done) : 0, cost = round(part * GPU_RENT_WEEK), sooner = t ? Math.round(weeksToFinish(a) * 0.35) : 0, close = round(recentSales(a) * 0.45);
    return { icon: "trophy", title: `${rivalModel(r)} takes your first place`, text: `It scores ${r.score.toFixed(1)}, and ${m.name} ${m.score.toFixed(1)}. Your customers try it out.`, quiet: 2, options: [
      { label: "Hurry your next model", sub: !t ? "Nothing is training now" : sooner < 1 ? "It is nearly ready already" : `Rent a mountain of chips: ready ${sooner} week${sooner === 1 ? "" : "s"} sooner`, off: sooner < 1, ...(sooner < 1 ? {} : { cost }), run: () => { pay(h, cost); t!.done += part; h.say(`🧪 ${h.e.name} hurries its next model.`, "good"); } },
      { label: "Stay close to your customers", sub: "Help and extras: 5% more customers for 16 weeks", cost: close, run: () => { pay(h, close); mood(h, "Close to your customers", 0.05, 16); } },
      { label: "Let them have their day", sub: "Your next model has to win it back", run: () => undefined }] };
  } },
  cheap: { can: (s) => !!bestModel(s), show: (h) => {
    const { s, a, r } = h, now = aiWeek(s), loss = lossOf(s, a, r, CHEAP_X), cost = round(loss * 5), down = Math.round(now.apiRevenue * 0.08), heard = clamp(0.4 + (bestModel(s)!.score - r.score) * 0.03, 0.3, 0.85);
    return { icon: "price", title: `${r.name} halves its price`, text: `${rivalModel(r)} scores ${r.score.toFixed(1)}. Not as good as yours, but half the price for half a year.`, quiet: 2, options: [
      { label: "Lower yours too", sub: `They win nobody. It costs you about ${fmtM(down)} a week for ${CHEAP_WEEKS} weeks`, run: () => { mood(h, "Lower prices", -0.08, CHEAP_WEEKS); h.say(`💸 ${h.e.name} lowers its prices too.`, "neutral"); } },
      { label: "Show why yours is better", sub: `${pct(heard)} that hardly anybody leaves`, cost, run: () => { pay(h, cost); const ok = h.rng.chance(heard); r.pull = { x: ok ? 1.15 : CHEAP_X, until: s.week + CHEAP_WEEKS }; h.say(ok ? `📣 People see why ${h.e.name} costs more.` : `📣 Nobody listens: ${r.name} is just cheaper.`, ok ? "good" : "bad"); } },
      { label: "Keep your price", sub: `About ${fmtM(loss)} a week goes to them, for ${CHEAP_WEEKS} weeks`, run: () => { r.pull = { x: CHEAP_X, until: s.week + CHEAP_WEEKS }; h.say(`💸 Customers go to ${r.name}, for the price.`, "bad"); } }] };
  } },
  work: { can: (_s, a, x) => (x ? a.deals.some((d) => x.deals!.includes(d.id) && d.status === "active") : sought(a).length >= 2), show: (h) => {
    const { s, a, r, x } = h, all = a.deals.filter((d) => x.deals!.includes(d.id) && d.status === "active"), week = all.reduce((t, d) => t + d.perWeek, 0), cost = round(week * 1.5), stay = loyal(s, r);
    const ask = (p: number) => { const gone = all.filter(() => !h.rng.chance(p)); for (const d of gone) d.status = "done"; h.say(gone.length ? `👋 ${gone.map((d) => d.client).join(" and ")} ${gone.length === 1 ? "goes" : "go"} to ${r.name}.` : `🤝 All of them stay with ${h.e.name}.`, gone.length ? "bad" : "good"); };
    return { icon: "handshake", title: `${r.name} visits your clients`, text: `They sit at the table with ${names(all.map((d) => d.client))}. Together these pay you ${fmtM(week)} a week.`, quiet: 2, options: [
      { label: "Five percent off for all of them", sub: `They stay, for ${fmtM(week * 0.95)} a week together`, run: () => { for (const d of all) { d.perWeek = Math.round((d.perWeek * 0.95) / 1_000_00) * 1_000_00; if (d.base) d.base = Math.round(d.base * 0.95); } h.say(`🤝 ${names(all.map((d) => d.client))} stay, for five percent less.`, "neutral"); } },
      { label: "Send your best people", sub: "Nearly sure that all of them stay, at the old price", cost, run: () => { pay(h, cost); ask(0.97); } },
      { label: "Trust your model", sub: `${pct(stay)} that a client stays`, run: () => ask(stay) }] };
  } },
  app: { can: (_s, a) => !!a.app && !a.app.ready && a.app.users >= FIGHT_USERS, show: (h) => {
    const { a, r } = h, p = a.app!, sales = appSales(p.users, p.price), cost = round(sales * 1.5);
    return { icon: "phone", title: `${r.name} gives its app away`, text: `Everything in it is free for everybody. ${p.name} has ${people(p.users)} people, and they look around.`, quiet: 2, options: [
      { label: "Make yours free for a while", sub: `Nobody leaves. ${FREE_WEEKS} weeks with ${pct(1 - FREE_PART)} less: ${fmtM(round(sales * (1 - FREE_PART) * FREE_WEEKS * (1 - APP_FEE)))} in all`, run: () => { p.free = h.s.week + FREE_WEEKS; h.say(`📱 ${p.name} is free for ${FREE_WEEKS} weeks.`, "neutral"); } },
      { label: "Be everywhere", sub: "Adverts and gifts: only 1 in 20 leaves", cost, run: () => { pay(h, cost); p.users = Math.round(p.users * 0.95); } },
      { label: "Wait and see", sub: "3 in 10 people leave", run: () => { p.users = Math.round(p.users * 0.7); h.say(`📱 ${people(p.users * (3 / 7))} people leave ${p.name} for ${r.name}.`, "bad"); } }] };
  } },
};
const names = (x: string[]) => (x.length < 2 ? x.join("") : `${x.slice(0, -1).join(", ")} and ${x.at(-1)}`);
const people = (x: number) => (x >= 1e9 ? `${(x / 1e9).toFixed(1)} billion` : `${Math.round(x / 1e6)} million`);
/** What you would sell less a week if this lab pulled so much harder. */
function lossOf(s: GameState, a: AiState, r: RivalLab, x: number): Cents {
  const now = aiWeek(s), was = r.pull;
  r.pull = { x, until: s.week + 1 };
  const then = aiWeek(s);
  if (was) r.pull = was; else delete r.pull;
  return Math.max(0, now.apiRevenue - Math.min(then.demand, a.models.length ? now.capacity : 0));
}

function here(s: GameState, say: Say, pnl?: Pnl): Here | null {
  const a = s.ai, e = aiCo(s), x = a?.race, r = x && a!.rivals.find((y) => y.id === x.lab);
  return a && e && x && r ? { s, a, e, r, x, say, pnl, rng: Rng.fromSeed(s.seed, `racesays:${x.kind}:${x.week}`) } : null;
}
/** Who has the customers of the world: every lab, and you when your model is good enough to sell. */
export function labShares(s: GameState): { id: string | null; share: number }[] {
  const a = s.ai!, mine = apiShare(s), w = (r: RivalLab) => Math.exp((r.score - a.rivals[0]!.score) / 7) * (r.pull?.x ?? 1), all = a.rivals.reduce((t, r) => t + w(r), 0);
  return [...(mine ? [{ id: null, share: mine }] : []), ...a.rivals.map((r) => ({ id: r.id, share: ((1 - mine) * w(r)) / all }))];
}

/** What another lab does to you now, and your answers; or null. */
export function raceMoment(s: GameState): (Dilemma & { until: number; lab: RivalLab }) | null {
  const h = here(s, () => undefined);
  return h && FIGHTS[h.x.kind].can(s, h.a, h.x) ? { ...FIGHTS[h.x.kind].show(h), until: h.x.until, lab: h.r } : null;
}
function settle(a: AiState, week: number, rng: Rng): void { if (a.race) a.lastRace = a.race.kind; delete a.race; a.nextRace = week + rng.int(14, 24); a.deals = a.deals.filter((d) => d.status !== "done").concat(a.deals.filter((d) => d.status === "done").slice(-4)); }
export function answerRace(s: GameState, pick: number, say: Say): string | null {
  const h = here(s, say), o = h && FIGHTS[h.x.kind].can(s, h.a, h.x) ? FIGHTS[h.x.kind].show(h).options[pick] : null;
  if (!h || !o) return "This is already settled.";
  if (o.off) return `${o.sub}.`;
  if (o.cost && h.e.ledger.cash < o.cost) return `This costs ${fmtM(o.cost)}.`;
  o.run(); settle(h.a, s.week, h.rng);
  return null;
}
/** Once a week: somebody goes after your customers now and then. Nobody answers for you: say nothing, and it happens. */
export function runRace(s: GameState, a: AiState, e: Entity, say: Say, pnl: Pnl): void {
  const rng = Rng.fromSeed(s.seed, `airaces:${s.week}`);
  if (a.race) {
    const h = here(s, say, pnl);
    if (!h || !FIGHTS[h.x.kind].can(s, a, h.x)) settle(a, s.week, rng);
    else if (s.week >= h.x.until) { const m = FIGHTS[h.x.kind].show(h); m.options[m.quiet]!.run(); settle(a, s.week, h.rng); }
    return;
  }
  if (!worthAFight(s, a)) return;
  a.nextRace ??= s.week + rng.int(4, 12);
  if (s.week < a.nextRace || a.ask) return;
  const open = a.rivals.filter((r) => { const k = labKind(r).style; return k !== "first" && k !== a.lastRace && !r.pull && r.score > (bestModel(s)?.score ?? 0) - 25 && FIGHTS[k].can(s, a); });
  if (!open.length) { a.nextRace = s.week + 4; return; }
  const r = rng.pick(open), kind = labKind(r).style;
  a.race = { kind, lab: r.id, week: s.week, until: s.week + RACE_WEEKS, ...(kind === "work" ? { deals: sought(a).map((d) => d.id) } : {}) };
  const m = raceMoment(s)!;
  say(`⚔️ ${m.title}: what does ${e.name} do?`, "bad");
}

// ───────────────────────── Money for research ─────────────────────────

export type ExtraResearch = "some" | "much" | "most";
/** Universities and small labs that work for you: part of your sales, and the ideas that come on top of those of your own team. */
export const EXTRA: Record<ExtraResearch, { label: string; part: number; x: number }> = { some: { label: "Some", part: 0.025, x: 0.25 }, much: { label: "A lot", part: 0.06, x: 0.6 }, most: { label: "All out", part: 0.12, x: 1 } };
export const EXTRA_IDS = Object.keys(EXTRA) as ExtraResearch[];
export const extraFactor = (a: AiState): number => 1 + (a.extra ? EXTRA[a.extra].x : 0);
/** What it costs a week: a part of the sales, and at least as much as your own people would ask for those ideas, twice. */
export const extraCost = (a: AiState, id = a.extra): Cents => (id ? Math.round(Math.max(EXTRA[id].part * recentSales(a), EXTRA[id].x * 2 * researchCost(a)) / 10_000_00) * 10_000_00 : 0);
/** Pays for a week of it. When the group can't, there is none this week; what you chose stays, and goes on as soon as there is money. */
export function payExtra(s: GameState, a: AiState, e: Entity, pnl: Pnl, say: Say): Cents {
  const cost = extraCost(a);
  if (!cost) return 0;
  if (!groupCovers(s, e, cost) || groupMoney(s) < cost) { if (a.extraMissed !== s.week - 1) say(`🔬 There is no money for research outside ${e.name} this week. It goes on as soon as there is.`, "bad"); a.extraMissed = s.week; return 0; }
  expense(e, "fees", cost, pnl);
  return cost;
}
