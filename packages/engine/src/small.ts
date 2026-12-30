import { airMoment } from "./airasks";
import { labMoment } from "./aiasks";
import { adviseCase, casesToAnswer, type CaseAnswer } from "./cases";
import { storeMoment } from "./chainlife";
import { energyMoment } from "./energyasks";
import { groupMoney } from "./groupCash";
import { netWorth } from "./boards";
import { industryMoment } from "./industryasks";
import { askText, labels } from "./labels";
import { megaMoment } from "./megaasks";
import type { Dilemma } from "./moments";
import type { Cents } from "./money";
import { blockName, cleanCost, drillWorth, layerCost } from "./oil";
import type { Decision, GameState } from "./types";

/**
 * A big group asks a lot of small questions. You say what is small, and whoever runs the part it is about answers those the way they
 * always did when you said nothing. What is dearer, what nobody runs, and what others do to you, still comes to your desk.
 */
export interface SmallDone { week: number; who: string; icon: string; /** What it was about, and what they did. */ title: string; how: string; cost?: Cents }
export interface SmallState { /** The most a question may be about. 0 = everything comes to you. */ limit: Cents; /** Also plans of your growth officer. */ plans?: boolean; done: SmallDone[] }
export type SmallDecision = { type: "setSmall"; limit: Cents; plans?: boolean };

/** Something somebody else can answer. `size` is what it is about in money. */
export interface SmallJob { id: string; who: string; icon: string; title: string; how: string; cost: Cents; size: Cents; d: Decision; plan?: boolean }

const HOW: Record<CaseAnswer, string> = { drop: "Let it go", letter: "Sent a letter", proof: "Is looking for proof", sue: "Went to court", accept: "Took their offer", refuse: "Said no to their offer", stop: "Stopped the case" };
/** From this wealth on the choice is there: before that every question is a big one. */
export const SMALL_FROM: Cents = 25_000_000_00;
const STEPS: Cents[] = [10_000_00, 50_000_00, 250_000_00, 1_000_000_00, 5_000_000_00, 25_000_000_00, 100_000_000_00, 500_000_000_00, 2_500_000_000_00];
/** Four limits that fit how rich you are now, from a coin to a serious amount. */
export function smallLimits(s: GameState): Cents[] {
  const W = netWorth(s), i = STEPS.findIndex((x) => x >= W * 5e-6), at = Math.min(STEPS.length - 4, Math.max(0, i < 0 ? STEPS.length : i));
  const list = STEPS.slice(at, at + 4), now = s.small?.limit ?? 0;
  return !now || list.includes(now) ? list : [...list.slice(now < list[0]! ? 0 : 1, now < list[0]! ? 3 : 4), now].sort((a, b) => a - b);
}
export const smallOpen = (s: GameState): boolean => !!s.small?.limit || netWorth(s) >= SMALL_FROM;

/** The answer they give: what they do when you say nothing, or else the cheapest thing that is possible. */
function answer(q: Pick<Dilemma, "options" | "quiet">, limit: Cents): { i: number; how: string; cost: Cents; size: Cents } | null {
  const ok = q.options.map((o, i) => ({ i, how: o.label, cost: o.cost ?? 0, off: !!o.off })).filter((o) => !o.off), size = Math.max(0, ...ok.map((o) => o.cost));
  const best = ok.find((o) => o.i === q.quiet && o.cost <= limit) ?? ok.filter((o) => o.cost <= limit).sort((a, b) => a.cost - b.cost)[0];
  return best ? { ...best, size } : null;
}

