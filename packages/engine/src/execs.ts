import { cents, mulRate, type Cents } from "./money";
import type { Rng } from "./rng";
import { CITIES } from "./data/cities";
import { expense } from "./ledger";
import { hqCity, officeIn } from "./office";
import type { Account, Entity, ExecCandidate, ExecRole, GameState } from "./types";

export const EXEC_ROLES: ExecRole[] = ["cfo", "coo", "cmo", "chro", "gc"];
export const EXEC_MIN_CAFES = 3;

/**
 * Executives don't give magic percentages: they take daily work off your
 * hands. Their skill decides how well they judge (event answers, pricing,
 * campaigns, who's worth keeping).
 */
export const EXEC_INFO: Record<ExecRole, { title: string; short: string; icon: string; does: string; duties: string[] }> = {
  cfo: {
    title: "Chief Financial Officer", short: "CFO", icon: "💼",
    does: "Runs the company's money so you don't have to.",
    duties: [
      "Pays back the credit line when there is more cash than you want to keep; borrows to keep cash only if you ask for it",
      "Refinances loans when rates drop and pays loans off early with spare cash",
      "Watches the loan covenant and warns you early; holds back spending while it's at risk",
      "Answers money events (landlords, claims, deals) for you",
      "Keeps the finance team at the right size",
    ],
  },
  coo: {
    title: "Chief Operating Officer", short: "COO", icon: "⚙️",
    does: "Keeps every café running smoothly.",
    duties: [
      "Upgrades the espresso machine where queues run out the door (within your quarterly budget)",
      "Fixes stock-outs by tightening the reorder rule",
      "Trims opening hours at cafés that lose money on empty hours",
      "Answers operational events (machines, inspections, complaints)",
    ],
  },
  cmo: {
    title: "Chief Marketing Officer", short: "CMO", icon: "📣",
    does: "Runs marketing, pricing and the menu in every city.",
    duties: [
      "Sets each café's marketing budget from your % of revenue",
      "Prices every café against local rivals and answers price wars",
      "Runs a city campaign when your brand slips or a rival moves in",
      "Keeps the menu seasonal and local (cold brew in summer, sandwiches near offices)",
      "Answers PR events (reviews, awards, partnerships)",
      "Keeps the marketing team of every office at the right size",
    ],
  },
  chro: {
    title: "Chief People Officer", short: "CHRO", icon: "🤝",
    does: "Takes care of everyone who works for you.",
    duties: [
      "Hires baristas wherever cafés are short — headhunts when nobody applies",
      "Replaces managers who quit with someone as good, and staffs every new café with a manager",
      "Answers poaching offers: keeps the good ones, lets the rest go",
      "Raises pay that falls below market and steps in when morale drops",
      "Answers staff events (training, parties, unions, star hires)",
      "Keeps the HR team of every office at the right size",
    ],
  },
  gc: {
    title: "General Counsel", short: "Legal", icon: "⚖️",
    does: "Handles every legal matter so lawsuits never land on your desk.",
    duties: [
      "Answers every lawsuit the week it arrives: settles when that's cheaper than court, fights when the case is weak",
      "Gets better settlements and better odds in court (on top of any law firm you retain)",
      "Keeps the company insured: property and liability for the cafés, directors' cover once you're listed",
      "Answers legal events (customer claims, contracts)",
      "Tells you when it pays to sue someone and raises your chance to win; the choice stays yours, and they send a letter if you forget",
    ],
  },
};

/** Skill of the executive in this role, or 0 if the seat is empty. */
export const execSkill = (s: GameState, role: ExecRole): number => s.executives?.[role]?.skill ?? 0;
export const hasExec = (s: GameState, role: ExecRole): boolean => !!s.executives?.[role];

export function execLocked(s: GameState): string | null {
  if (!officeIn(s, hqCity(s))) return "Executives work from a head office. Rent an office floor first.";
  const cafes = Object.values(s.shops).filter((x) => x.status !== "closed").length;
  if (cafes < EXEC_MIN_CAFES) return `A C-suite only makes sense with ${EXEC_MIN_CAFES}+ cafés (you have ${cafes}).`;
  return null;
}

/** Weekly cost (salary + employer charges) of an executive of this skill in the HQ city. */
export function execSalary(s: GameState, skill: number): Cents {
  const c = CITIES[hqCity(s)];
  return mulRate(cents(c.baristaWageHourly * 40 * (3 + 5 * skill)), 1 + c.employerPayrollTax);
}

