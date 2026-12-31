import { ceoChoices, labels } from "./labels";
import { careChoices, careOf } from "./upkeep";
import { mulRate, type Cents } from "./money";
import type { Decision, Entity, GameState, GroupSector } from "./types";
import { REFINANCE_FEE } from "./finance";
import { weeklyFixedCosts } from "./execDuties";
import { diningWeeklyCosts, fundDining } from "./restaurant";
import { siteLoan, worksPerWeek } from "./buildPay";
import { fundProperty, propertyWeeklyCosts, securedDebt } from "./property";
import { fundHotels, hotelWeeklyCosts } from "./hotel";
import { aiWeeklyCosts, fundAi } from "./ai";
import { packageTotal } from "./brokers";
import { FIND_WEEKS, fundSister, type Boss } from "./sisters";
import { storeBosses, storeCo } from "./stores";
import { chairChoices, sportCo } from "./clubs";
import { airBosses, airCo } from "./air";
import { energyBosses, energyCo } from "./energy";
import { industryBosses, industryCo } from "./industry";
import { megaBill, megaBosses, megaCo } from "./mega";
import { buyoutPrice } from "./ownership";
import { launchQuote } from "./funds";
import { buyBackQuote, buyRestQuote } from "./ipo";

/**
 * One purse for the whole group. Every company keeps its own books, but what the top bar shows (`groupMoney`) is what you
 * can spend, on every page and for every company: a purchase takes what its company has and the rest comes from the others.
 * Never more than that: no purchase borrows by itself. Who wants to spend more takes a loan or draws credit at the bank first.
 * Pages must use `groupMoney`, never the cash of one company, to say what is affordable.
 */
/** What must be on the balance to start a company. It stays yours: the new company pays from the same balance. */
export const START_NEED: Record<GroupSector, Cents> = { dining: 250_000_00, property: 1_000_000_00, hotels: 5_000_000_00, ai: 20_000_000_00, stores: 4_000_000_00, sports: 20_000_000_00, air: 150_000_000_00, energy: 80_000_000_00, mega: 0, industry: 0 };

type Sub = { id: string; fund: (s: GameState, amount: Cents) => string | null };

const subs = (s: GameState): Sub[] => [
  s.dining && { id: s.dining.companyId, fund: fundDining },
  s.property && { id: s.property.companyId, fund: fundProperty },
  s.hotelGroup && { id: s.hotelGroup.companyId, fund: fundHotels },
  s.ai && { id: s.ai.companyId, fund: fundAi },
  s.storeGroup && { id: s.storeGroup.companyId, fund: (x: GameState, amount: Cents) => fundSister(x, storeCo(x), amount) },
  s.sportGroup && { id: s.sportGroup.companyId, fund: (x: GameState, amount: Cents) => fundSister(x, sportCo(x), amount) },
  s.air && { id: s.air.companyId, fund: (x: GameState, amount: Cents) => fundSister(x, airCo(x), amount) },
  s.energy && { id: s.energy.companyId, fund: (x: GameState, amount: Cents) => fundSister(x, energyCo(x), amount) },
  s.mega && { id: s.mega.companyId, fund: (x: GameState, amount: Cents) => fundSister(x, megaCo(x), amount) },
  s.industry && { id: s.industry.companyId, fund: (x: GameState, amount: Cents) => fundSister(x, industryCo(x), amount) },
].filter(Boolean) as Sub[];

const spare = (e: Entity | undefined) => (e && !e.bankrupt ? Math.max(0, e.ledger.cash) : 0);

/** The companies that share one purse: the coffee company first, then everything it owns. */
export const pursesOf = (s: GameState): Entity[] =>
  [s.mainCompanyId, ...subs(s).map((x) => x.id)].flatMap((id) => { const e = s.entities[id]; return e && !e.bankrupt ? [e] : []; });

/** All cash of the group: the number in the top bar, and what you can spend. */
export const groupMoney = (s: GameState): Cents => pursesOf(s).reduce((a, e) => a + e.ledger.cash, 0);

const tooLittle = (s: GameState) => `You have only $${Math.round(Math.max(0, groupMoney(s)) / 100).toLocaleString("en-US")}. Borrow at the bank first, or choose something cheaper.`;

