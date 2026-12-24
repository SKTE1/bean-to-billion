import { mulRate, type Cents } from "./money";
import type { Decision, Entity, GameState } from "./types";
import { REFINANCE_FEE, drawCredit } from "./finance";
import { fundDining } from "./restaurant";
import { fundProperty, securedDebt } from "./property";
import { fundHotels } from "./hotel";
import { fundAi } from "./ai";
import { buyoutPrice } from "./ownership";
import { launchQuote } from "./funds";
import { buyRestQuote } from "./ipo";

/**
 * One purse for the whole group. Every company keeps its own books, but what the top bar shows (`groupMoney`) is what you
 * can spend, on every page and for every company: a purchase takes what its company has and the rest comes from the others.
 * Pages must use `groupMoney`, never the cash of one company, to say what is affordable.
 */
type Sub = { id: string; fund: (s: GameState, amount: Cents) => string | null };

const subs = (s: GameState): Sub[] => [
  s.dining && { id: s.dining.companyId, fund: fundDining },
  s.property && { id: s.property.companyId, fund: fundProperty },
  s.hotelGroup && { id: s.hotelGroup.companyId, fund: fundHotels },
  s.ai && { id: s.ai.companyId, fund: fundAi },
].filter(Boolean) as Sub[];

const spare = (e: Entity | undefined) => (e && !e.bankrupt ? Math.max(0, e.ledger.cash) : 0);
const creditRoom = (e: Entity) => (e.creditLine ? Math.max(0, e.creditLine.limit - e.creditLine.drawn) : 0);

/** The companies that share one purse: the coffee company first, then everything it owns. */
export const pursesOf = (s: GameState): Entity[] =>
  [s.mainCompanyId, ...subs(s).map((x) => x.id)].flatMap((id) => { const e = s.entities[id]; return e && !e.bankrupt ? [e] : []; });

/** All cash of the group: the number in the top bar, and what you can spend. */
export const groupMoney = (s: GameState): Cents => pursesOf(s).reduce((a, e) => a + e.ledger.cash, 0);

/** The same plus what is left on the credit line, for purchases that may use it (and say so). */
export function groupSpendable(s: GameState, payerId: string): Cents {
  const main = s.entities[s.mainCompanyId]!;
  const others = subs(s).filter((x) => x.id !== payerId).reduce((a, x) => a + spare(s.entities[x.id]), 0);
  const fromMain = Math.max(0, main.ledger.cash) + others + creditRoom(main);
  if (payerId === s.mainCompanyId) return fromMain;
  return Math.max(0, s.entities[payerId]?.ledger.cash ?? 0) + fromMain;
}

/**
 * Makes sure `payerId` holds at least `amount` in cash, moving money in from the rest of the
 * group if needed. Returns an error (and moves nothing) when the group can't cover it.
 * Without `credit` the credit line stays untouched.
 */
export function raiseCash(s: GameState, payerId: string, amount: Cents, credit = true): string | null {
  const payer = s.entities[payerId];
  if (!payer) return "Company not found.";
  if (payer.ledger.cash >= amount) return null;
  if (credit && groupSpendable(s, payerId) < amount) return `The group can't free up ${Math.round(amount / 100).toLocaleString("en-US")} USD right now.`;
  const main = s.entities[s.mainCompanyId]!;
  const mainNeed = payerId === s.mainCompanyId ? amount : amount - payer.ledger.cash;
  // Bring the coffee company up to what it needs: other subsidiaries first, then the credit line.
  let short = mainNeed - main.ledger.cash;
  for (const x of subs(s)) {
    if (short <= 0) break;
    if (x.id === payerId) continue;
    const take = Math.min(short, spare(s.entities[x.id]));
    if (take > 0 && !x.fund(s, -take)) short -= take;
  }
  if (credit && short > 0 && creditRoom(main) > 0) {
    const before = main.ledger.cash;
    drawCredit(main, Math.min(short, creditRoom(main)));
    short -= main.ledger.cash - before;
  }
  if (payerId !== s.mainCompanyId) {
    const need = amount - payer.ledger.cash;
    const sub = subs(s).find((x) => x.id === payerId);
    if (need > 0 && sub) sub.fund(s, need);
  }
  return payer.ledger.cash >= amount ? null : "Not enough cash in the group.";
}

