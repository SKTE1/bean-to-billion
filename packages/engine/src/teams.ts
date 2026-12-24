import { CITIES } from "./data/cities";
import type { FeatureCtx, Say } from "./features";
import { hotels } from "./hotel";
import { EXEC_INFO } from "./execs";
import { groupMoney } from "./groupCash";
import { expense } from "./ledger";
import { cents, mulRate, type Cents } from "./money";
import { DEPARTMENTS, hqCity, officeCities, officeIn } from "./office";
import { buildings } from "./property";
import { restaurants } from "./restaurant";
import { Rng } from "./rng";
import type { CityId, Department, ExecRole, Executive, GameState } from "./types";

/** Office teams: every department floor has a team whose size and pay you set. */
export type TeamDecision = { type: "setTeam"; city: CityId; dept: Department; size?: number; pay?: number; /** Leave the team to its chief (true) or decide yourself (false). */ chief?: boolean };

export interface OfficeTeam {
  /** Who leads it. The lead never leaves. */
  lead: string;
  size: number;
  /** Pay compared with the market, one of TEAM_PAY. */
  pay: number;
  /** 0..1; grows slowly towards what the pay attracts. */
  skill: number;
  mood: number;
  /** People who left and are being replaced. */
  away: number;
  /** You decide about this team yourself, although there is a chief for it. */
  byHand?: boolean;
}

/** The chief who looks after a team, once you have one. */
export const TEAM_CHIEF: Record<Department, ExecRole> = { finance: "cfo", marketing: "cmo", hr: "chro" };
/** How much a chief of skill 1 lifts what the people of the team can do. */
const COACHING = 0.12;
/** A chief hires only when the group can pay the new salaries for this many weeks. */
const HIRE_WEEKS = 8;

export const TEAM_MAX = 12;
export const TEAM_PAY = [
  { pay: 0.85, label: "Below market" }, { pay: 1, label: "Market" }, { pay: 1.2, label: "Above" }, { pay: 1.4, label: "Top pay" },
] as const;
/** How many cafés (for finance: companies too) one person can look after. */
export const TEAM_LOAD: Record<Department, number> = { finance: 15, marketing: 8, hr: 8 };
/** The lead earns a specialist's salary; everybody else this part of it. */
const HELPER = 0.35;
/** At power 1: more guests in the cafés of the city (marketing), lower wage costs there (HR). */
export const MARKETING_GUESTS = 0.07, ROSTER_SAVING = 0.09;
/** Weeks of pay for everybody you let go. */
export const TEAM_SEVERANCE_WEEKS = 2;

const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
const FIRST = ["Alma", "Ben", "Carla", "Dario", "Elif", "Felix", "Greta", "Hugo", "Ines", "Jonas", "Keiko", "Luca", "Maya", "Noor", "Omar", "Petra", "Rafael", "Sofia", "Tariq", "Vera"];
const LAST = ["Almeida", "Bauer", "Castro", "Dupont", "Engel", "Fischer", "Greco", "Haddad", "Ito", "Janssen", "Keller", "Lopes", "Marin", "Novak", "Okafor", "Palmer", "Reyes", "Sato", "Turner", "Vidal"];

// ───────────────────────── Readings ─────────────────────────

const floorOf = (s: GameState, dept: Department, city: CityId) => officeIn(s, city)?.floors.find((f) => f.dept === dept);
export const teamAt = (s: GameState, dept: Department, city: CityId): OfficeTeam | undefined => floorOf(s, dept, city)?.team;

export const teamChief = (s: GameState, dept: Department): Executive | undefined => s.executives?.[TEAM_CHIEF[dept]];
/** The chief who decides about this team now; undefined = you do. */
export const teamRunBy = (s: GameState, dept: Department, city: CityId): Executive | undefined => (teamAt(s, dept, city)?.byHand ? undefined : teamChief(s, dept));

