import { cents, mulRate, type Cents } from "./money";
import { CITIES } from "./data/cities";
import { STREET_NAMES } from "./data/districts";
import { expense, post } from "./ledger";
import type { Account, Department, Entity, GameState } from "./types";

export const FLOOR_M2 = 150;
export const DEPARTMENT_IDS: Department[] = ["finance", "marketing", "hr"];
export const DEPARTMENTS: Record<Department, { label: string; icon: string; perk: string; wageMult: number }> = {
  finance: { label: "Finance", icon: "📊", perk: "Full books (P&L, balance sheet), −0.5% on new loans, +$10k credit line", wageMult: 2.4 },
  marketing: { label: "Marketing", icon: "📣", perk: "Marketing budgets work 25% harder; manage all budgets in one place", wageMult: 2.2 },
  hr: { label: "HR", icon: "👥", perk: "More and better applicants, happier staff, one overview of your team", wageMult: 2.0 },
};

/** Office rent per floor per week in the business district of the HQ city. */
export function officeFloorRent(state: GameState): Cents {
  const city = state.office?.city ?? state.startCity;
  const d = Object.values(state.districts).find((x) => x.city === city && x.kind === "business");
  const perM2Month = CITIES[city].retailRentM2Month * 0.55 * (d?.rentMultiplier ?? 1.5);
  return cents((perM2Month * FLOOR_M2 * 12) / 52);
}

/** Weekly salary (incl. employer charges) of the department's specialist. */
export function departmentStaffCost(state: GameState, dept: Department): Cents {
  const c = CITIES[state.office?.city ?? state.startCity];
  return mulRate(cents(c.baristaWageHourly * DEPARTMENTS[dept].wageMult * 38), 1 + c.employerPayrollTax);
}

export const floorRent = (state: GameState) => state.office?.rentPerFloorWeek ?? officeFloorRent(state);
export const floorDeposit = (state: GameState) => Math.round((floorRent(state) * 52 * 2) / 12);
export const departmentWeeklyCost = (state: GameState, dept: Department) => floorRent(state) + departmentStaffCost(state, dept);

export function rentOfficeFloor(state: GameState, company: Entity, dept: Department, newsFn: (t: string) => void): string | null {
  if (state.office?.floors.some((f) => f.dept === dept)) return "That department already has a floor.";
  const deposit = floorDeposit(state);
  if (company.ledger.cash < deposit) return "Not enough cash for the deposit.";
  if (!state.office) {
    const city = state.startCity;
    state.office = { city, address: `${10 + (state.seed % 80)} ${STREET_NAMES[city][0]}`, rentPerFloorWeek: officeFloorRent(state), floors: [] };
  }
  post(company, [["deposits", deposit], ["cash", -deposit]]);
  state.office.floors.push({ dept, since: state.week });
  newsFn(`${DEPARTMENTS[dept].label} moved into a new office floor.`);
  return null;
}

export function closeOfficeFloor(state: GameState, company: Entity, dept: Department): string | null {
  if (!state.office?.floors.some((f) => f.dept === dept)) return "No such floor.";
  const deposit = Math.min(company.ledger.deposits, floorDeposit(state));
  state.office.floors = state.office.floors.filter((f) => f.dept !== dept);
  if (deposit > 0) post(company, [["cash", deposit], ["deposits", -deposit]]);
  if (state.office.floors.length === 0) state.office = null;
  return null;
}

export function payOffice(state: GameState, company: Entity, weekPnl: Partial<Record<Account, Cents>>): void {
  if (!state.office) return;
  for (const f of state.office.floors) {
    expense(company, "rent", state.office.rentPerFloorWeek, weekPnl);
    expense(company, "wages", departmentStaffCost(state, f.dept), weekPnl);
  }
}