/**
 * Makes sure `payerId` holds at least `amount` in cash, moving money in from the rest of the
 * group if needed. Returns an error (and moves nothing) when the group can't cover it.
 */
export function raiseCash(s: GameState, payerId: string, amount: Cents): string | null {
  const payer = s.entities[payerId];
  if (!payer) return "Company not found.";
  if (payer.ledger.cash >= amount) return null;
  if (groupMoney(s) < amount) return tooLittle(s);
  moveIn(s, payer, amount);
  return payer.ledger.cash >= amount ? null : tooLittle(s);
}

/** For a price with a small margin on top: with the margin when there is money for it, else without. */
export const raiseAbout = (s: GameState, payerId: string, amount: Cents, margin: Cents): string | null =>
  raiseCash(s, payerId, amount + margin) && raiseCash(s, payerId, amount);

/** Letting go of something must stay possible without money: that is how you get out of trouble. Events check their own price. */
const WAY_OUT = /^(fire|close|leave|resolveEvent)/;

/** What went wrong when these decisions spent more than the group had, or null. */
export function overspent(before: GameState, after: GameState, ds: Decision[]): string | null {
  const now = groupMoney(after);
  return now < 0 && now < groupMoney(before) && !ds.every((d) => WAY_OUT.test(d.type)) ? tooLittle(before) : null;
}

/** Brings the cash of `payer` as close to `amount` as the other companies can. */
function moveIn(s: GameState, payer: Entity, amount: Cents): void {
  const payerId = payer.id;
  const main = s.entities[s.mainCompanyId]!;
  const mainNeed = payerId === s.mainCompanyId ? amount : amount - payer.ledger.cash;
  // Bring the coffee company up to what it needs, from the other subsidiaries.
  let short = mainNeed - main.ledger.cash;
  for (const x of subs(s)) {
    if (short <= 0) break;
    if (x.id === payerId) continue;
    const take = Math.min(short, spare(s.entities[x.id]));
    if (take > 0 && !x.fund(s, -take)) short -= take;
  }
  if (payerId !== s.mainCompanyId) {
    const need = amount - payer.ledger.cash;
    const sub = subs(s).find((x) => x.id === payerId);
    if (need > 0 && sub) sub.fund(s, need);
  }
}

/** A weekly bill of builders: the company pays, and the rest of the group helps when it falls short. False (and nothing moves) when the group has not got it. */
export function groupCovers(s: GameState, e: Entity, amount: Cents): boolean {
  return !raiseCash(s, e.id, amount);
}

/** What the whole group spends in a normal week: rent, wages, works and loans of every company. */
export const groupWeeklyCosts = (s: GameState): Cents => weeklyFixedCosts(s) + diningWeeklyCosts(s) + propertyWeeklyCosts(s) + hotelWeeklyCosts(s) + (s.ai ? aiWeeklyCosts(s) : 0);

/** Weeks of costs of the whole group that your people always leave on the balance. */
export const SAFE_WEEKS = 4;
export const safeCash = (s: GameState): Cents => groupWeeklyCosts(s) * SAFE_WEEKS;

/** What the group keeps in a normal week, over the last two months (or fewer weeks): what every company earns, less its loans and its builders. */
export function weeklySurplus(s: GameState, weeks = 8): Cents {
  const cos = Object.values(s.entities).filter((e) => e.kind === "company" && !e.bankrupt), lately = (e: Entity) => e.credit?.weekly.slice(-weeks) ?? [];
  // A young company counts from its first week: its costs are there long before its sales.
  return Math.round(cos.reduce((a, e) => a + lately(e).reduce((x, w) => x + w.ebitda, 0) / Math.max(1, lately(e).length) - e.loans.reduce((x, l) => x + l.weeklyPayment, 0), 0) - worksPerWeek(s) - megaBill(s));
}
/**
 * What your people leave on the balance. A group that loses money needs the full weeks of costs. One that keeps money every
 * week pays its bills from its sales, so an eighth of that is plenty: a big group would else have to leave a fortune idle.
 */