/** What the team has to look after: cafés of its city, or for finance the whole group. */
export function teamLoad(s: GameState, dept: Department, city: CityId): number {
  if (DEPARTMENTS[dept].scope === "city") return Object.values(s.shops).filter((x) => x.city === city).length;
  return Object.keys(s.shops).length + restaurants(s).length + 2 * hotels(s).length + Math.ceil(buildings(s).length / 2);
}
/** People needed to do all of the work well. */
export const teamNeed = (s: GameState, dept: Department, city: CityId) => Math.max(1, Math.min(TEAM_MAX, Math.ceil(teamLoad(s, dept, city) / TEAM_LOAD[dept])));
/** 1 = just enough work for everybody. */
export const teamBusy = (s: GameState, dept: Department, city: CityId, people: number) => teamLoad(s, dept, city) / TEAM_LOAD[dept] / Math.max(1, people);

export const skillFor = (pay: number) => clamp(0.5 + (pay - 1) * 0.75);
/** What the people of a team can do in the end: the pay attracts them, a good chief teaches them. */
const skillGoal = (s: GameState, dept: Department, pay: number) => clamp(skillFor(pay) + COACHING * (teamChief(s, dept)?.skill ?? 0));
const moodFor = (pay: number, busy: number, people: number) => clamp(0.62 + (pay - 1) * 0.7 - Math.min(0.3, Math.max(0, busy - 1.25) * 0.15) - (people > 1 && busy < 0.35 ? 0.08 : 0));

function powerOf(s: GameState, dept: Department, city: CityId, people: number, skill: number): number {
  const r = people / Math.max(1, teamLoad(s, dept, city) / TEAM_LOAD[dept]);
  const size = r <= 1 ? 0.4 + 0.6 * Math.sqrt(r) : 1 + 0.45 * (1 - Math.exp((1 - r) * 0.7));
  return size * (0.7 + 0.6 * skill);
}

/** How well a department works: 0 = there is none, 1 = one specialist in a small company, up to about 1.7. */
export function teamPower(s: GameState, dept: Department, city?: CityId): number {
  const where = DEPARTMENTS[dept].scope === "city" && city ? [city] : officeCities(s);
  for (const c of where) {
    const f = floorOf(s, dept, c);
    if (f) return f.team ? powerOf(s, dept, c, f.team.size - f.team.away, f.team.skill) : 1;
  }
  return 0;
}

/** Weekly salaries of a team, with employer charges. */
export function teamCost(s: GameState, dept: Department, city: CityId = hqCity(s), people = 1, pay = 1): Cents {
  const c = CITIES[city], specialist = mulRate(cents(c.baristaWageHourly * DEPARTMENTS[dept].wageMult * 38), 1 + c.employerPayrollTax);
  return Math.round(specialist * pay * (1 + HELPER * (people - 1)));
}

/** What a size and a pay would bring once the team has settled in. */
export function teamPlan(s: GameState, dept: Department, city: CityId, size: number, pay: number) {
  const t = teamAt(s, dept, city), busy = teamBusy(s, dept, city, size);
  const gone = t ? Math.max(0, t.size - size) : 0;
  return {
    cost: teamCost(s, dept, city, size, pay), power: powerOf(s, dept, city, size, skillGoal(s, dept, pay)), busy, mood: moodFor(pay, busy, size),
    severance: t && gone ? (teamCost(s, dept, city, t.size, t.pay) - teamCost(s, dept, city, size, t.pay)) * TEAM_SEVERANCE_WEEKS : 0,
  };
}

/** What a department with this power does for you, in words. */
export function deptEffect(dept: Department, power: number): string {
  if (dept === "finance") return `−${(0.5 * power).toFixed(2)}% on new loans, $${Math.round(10 * power)}k more credit line`;
  if (dept === "marketing") return `${(MARKETING_GUESTS * 100 * power).toFixed(1)}% more guests here, budgets work ${Math.round(25 * power)}% harder`;
  return `Wages here −${(ROSTER_SAVING * 100 * power).toFixed(1)}%, mood +${(4 * power).toFixed(0)}%, ${Math.round(3 * power)} more applicants`;
}