/** Every question that has somebody to answer it, big or small. */
export function smallJobs(s: GameState, limit: Cents = s.small?.limit ?? 0): SmallJob[] {
  const out: SmallJob[] = [], gc = s.executives?.gc, add = (id: string, who: string | undefined, icon: string, q: Dilemma | null, d: (pick: number) => Decision) => {
    const a = who && q ? answer(q, limit) : null;
    if (a) out.push({ id, who: who!, icon, title: q!.title, how: a.how, cost: a.cost, size: a.size, d: d(a.i) });
  };
  if (gc) for (const x of casesToAnswer(s)) if (!x.big) { const how = adviseCase(s, x); out.push({ id: `case:${x.id}`, who: gc.name, icon: "⚖️", title: x.title, how: HOW[how], cost: 0, size: x.award, d: { type: "answerCase", caseId: x.id, how } }); }
  // Somebody who may leave you does not decide about that.
  if (s.storeGroup?.scene?.kind !== "headhunt") add("scene", s.storeGroup?.boss?.name, "🛍️", storeMoment(s), (pick) => ({ type: "answerStores", pick }));
  for (const l of labels(s)) if (l.ask && l.ceo) { const q = askText(s, l, l.ask), a = answer({ quiet: q.quiet, options: q.options.map((o) => ({ ...o, run: () => undefined })) }, limit); if (a) out.push({ id: `ask:${l.id}`, who: l.ceo.name, icon: "🛍️", title: `${l.name}: ${q.title}`, how: a.how, cost: a.cost, size: a.size, d: { type: "answerLabel", labelId: l.id, pick: a.i } }); }
  add("air", s.air?.boss?.name, "✈️", airMoment(s), (pick) => ({ type: "answerAir", pick }));
  add("lab", s.ai?.scientist?.name, "🤖", labMoment(s), (pick) => ({ type: "answerLab", pick }));
  add("energy", s.energy?.boss?.name, "⚡", energyMoment(s), (pick) => ({ type: "answerEnergy", pick }));
  add("industry", s.industry?.boss?.name, "🏭", industryMoment(s), (pick) => ({ type: "answerIndustry", pick }));
  add("mega", s.mega?.boss?.name, "🏗️", megaMoment(s), (pick) => ({ type: "answerMega", pick }));
  const oil = s.energy?.boss?.name;
  if (oil) for (const b of s.energy!.blocks) {
    if (b.state === "look") { const size = layerCost(b, b.layer), on = drillWorth(s, b) > 0; out.push({ id: `look:${b.id}`, who: oil, icon: "🛢️", title: `Nothing yet at ${blockName(b)}`, how: on ? "Drills deeper" : "Stopped the drill", cost: on ? size : 0, size, d: on ? { type: "drill", id: b.id } : { type: "stopDrill", id: b.id } }); }
    if (b.state === "empty") out.push({ id: `empty:${b.id}`, who: oil, icon: "🛢️", title: `${blockName(b)} is empty`, how: "Cleaned it up", cost: cleanCost(b), size: cleanCost(b), d: { type: "cleanField", id: b.id } });
  }
  const go = s.growthOfficer?.name;
  // A company or a city of your own is never a small thing.
  if (go) for (const p of s.proposals ?? []) if (p.kind !== "found" && p.kind !== "city") out.push({ id: `prop:${p.id}`, who: go, icon: "🚀", title: p.title ?? "A plan to grow", how: "Did it", cost: p.upfront, size: p.upfront, d: { type: "approveProposal", proposalId: p.id }, plan: true });
  return out;
}

/** What they answer without you now. */
export function smallNow(s: GameState): SmallJob[] {
  const S = s.small, money = groupMoney(s);
  return !S?.limit ? [] : smallJobs(s).filter((j) => j.size <= S.limit && j.cost <= money * 0.1 && (!j.plan || !!S.plans));
}

/** They do it. `run` carries a decision out and says whether that worked. A plan that takes a while comes alone, so the builders can follow. */
export function settleSmall(s: GameState, run: (d: Decision) => boolean): SmallDone[] {
  const did: SmallDone[] = []; let plans = 0;
  for (const j of smallNow(s)) {
    if (j.plan && plans > 0) continue;
    if (!run(j.d)) continue;
    if (j.plan) plans += 1;
    did.push({ week: s.week, who: j.who, icon: j.icon, title: j.title, how: j.how, ...(j.cost ? { cost: j.cost } : {}) });
  }
  if (did.length) s.small!.done = [...did, ...s.small!.done].slice(0, 40);
  return did;
}
export function applySmall(s: GameState, d: SmallDecision): string | null {
  if (!(d.limit >= 0) || (d.limit > 0 && !smallOpen(s))) return "You can't choose this yet.";
  s.small = { limit: Math.round(d.limit), ...(d.plans ?? s.small?.plans ? { plans: true } : {}), done: s.small?.done ?? [] };
  if (d.plans === false) delete s.small.plans;
  return null;
}