const FIRST = ["Charlotte", "Daniel", "Amara", "Kenji", "Sienna", "Mateo", "Ingrid", "Omar", "Beatriz", "Lukas", "Hana", "Gabriel", "Zara", "Nikolai", "Elena", "Samuel"];
const LAST = ["Whitfield", "Duarte", "Okonkwo", "Takeda", "Lindgren", "Varga", "Castellano", "Nakamura", "Brennan", "Al-Masri", "Kowalski", "Fontaine"];
const BIOS: Record<ExecRole, string[]> = {
  cfo: ["Ex-investment banker, ran the books of a 300-store bakery chain.", "Former tax adviser who knows every loophole by name.", "Took a restaurant group through two refinancings."],
  coo: ["Ran logistics for a national grocery chain.", "Built the supply chain of a fast-growing burger brand.", "Lean-operations nerd; cut waste by a third at her last job."],
  cmo: ["Launched a sneaker brand across Europe.", "Ex-agency creative director with three big campaign awards.", "Grew a juice bar into a household name in five years."],
  chro: ["Known for the lowest staff turnover in hospitality.", "Rebuilt the culture of a struggling hotel group.", "Ran hiring for 4,000 store staff at a retail chain."],
  gc: ["Former litigation partner who settled more cases than she lost.", "Ran the legal team of a 2,000-outlet franchise.", "Ex-regulator who knows how the other side thinks."],
};

function makeCandidate(s: GameState, role: ExecRole, rng: Rng): ExecCandidate {
  const skill = Math.round(Math.min(0.97, Math.max(0.3, rng.normal(0.6, 0.17))) * 100) / 100;
  return {
    id: `exec${s.nextId++}`, role, name: `${rng.pick(FIRST)} ${rng.pick(LAST)}`, skill,
    salaryWeek: execSalary(s, skill), bio: rng.pick(BIOS[role]), weeksLeft: rng.int(4, 9),
  };
}

/** Headhunters keep a shortlist of three per open seat once you can hire. */
export function tickExecCandidates(s: GameState, rng: Rng): void {
  s.execCandidates = (s.execCandidates ?? []).filter((c) => (c.weeksLeft -= 1) > 0 && !s.executives[c.role]);
  if (execLocked(s)) return;
  for (const role of EXEC_ROLES) {
    if (s.executives[role]) continue;
    for (let n = s.execCandidates.filter((c) => c.role === role).length; n < 3; n++) s.execCandidates.push(makeCandidate(s, role, rng));
  }
}

export const SIGNING_WEEKS = 4;
export const SEVERANCE_WEEKS = 8;

export function hireExecutive(s: GameState, company: Entity, candidateId: string, weekPnl?: Partial<Record<Account, Cents>>): string | null {
  const locked = execLocked(s);
  if (locked) return locked;
  const c = s.execCandidates.find((x) => x.id === candidateId);
  if (!c) return "That candidate took another job.";
  if (s.executives[c.role]) return `You already have a ${EXEC_INFO[c.role].short}.`;
  const fee = c.salaryWeek * SIGNING_WEEKS;
  if (company.ledger.cash < fee) return "Not enough cash for the signing bonus.";
  expense(company, "wages", fee, weekPnl);
  s.executives[c.role] = { id: c.id, role: c.role, name: c.name, skill: c.skill, salaryWeek: c.salaryWeek, bio: c.bio, hiredWeek: s.week };
  s.execCandidates = s.execCandidates.filter((x) => x.role !== c.role);
  return null;
}

export function fireExecutive(s: GameState, company: Entity, role: ExecRole, weekPnl?: Partial<Record<Account, Cents>>): string | null {
  const e = s.executives[role];
  if (!e) return "That seat is empty.";
  expense(company, "wages", e.salaryWeek * SEVERANCE_WEEKS, weekPnl);
  delete s.executives[role];
  return null;
}

export function payExecutives(s: GameState, company: Entity, weekPnl: Partial<Record<Account, Cents>>): void {
  for (const role of EXEC_ROLES) {
    const e = s.executives?.[role];
    if (e) expense(company, "wages", e.salaryWeek, weekPnl);
  }
}

export const execPayroll = (s: GameState): Cents => EXEC_ROLES.reduce((a, r) => a + (s.executives?.[r]?.salaryWeek ?? 0), 0);