/** One line about this week, always true for the numbers of this week. */
export function teamNote(s: GameState, dept: Department, city: CityId): string {
  const t = teamAt(s, dept, city);
  if (!t) return "";
  const busy = teamBusy(s, dept, city, t.size - t.away), shops = Object.values(s.shops).filter((x) => dept === "finance" || x.city === city), n = shops.length;
  const cafes = `${n} café${n === 1 ? "" : "s"}`, pick = <T>(l: T[]) => l[(s.week + city.length + dept.length) % l.length]!;
  if (t.away) return `${t.away === 1 ? "One colleague left" : `${t.away} colleagues left`}. We are looking for someone new.`;
  if (busy > 1.6) return `Too much work: ${cafes} and only ${t.size} of us. Things stay on the pile.`;
  if (busy < 0.35 && t.size > 1) return "A quiet week. There was not enough work for all of us.";
  if (t.mood < 0.5) return "People here talk about what they could earn elsewhere.";
  if (n === 0) return "Ready to start as soon as you open a café.";
  if (dept === "finance") return pick([`Closed the books of ${cafes}.`, "Checked every bill of the week before we paid it.", "Prepared the figures the bank asks for."]);
  if (dept === "marketing") {
    const low = [...shops].sort((a, b) => a.awareness - b.awareness)[0]!;
    return pick([`${low.name.split(" · ").at(-1)} is our least known café, so it got the most posters.`, `Took new photos in ${cafes}.`, "Planned the campaign for next week."]);
  }
  const staff = shops.reduce((a, x) => a + x.staff.length, 0);
  return pick([`Looked after ${staff} people in ${cafes}.`, `Talked to ${s.applicants.filter((a) => a.city === city).length} people who want to work for you.`, "Trained new colleagues behind the bar."]);
}

// ───────────────────────── Changes ─────────────────────────

export function newTeam(s: GameState, dept: Department, city: CityId, size = 1): OfficeTeam {
  const rng = Rng.fromSeed(s.seed, `team:${city}:${dept}`);
  return { lead: `${rng.pick(FIRST)} ${rng.pick(LAST)}`, size, pay: 1, skill: 0.5, mood: 0.62, away: 0, byHand: false };
}

export function applyTeam(s: GameState, d: TeamDecision, say: Say): string | null {
  const t = teamAt(s, d.dept, d.city), me = s.entities[s.mainCompanyId];
  if (!t || !me) return "That department has no floor in this city.";
  if (d.chief !== undefined) {
    if (d.chief && !teamChief(s, d.dept)) return `Hire a ${EXEC_INFO[TEAM_CHIEF[d.dept]].short} first.`;
    t.byHand = !d.chief;
    if (d.size === undefined && d.pay === undefined) return null;
  }
  const size = d.size ?? t.size, pay = d.pay ?? t.pay;
  if (!Number.isInteger(size) || size < 1 || size > TEAM_MAX) return `A floor has room for 1 to ${TEAM_MAX} people.`;
  if (!TEAM_PAY.some((p) => p.pay === pay)) return "Pick one of the pay levels.";
  const { severance } = teamPlan(s, d.dept, d.city, size, pay);
  if (me.ledger.cash < severance) return "Not enough cash to let people go.";
  if (severance > 0) expense(me, "wages", severance);
  if (pay < t.pay) t.mood = clamp(t.mood - 0.12);
  if (size < t.size) t.mood = clamp(t.mood - 0.05);
  // New people know less about your company than the ones who are there.
  if (size > t.size) t.skill = (t.skill * t.size + (skillFor(pay) - 0.08) * (size - t.size)) / size;
  t.away = Math.min(t.away, size - 1);
  t.size = size; t.pay = pay;
  // Whoever changes the team of a chief keeps deciding about it.
  if (d.chief === undefined && teamChief(s, d.dept)) t.byHand = true;
  say(`${DEPARTMENTS[d.dept].icon} ${DEPARTMENTS[d.dept].label} in ${CITIES[d.city].name}: ${size === 1 ? "one person" : `${size} people`}, ${TEAM_PAY.find((p) => p.pay === pay)!.label.toLowerCase()}.`);
  return null;
}