export function peopleLeave(s: GameState, weeks = SAFE_WEEKS): Cents {
  const costs = groupWeeklyCosts(s), known = (s.entities[s.mainCompanyId]!.credit?.weekly.length ?? 0) >= 8, healthy = known && costs > 0 ? Math.min(1, Math.max(0, weeklySurplus(s) / (costs * 0.1))) : 0;
  return Math.round(costs * weeks * (1 - 0.875 * healthy));
}
/** Your people spend by themselves only while enough stays on the balance for the bills of the whole group. */
export const mayManagersSpend = (s: GameState, amount: Cents, weeks = SAFE_WEEKS): boolean => groupMoney(s) >= amount + peopleLeave(s, weeks);

/** The same for a real bill: true when they may, and then the money is with the company that pays. */
export const managersPay = (s: GameState, e: Entity, amount: Cents, weeks = 4): boolean => mayManagersSpend(s, amount, weeks) && !raiseCash(s, e.id, amount);

/**
 * Decisions that cost nothing at once, that `priceOf` knows, or that find the money themselves. A new kind of decision
 * does not compile until it stands here or in `buyerOf`, so nobody can forget where its money comes from.
 */
type Unpaid =
  | "acceptInvestment" | "answerRival" | "rivalMove" | "answerBid" | "answerDeal" | "answerPartner" | "answerPoach" | "answerSuit" | "approveProposal" | "bankSite" | "boardVote" | "buyBackOwn" | "buyMonument" | "buyOutInvestor" | "buyPackage" | "buyRest" | "cancelTraining"
  | "askQuarter" | "fillQuarters" | "closeOfficeFloor" | "closeRestaurant" | "declineInvestment" | "dismissProposal" | "drawCredit" | "extendMonument" | "endFundInvesting" | "endPartner" | "fire" | "fireExecutive" | "fireGrowthOfficer" | "fireManager" | "fireResearcher"
  | "buildFactory" | "growFactory" | "sellFactory" | "setIndustry" | "takeOrder" | "leaveOffer" | "fireIndustryBoss"
  | "buildPart" | "pausePart" | "sellMega" | "setFare" | "setLaunch" | "fireMegaBoss"
  | "foundEnergy" | "fixOil" | "fireEnergyBoss" | "stopDrill" | "sellBlock" | "shareFind" | "restField" | "setTap" | "sellPlant"
  | "foundAir" | "sellPlanes" | "closeRoute" | "fireAirBoss" | "bestTickets" | "leaveAuction" | "setAirport" | "sellAirport" | "fixFuel"
  | "foundAi" | "foundDining" | "foundHotels" | "foundProperty" | "foundStores" | "foundSports" | "fireStoreBoss" | "fireChair" | "setCare" | "sellClub" | "sellPlayer" | "setClub" | "setSports" | "setApp" | "stopApp" | "fundAi" | "fundDining" | "fundHotels" | "fundProperty" | "fundSettings" | "goPublic" | "hire" | "hireChef" | "hireGm" | "hireHotelGm" | "hireManager" | "hireResearcher"
  | "moveCredit" | "launchFund" | "pickPerk" | "leaveMonument" | "leaveShelf" | "mergeCompany" | "monumentCafe" | "offerCompany" | "moveHq" | "orderStock" | "partySeen" | "partSeen" | "tipSeen" | "closeShow" | "goFinal" | "setAvatar" | "setSmall" | "crownAnswer" | "crownPlan" | "crownTeam" | "crownLook" | "crownVote" | "crownSeen" | "crownStop" | "crownAgain" | "setLobby" | "askFavour" | "hearingSay" | "letGo" | "crisisPlan" | "closeCrisis" | "spreadCash" | "payMonument" | "refinanceLoan" | "repayCredit" | "repayLoan" | "repayMortgage" | "repaySiteLoan" | "requestBoardItem"
  | "resolveEvent" | "restoreMonument" | "sellBuilding" | "sellChain" | "setChain" | "setLabel" | "dropService" | "closeRegion" | "setStorePlan" | "fireCeo" | "stopLabel" | "setStorePurse" | "setHoard" | "sellPlantation" | "setAi" | "setBeanTier" | "setBoardAutoVote" | "setBoardSelf" | "setBuilding" | "setCmoBudget" | "setCounsel" | "setExecPolicy" | "setFollowTemplate" | "setFounderHours"
  | "setFranchise" | "setHotel" | "setHours" | "setInsurance" | "setListing" | "setMarketing" | "setMenuItem" | "setMonument" | "setPolicy" | "setPrice" | "setRestaurant" | "setStartupsAutoVote" | "setTemplate" | "startTraining" | "takeLoan"
  | "takeMortgage" | "tidyUp" | "tradeShares";

