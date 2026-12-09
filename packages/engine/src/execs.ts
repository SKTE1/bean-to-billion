import { cents, mulRate, type Cents } from "./money";
import type { Rng } from "./rng";
import { CITIES } from "./data/cities";
import { expense } from "./ledger";
import { hqCity, officeIn } from "./office";
import type { Account, Entity, ExecCandidate, ExecRole, GameState } from "./types";

export const EXEC_ROLES: ExecRole[] = ["cfo", "coo", "cmo", "chro"];
export const EXEC_MIN_CAFES = 3;

export const EXEC_INFO: Record<ExecRole, { title: string; short: string; icon: string; does: string; effect: (skill: number) => string }> = {
  cfo: {
    title: "Chief Financial Officer", short: "CFO", icon: "💼",
    does: "Runs the money: negotiates with banks and plans taxes.",
    effect: (k) => `−${(cfoRateCut(k) * 100).toFixed(2)}% on loan rates · −${Math.round(cfoTaxCut(k) * 100)}% corporate tax through tax planning`,
  },
  coo: {
    title: "Chief Operating Officer", short: "COO", icon: "⚙️",
    does: "Runs operations in every café: buying, logistics, workflows.",
    effect: (k) => `−${Math.round(cooCostCut(k) * 100)}% on beans, milk, cups and food · +${Math.round(cooCapacity(k) * 100)}% service speed`,
  },
  cmo: {
    title: "Chief Marketing Officer", short: "CMO", icon: "📣",
    does: "Takes over marketing in every city: sets each café's budget and builds the brand.",
    effect: (k) => `Marketing works ${Math.round(cmoMarketing(k) * 100)}% harder · brand grows faster in every city`,
  },
  chro: {
    title: "Chief People Officer", short: "CHRO", icon: "🤝",
    does: "Takes over hiring everywhere: baristas, replacement managers, a manager for each new café.",
    effect: (k) => `Happier staff everywhere · better applicants · rivals poach ${Math.round((1 - chroPoach(k)) * 100)}% less`,
  },
};

// Effects as a function of skill (0..1). Kept modest: a great exec is worth their pay only at scale.
export const cfoRateCut = (k: number) => 0.0025 + 0.005 * k;
export const cfoTaxCut = (k: number) => 0.03 + 0.07 * k;
export const cooCostCut = (k: number) => 0.04 + 0.08 * k;
export const cooCapacity = (k: number) => 0.02 + 0.06 * k;
export const cmoMarketing = (k: number) => 0.15 + 0.25 * k;
export const cmoBrand = (k: number) => 0.04 + 0.08 * k;
export const chroMorale = (k: number) => 0.02 + 0.05 * k;
export const chroPoach = (k: number) => 0.6 - 0.35 * k;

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
