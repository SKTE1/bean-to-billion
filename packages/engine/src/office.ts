import { cents, type Cents } from "./money";
import { newTeam, teamCost } from "./teams";
import { CITIES } from "./data/cities";
import { STREET_NAMES } from "./data/districts";
import { expense, post } from "./ledger";
import { setHq } from "./owned";
import type { Account, CityId, Department, Entity, GameState, OfficeState } from "./types";

export const FLOOR_M2 = 150;
export const DEPARTMENT_IDS: Department[] = ["finance", "marketing", "hr"];
export const DEPARTMENTS: Record<Department, { label: string; icon: string; perk: string; scope: "company" | "city"; wageMult: number }> = {
  finance: { label: "Finance", icon: "📊", perk: "Full books, cheaper loans and a bigger credit line. One team works for the whole company.", scope: "company", wageMult: 2.4 },
  marketing: { label: "Marketing", icon: "📣", perk: "More guests in the cafés of this city, and their budgets work harder.", scope: "city", wageMult: 2.2 },
  hr: { label: "HR", icon: "👥", perk: "Better rosters save wages in this city. More and better applicants, happier staff.", scope: "city", wageMult: 2.0 },
};

/** The city your head office is in (or where you started, before you rent one). */
export const hqCity = (state: GameState): CityId => state.hqCity ?? state.startCity;
export const officeIn = (state: GameState, city: CityId): OfficeState | undefined => state.offices?.[city];
export const officeCities = (state: GameState): CityId[] => Object.keys(state.offices ?? {}) as CityId[];

/** Does the company have this department — in the given city, or (without a city) anywhere? */
export function hasDept(state: GameState, d: Department, city?: CityId): boolean {
  if (city && DEPARTMENTS[d].scope === "city") return !!officeIn(state, city)?.floors.some((f) => f.dept === d);
  return officeCities(state).some((c) => state.offices[c]!.floors.some((f) => f.dept === d));
}

/** Office rent per floor per week in the business district of a city. */
export function officeFloorRent(state: GameState, city: CityId): Cents {
  const d = Object.values(state.districts).find((x) => x.city === city && x.kind === "business");
  const perM2Month = CITIES[city].retailRentM2Month * 0.55 * (d?.rentMultiplier ?? 1.5);
  return cents((perM2Month * FLOOR_M2 * 12) / 52);
}

/** Weekly salaries (incl. employer charges) of a department in a city: its team, or one specialist if you have none yet. */
export function departmentStaffCost(state: GameState, dept: Department, city: CityId = hqCity(state)): Cents {
  const t = officeIn(state, city)?.floors.find((f) => f.dept === dept)?.team;
  return t ? teamCost(state, dept, city, t.size - t.away, t.pay) : teamCost(state, dept, city);
}

export const floorRent = (state: GameState, city: CityId = hqCity(state)) => officeIn(state, city)?.rentPerFloorWeek ?? officeFloorRent(state, city);
export const floorDeposit = (state: GameState, city: CityId = hqCity(state)) => Math.round((floorRent(state, city) * 52 * 2) / 12);
export const departmentWeeklyCost = (state: GameState, dept: Department, city: CityId = hqCity(state)) => floorRent(state, city) + departmentStaffCost(state, dept, city);

export function rentOfficeFloor(state: GameState, company: Entity, dept: Department, city: CityId, newsFn: (t: string) => void): string | null {
  if (!state.cities.includes(city)) return "Open a café in that city first.";
  if (officeIn(state, city)?.floors.some((f) => f.dept === dept)) return "That department already has a floor here.";
  if (DEPARTMENTS[dept].scope === "company" && hasDept(state, dept)) return `Your ${DEPARTMENTS[dept].label} team already works for the whole company.`;
  const deposit = floorDeposit(state, city);
  if (company.ledger.cash < deposit) return "Not enough cash for the deposit.";
  state.offices ??= {};
  const first = officeCities(state).length === 0;
  if (!state.offices[city]) {
    const streets = STREET_NAMES[city];
    state.offices[city] = { city, address: `${10 + (state.seed % 80)} ${streets[0]}`, rentPerFloorWeek: officeFloorRent(state, city), floors: [] };
  }
  // Your first office becomes the head office.
  if (first) setHq(state, city);
  post(company, [["deposits", deposit], ["cash", -deposit]]);
  state.offices[city]!.floors.push({ dept, since: state.week, team: newTeam(state, dept, city) });
  newsFn(`${DEPARTMENTS[dept].label} moved into a new office floor in ${CITIES[city].name}${first ? " — your head office" : ""}.`);
  return null;
}

export function closeOfficeFloor(state: GameState, company: Entity, dept: Department, city: CityId): string | null {
  const o = officeIn(state, city);
  if (!o?.floors.some((f) => f.dept === dept)) return "No such floor.";
  const deposit = Math.min(company.ledger.deposits, floorDeposit(state, city));
  o.floors = o.floors.filter((f) => f.dept !== dept);
  if (deposit > 0) post(company, [["cash", deposit], ["deposits", -deposit]]);
  if (o.floors.length === 0) {
    delete state.offices[city];
    if (hqCity(state) === city) setHq(state, officeCities(state)[0] ?? state.startCity);
  }
  return null;
}

/** Make another city with an office your head office. */
export function moveHq(state: GameState, city: CityId): string | null {
  if (!officeIn(state, city)) return "Rent an office floor in that city first.";
  setHq(state, city);
  return null;
}

export function payOffice(state: GameState, company: Entity, weekPnl: Partial<Record<Account, Cents>>): void {
  for (const city of officeCities(state)) {
    const o = state.offices[city]!;
    for (const f of o.floors) {
      expense(company, "rent", o.rentPerFloorWeek, weekPnl);
      expense(company, "wages", departmentStaffCost(state, f.dept, city), weekPnl);
    }
  }
}