/** Who pays for a decision whose price is worked out while it is carried out. */
function buyerOf(s: GameState, d: Decision): string | undefined {
  switch (d.type) {
    case "openShop": case "upgradeMachine": case "enterCity": case "hireGrowthOfficer": case "hireExecutive": case "rentOfficeFloor":
    case "investStartup": case "startResearch": case "buildRoastery": case "upgradeRoastery": case "buyPlantation": case "restyle": case "refitShop": case "answerCase": case "setTeam": case "bankPerk":
    case "startFranchise": case "helpPartner": case "fillShelf": case "answerState": case "answerCrisis": case "answerProbe": case "settleFine": return s.mainCompanyId;
    case "openRestaurant": return s.dining?.companyId;
    case "buyLand": case "develop": case "buyBuilding": case "buyPremises": case "renovate": return s.property?.companyId;
    case "buyHotel": case "buyHotelLand": case "buildHotel": case "addFacility": return s.hotelGroup?.companyId;
    case "buildDatacenter": case "swapChips": case "clearChips": case "buildPark": case "designChip": case "startApp": case "setPro": case "answerLab": case "answerRace": return s.ai?.companyId;
    case "answerShow": return s.shows?.open?.kind === "call" ? s.shows.open.call.companyId : s.shows?.open?.kind === "ribbon" ? s.shows.open.r.companyId : undefined;
    case "buyClub": case "buildClub": case "signPlayer": case "returnPlayer": case "hireChair": return s.sportGroup?.companyId;
    case "openRoute": case "setRoute": case "addPlanes": case "setAir": case "hireAirBoss": case "answerAir": case "bidAirport": case "growAirport": return s.air?.companyId;
    case "launch": case "hireMegaBoss": case "answerMega": return s.mega?.companyId;
    case "hireIndustryBoss": case "answerIndustry": return s.industry?.companyId;
    case "setEnergy": case "hireEnergyBoss": case "answerEnergy": case "buyBlock": case "studyBlock": case "drill": case "buildField": case "cleanField": case "buildPlant": case "askAtom": return s.energy?.companyId;
    case "buyChain": case "refitChain": case "openStores": case "hireStoreBoss": case "startLabel": case "setFormula": case "openLabel": case "askCity": case "hireCeo": case "answerLabel": case "convertChain": case "answerStores": case "addService": case "openRegion": case "openOut": return s.storeGroup?.companyId;
    case "hireCare": case "fireCare": return (d.of === "hotels" ? s.hotelGroup : s.property)?.companyId;
    default: d.type satisfies Unpaid; return undefined;
  }
}