/** What the chief does with the team next week: big enough for the work, never paid below the market. `poor` = wants to, but there is no money. */
export function chiefPlan(s: GameState, dept: Department, city: CityId): { size: number; pay: number; poor: boolean } | null {
  const t = teamAt(s, dept, city), co = s.entities[s.mainCompanyId];
  if (!teamRunBy(s, dept, city) || !t || !co) return null;
  const need = teamNeed(s, dept, city), pay = Math.max(1, t.pay);
  let size = t.size;
  // Two at a time at most, so that they learn the work. Somebody leaves only when the others clearly can do without.
  if (need > size) size = Math.min(need, size + 2);
  else if (need < size && teamBusy(s, dept, city, size - 1) <= 0.85) size -= 1;
  const more = teamCost(s, dept, city, size, pay) - teamCost(s, dept, city, t.size, t.pay);
  return { size, pay, poor: more > 0 && (co.credit?.covenant.status === "breach" || groupMoney(s) < more * HIRE_WEEKS) };
}

function runChief(s: GameState, dept: Department, city: CityId, say: Say): void {
  const e = teamRunBy(s, dept, city), t = teamAt(s, dept, city), plan = chiefPlan(s, dept, city);
  if (!e || !t || !plan || plan.poor || (plan.size === t.size && plan.pay === t.pay)) return;
  const { size, pay } = plan, was = t.size, raise = pay > t.pay;
  if (applyTeam(s, { type: "setTeam", dept, city, size, pay, chief: true }, () => undefined)) return;
  const who = (n: number) => (n === 1 ? "one person" : `${n} people`), info = EXEC_INFO[e.role];
  const did = [size > was && `hired ${who(size - was)} for`, size < was && `let ${who(was - size)} go from`, raise && (size === was ? "raised the pay to market level in" : "")].filter(Boolean)[0];
  say(`${info.icon} ${e.name} (${info.short}) ${did} the ${DEPARTMENTS[dept].label} team in ${CITIES[city].name}. It has ${who(size)} now.`, "neutral");
}

/** Every week skill follows pay, mood follows pay and workload, and unhappy people leave. */
export function runTeams(s: GameState, c: FeatureCtx): void {
  const rng = Rng.fromSeed(s.seed, `teams:${s.week}`);
  for (const city of officeCities(s)) for (const f of officeIn(s, city)!.floors) {
    const t = f.team;
    if (!t) continue;
    runChief(s, f.dept, city, c.say);
    const people = t.size - t.away;
    if (t.away > 0 && rng.chance(0.6)) t.away -= 1;
    t.mood = clamp(t.mood + (moodFor(t.pay, teamBusy(s, f.dept, city, people), people) - t.mood) * 0.2);
    t.skill = clamp(t.skill + (skillGoal(s, f.dept, t.pay) - t.skill) * 0.06);
    let left = 0;
    for (let i = 1; i < people; i++) if (rng.chance(0.004 + Math.max(0, 0.55 - t.mood) * 0.15)) left += 1;
    if (left === 0) continue;
    t.away = Math.min(t.size - 1, t.away + left);
    t.skill = clamp(t.skill - 0.03 * left);
    if (t.mood < 0.55) c.say(`${DEPARTMENTS[f.dept].icon} ${left === 1 ? "Someone" : `${left} people`} left your ${DEPARTMENTS[f.dept].label} team in ${CITIES[city].name}: ${t.pay < 1 ? "the pay is too low" : "too much work"}.`, "bad");
  }
}

/**
 * Older saves had one specialist who could do everything: they get a team that is just big enough for the work.
 * Teams from before the chiefs looked after them: a larger or better paid one than needed was your own choice, so it stays yours.
 */
export function ensureTeams(s: GameState): void {
  for (const city of officeCities(s)) for (const f of officeIn(s, city)!.floors) {
    const need = teamNeed(s, f.dept, city), t = (f.team ??= newTeam(s, f.dept, city, need));
    t.byHand ??= t.size > need || (t.size === need && t.pay > 1);
  }
}