/** A weekly bill of builders: the company pays, and the rest of the group helps when it falls short. False (and nothing moves) when the group has not got it. */
export function groupCovers(s: GameState, e: Entity, amount: Cents): boolean {
  if (e.ledger.cash >= amount) return true;
  return groupMoney(s) >= amount && !raiseCash(s, e.id, amount, false);
}

/** Who pays for a decision whose price is worked out while it is carried out. */
function buyerOf(s: GameState, d: Decision): string | undefined {
  switch (d.type) {
    case "openShop": case "upgradeMachine": case "enterCity": case "hireGrowthOfficer": case "hireExecutive": case "rentOfficeFloor":
    case "investStartup": case "startResearch": case "buildRoastery": case "upgradeRoastery": case "buyPlantation": case "restyle": case "refitShop": case "answerCase": return s.mainCompanyId;
    case "openRestaurant": return s.dining?.companyId;
    case "buyLand": case "develop": case "buyBuilding": case "buyPremises": case "renovate": return s.property?.companyId;
    case "buyHotelLand": case "buildHotel": case "addFacility": return s.hotelGroup?.companyId;
    case "buildDatacenter": return s.ai?.companyId;
    default: return undefined;
  }
}

/** Payer and price where the price is known beforehand. Some depend on the value of the company, so its books must be the real ones. */
function priceOf(s: GameState, d: Decision): [payer: string, amount: Cents] | null {
  const main = s.entities[s.mainCompanyId]!;
  switch (d.type) {
    case "foundDining": case "foundProperty": case "foundHotels": case "foundAi": return [main.id, d.capital];
    case "tradeShares": return d.trade.side === "buy" ? [main.id, d.trade.amount] : null;
    case "repayLoan": return [main.id, Math.min(d.amount, main.loans.find((l) => l.id === d.loanId)?.balance ?? 0)];
    case "refinanceLoan": return [main.id, mulRate(main.loans.find((l) => l.id === d.loanId)?.balance ?? 0, REFINANCE_FEE)];
    case "repayCredit": return [main.id, Math.min(d.amount, main.creditLine?.drawn ?? 0)];
    case "repayMortgage": { const e = s.entities[s.property?.companyId ?? ""]; return e ? [e.id, Math.min(d.amount, securedDebt(e))] : null; }
    case "buyOutInvestor": return [main.id, buyoutPrice(s, d.investorId)];
    case "launchFund": return [main.id, launchQuote(s, d.commit).yourCommit];
    case "buyRest": { const c = s.exchange?.companies[d.companyId]; return c ? [main.id, buyRestQuote(s, c).cost] : null; }
    default: return null;
  }
}

/** Carries out a decision with the money of the whole group behind it. */
export function withGroupMoney(s: GameState, d: Decision, run: () => void): void {
  if (pursesOf(s).length < 2) return run();
  const known = priceOf(s, d);
  if (known) {
    const [id, amount] = known, e = s.entities[id];
    if (e && amount > e.ledger.cash && amount <= groupMoney(s)) raiseCash(s, id, amount, false);
    return run();
  }
  const id = buyerOf(s, d), buyer = id ? s.entities[id] : undefined;
  const extra = buyer && !buyer.bankrupt ? groupMoney(s) - buyer.ledger.cash : 0;
  if (!buyer || extra <= 0) return run();
  // It sees all the money of the group while it buys; what it spent above its own cash is then really moved.
  buyer.ledger.cash += extra;
  try { run(); } finally { buyer.ledger.cash -= extra; }
  if (buyer.ledger.cash < 0) raiseCash(s, buyer.id, 0, false);
}

/** Week end: a company below zero is topped up by the others, so nobody goes under while the group has money. */
export function settleGroup(s: GameState, say: (text: string) => void): void {
  for (const e of pursesOf(s)) {
    if (e.ledger.cash >= 0) continue;
    const before = e.ledger.cash, others = pursesOf(s).reduce((a, x) => a + (x === e ? 0 : spare(x)), 0), help = Math.min(others, -before);
    if (help <= 0) continue;
    raiseCash(s, e.id, before + help, false);
    if (e.ledger.cash > before) say(`${e.name} was short, so your other companies paid $${Math.round((e.ledger.cash - before) / 100).toLocaleString("en-US")} of its bills.`);
  }
}