const found = (s: GameState, e: Entity | null | undefined, list: Boss[], id: string, old: Boss | null | undefined): [string, Cents] | null => { const b = list.find((x) => x.id === id); return e && b ? [e.id, b.salaryWeek * FIND_WEEKS + (old?.salaryWeek ?? 0) * 8] : null; };
/** Payer and price where the price is known beforehand. Some depend on the value of the company, so its books must be the real ones. */
function priceOf(s: GameState, d: Decision): [payer: string, amount: Cents] | null {
  const main = s.entities[s.mainCompanyId]!;
  switch (d.type) {
    case "foundDining": case "foundProperty": case "foundHotels": case "foundAi": return [main.id, d.capital ?? 0];
    // Who runs a part of the group: the search, and what the one before still gets. Known beforehand, so nobody looks richer while they hire.
    case "hireStoreBoss": return found(s, storeCo(s), storeBosses(s), d.bossId, null);
    case "hireAirBoss": return found(s, airCo(s), airBosses(s), d.bossId, null);
    case "hireEnergyBoss": return found(s, energyCo(s), energyBosses(s), d.bossId, null);
    case "hireIndustryBoss": return found(s, industryCo(s), industryBosses(s), d.bossId, null);
    case "hireMegaBoss": return found(s, megaCo(s), megaBosses(s), d.bossId, null);
    case "hireChair": { const c = s.clubs?.[d.clubId]; return c ? found(s, sportCo(s), chairChoices(s, c), d.bossId, null) : null; }
    case "hireCeo": { const l = labels(s).find((x) => x.id === d.labelId); return l ? found(s, storeCo(s), ceoChoices(s, l), d.bossId, l.ceo) : null; }
    case "hireCare": return found(s, s.entities[(d.of === "hotels" ? s.hotelGroup : s.property)?.companyId ?? ""], careChoices(s, d.of), d.bossId, careOf(s, d.of).boss);
    case "tradeShares": return d.trade.side === "buy" ? [main.id, d.trade.amount] : null;
    case "repayLoan": return [main.id, Math.min(d.amount, main.loans.find((l) => l.id === d.loanId)?.balance ?? 0)];
    case "refinanceLoan": return [main.id, mulRate(main.loans.find((l) => l.id === d.loanId)?.balance ?? 0, REFINANCE_FEE)];
    case "repayCredit": return [main.id, Math.min(d.amount, main.creditLine?.drawn ?? 0)];
    case "repaySiteLoan": { const x = siteLoan(s, d.siteId, d.loanId); return x ? [x.e.id, Math.min(d.amount, x.l.balance)] : null; }
    case "repayMortgage": { const e = s.entities[s.property?.companyId ?? ""]; return e ? [e.id, Math.min(d.amount, securedDebt(e))] : null; }
    case "buyOutInvestor": return [main.id, buyoutPrice(s, d.investorId)];
    case "launchFund": return [main.id, launchQuote(s, d.commit).yourCommit];
    case "buyBackOwn": return [main.id, buyBackQuote(s, d.shares).cost];
    case "buyPackage": { const p = s.brokers?.packages.find((x) => x.id === d.packId), id = p && (p.kind === "hotels" ? s.hotelGroup : s.property)?.companyId; return p && id ? [id, packageTotal(p)] : null; }
    case "buyRest": { const c = s.exchange?.companies[d.companyId]; return c ? [main.id, buyRestQuote(s, c).cost] : null; }
    default: return null;
  }
}

/** Carries out a decision with the money of the whole group behind it. */
export function withGroupMoney(s: GameState, d: Decision, run: () => void): void {
  if (pursesOf(s).length < 2) return run();
  const known = priceOf(s, d);
  if (known && known[1] <= groupMoney(s)) { raiseCash(s, ...known); return run(); }
  const id = known?.[0] ?? buyerOf(s, d), buyer = id ? s.entities[id] : undefined;
  const extra = buyer && !buyer.bankrupt ? groupMoney(s) - buyer.ledger.cash : 0;
  if (!buyer || extra <= 0) {
    run();
    // A bill without a price of its own (a settlement, severance): the others help the coffee company pay it.
    const main = s.entities[s.mainCompanyId]!;
    if (!buyer && main.ledger.cash < 0) moveIn(s, main, 0);
    return;
  }
  // It sees all the money of the group while it buys; what it spent above its own cash is then really moved.
  buyer.ledger.cash += extra;
  try { run(); } finally { buyer.ledger.cash -= extra; }
  if (buyer.ledger.cash < 0) moveIn(s, buyer, 0);
}

/** A company below zero is topped up by the others, so nobody goes under while the group has money. Quietly: it is one balance. */
export function settleGroup(s: GameState): void {
  for (const e of pursesOf(s)) {
    if (e.ledger.cash >= 0) continue;
    const before = e.ledger.cash, others = pursesOf(s).reduce((a, x) => a + (x === e ? 0 : spare(x)), 0), help = Math.min(others, -before);
    if (help <= 0) continue;
    moveIn(s, e, before + help);
  }
}
