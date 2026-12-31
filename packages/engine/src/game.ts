import { reviewPay } from "./pay";
import { STUCK_LINE } from "./crisisdata";
import { copyState } from "./copy";
import { appChips, applyApp } from "./aiapp";
import { answerDeal } from "./aiwork";
import { answerLab } from "./aiasks";
import { perkPays, pickPerk, runPerks, speedWorks } from "./aiperks";
import { answerRace } from "./airace";
import { airCo, airUpstream, applyAir, runAir } from "./air";
import { applyEnergy, energyCo, energyUpstream, runEnergy } from "./energy";
import { applyIndustry, industryCo, industryUpstream, runIndustry } from "./industry";
import { applyMega, hintMega, megaCo, megaUpstream, runMega } from "./mega";
import { tickOil } from "./world";
import { applyClubs, clubBooks, ensureClubs, myClubs, newClubs, realMoney, withPlayOffs, runClubs, sportCo, sportsUpstream } from "./clubs";
import { applyLabels } from "./labels";
import { applyStores, ensureChains, runStores, storeCo, storesUpstream } from "./stores";
import { buyHotel, buyPackage, tickBrokers } from "./brokers";
import { bankSite, bankTakesAll, repaySiteLoan, speedUpWorks } from "./buildPay";
import { closeMoneyWeek, moneyFromBefore, moneyLog, rememberDeed } from "./moneyLog";
import { cents, mulRate, type Cents } from "./money";
import type { MoneyNote } from "./moneyNotes";
import { valuation } from "./ownership";
import { hqCity } from "./office";
import { buyBackOwn, buyRest, goPublic, mergeIntoGroup, runGroup, runOwnListing } from "./ipo";
import { endInvesting, launchFund, runFunds, setFundSettings } from "./funds";
import { answerCase, runCases } from "./cases";
import { answerSuit, payPremiums, runLegal, setCounsel, setPolicy } from "./legal";
import { recordStats } from "./stats";
import { buyBuilding, buyLand, buyPremises, develop, foundProperty, fundProperty, propertyUpstream, renovate, runProperties, sellBuilding, setBuilding, takeMortgage, repayMortgage } from "./property";
import { answerBid, setOnSale, tickBids } from "./bids";
import { buildPark, clearChips, designChip, swapChips } from "./aichips";
import { type Datacenter, oldAiMarket, repairModel, aiUpstream, applyAiBoost, buildDatacenter, cancelTraining, fillChiefs, fireResearcher, foundAi, fundAi, hireResearcher, runAiLab, setAi, startTraining } from "./ai";
import { applyCare, runCare } from "./upkeep";
import { STARS, addFacility, buildHotel, buyHotelLand, foundHotels, fundHotels, hireHotelGm, hotelsUpstream, runHotels, setHotel } from "./hotel";
import { bankCo, recordRates } from "./banking";
import { fmtM } from "./sisters";
import { digestLines, agendaOf, weekDigest } from "./digest";
import { settleSmall, type SmallDone } from "./small";
import { applyFeature, ensureFeatures, runFeatures } from "./features";
import { taxCut } from "./politics";
import { defaultLook, lookCost } from "./looks";
import { BUILDERS, maxSeats } from "./refit";
export { maxSeats };
import { ensureLots } from "./lots";
import { diningUpstream, closeRestaurant, foundDining, fundDining, hireChef, hireGm, openRestaurant, runRestaurants, setRestaurant } from "./restaurant";
import { Rng, seedState } from "./rng";
import { CITIES } from "./data/cities";
import {
  DECOR, DEPOSIT_MONTHS, FIT_OUT_WEEKS, GRINDER_AND_SMALLWARES, MACHINES, MENU, MENU_IDS, SEAT_COST,
} from "./data/menu";
import { closeYear, emptyLedger, expense, post, preTaxProfitOf, profitOf } from "./ledger";
import { modProduct, tickModifiers } from "./mods";
import { resolveEventNow, resolvePendingEvents, rollEvents } from "./events";
import { newEconomy, tickEconomy } from "./economy";
import { newCredit, testCovenant, updateCredit } from "./credit";
import { startTidy, tickTidy, tidyUp } from "./tidy";
import { askQuarter, dropTooBig, dropWeak, hireGrowthOfficer, refusePlan, payGrowthOfficer, pruneProposals, tickGrowth } from "./growth";
import { groupMoney, overspent, raiseAbout, settleGroup, withGroupMoney } from "./groupCash";
import { answerPoach, tickPoaching } from "./talent";
import { tickGoals, tickParty } from "./goals";
import { openOwned, tickParts } from "./unlock";
import { tickRich } from "./richlist";
import { stageShows } from "./shows";
import { okAvatar } from "./avatar";
import { applyMogul, openBids } from "./moguls";
import { RESEARCH, startResearch, tickResearch } from "./research";
import { acceptInvestment, buyOutInvestor, buyoutPrice, newOwnership, tickInvestors } from "./ownership";
import { boardOf, newBoard, ownPrivate, recordNetWorth, requestItem, runBoards, voteMeeting } from "./boards";
import { investInStartup, keepOldValue, newHub, runStartups, setListing } from "./startups";
import { REP_SHARES, repInvests, repTrades } from "./rep";
import { growExchange, newExchange, runExchange, tradeShares } from "./exchange";
import { addShelfWeek, buildRoastery, growOldRoastery, planRoastery, roastLevel, runRoastery, upgradeRoastery } from "./roastery";
import { ORIGINS, buyPlantation, runFarms, sellPlantation, sortOldBeans, tickFarmMarket } from "./farms";
import { newSupply, tickGreenMarket } from "./supply";
import { DEFAULT_EXEC_POLICY, cfoCovers, runCfo, runChro, runCmo, runCoo } from "./execDuties";
import { bankView } from "./bankView";
import { FOUNDER_MAX_HOURS, chroStaffManagers, founderHoursElsewhere, orderStockNow, runMarketing } from "./duties";
import { EXEC_INFO, fillShortlists, fireExecutive, hireExecutive, payExecutives, tickExecCandidates } from "./execs";
import { openingAwareness, seedChains, tickChains, tickMarket } from "./rivals";
import { createDistricts, ensureSuburbs, makeApplicant, seedLand, seedListings, sizeRentFactor, splitLand, tickApplicants, tickLand, tickListings, tickRivals } from "./market";
import { closeOfficeFloor, moveHq, payOffice, rentOfficeFloor } from "./office";
import { CITIES as CITY_DATA } from "./data/cities";
import { applyManagement, defaultTemplate, hireManager, makeManagerCandidate, managerWeeklyCost, payManager, tickManagerCandidates } from "./managers";
import {
  INSOLVENCY_WEEKS, chargeOverdraft, drawCredit, quarterEnd, updateCreditLine, settleTaxes, repayCredit, repayLoan,
  serviceCreditLine, serviceLoans, takeLoan, refinanceLoan, moveCredit,
} from "./finance";
import {
  refPrice, reorderStock, requiredStaffHours, unitCosts, revalueInventory, simulateShopWeek, staffHours,
} from "./shop";
import {
  SCHEMA_VERSION,
  type Account, type Applicant, type CityId, type Decision, type Entity, type Fitout, type GameState,
  type Listing, type MenuEntry, type MenuItemId, type NewGameOptions, type NewsItem, type ReportLine, type Story,
  type Shop, type WeekReport,
} from "./types";

export const STARTING_CASH = cents(60_000);
export const RNG_STREAMS = ["market", "demand", "staff", "rivals", "events", "economy"] as const;

function makeEntity(id: string, name: string, kind: Entity["kind"], sector: Entity["sector"], hqCity: CityId, owner: string): Entity {
  return {
    id, name, kind, sector, hqCity,
    shareholders: { [owner]: 1_000_000 },
    sharesOutstanding: 1_000_000,
    ledger: emptyLedger(),
    quarterPnl: {},
    taxLossCarryforward: 0,
    loans: [],
    creditLine: null,
    credit: kind === "company" ? newCredit() : undefined,
    weeksInsolvent: 0,
    bankrupt: false,
  };
}

export function newGame(opts: NewGameOptions): GameState {
  const holdingId = "holding";
  const mainCompanyId = "co1";
  const holding = makeEntity(holdingId, `${opts.companyName} Holding`, "holding", "holding", opts.startCity, "player");
  const company = makeEntity(mainCompanyId, opts.companyName, "company", "coffee", opts.startCity, holdingId);
  // The founder puts their savings into the operating company.
  post(company, [["cash", STARTING_CASH], ["equity_capital", -STARTING_CASH]]);

  const state: GameState = {
    schemaVersion: SCHEMA_VERSION,
    seed: opts.seed,
    week: 0,
    startCity: opts.startCity,
    cities: [opts.startCity],
    playerName: opts.playerName,
    ...(okAvatar(opts.avatar) ? { avatar: opts.avatar } : {}),
    companyName: opts.companyName,
    holdingId,
    mainCompanyId,
    entities: { [holdingId]: holding, [mainCompanyId]: company },
    districts: {},
    listings: [],
    landPlots: [],
    offices: {},
    hqCity: opts.startCity,
    executives: {},
    execCandidates: [],
    cmoBudgetPct: 0.04,
    execPolicy: { ...DEFAULT_EXEC_POLICY },
    cmoMemo: { brandPeak: {}, rivalStores: {}, lastCampaign: {} },
    research: { done: {}, current: null },
    supply: newSupply(),
    ownership: newOwnership(),
    boards: {},
    netWorthHistory: [],
    startups: {},
    hub: newHub(0),
    boardResults: [],
    applicants: [],
    managerCandidates: [],
    template: defaultTemplate(),
    shops: {},
    rivalChains: {},
    economy: newEconomy(opts.seed),
    growthOfficer: null,
    proposals: [],
    poachOffers: [],
    goals: {},
    parts: {},
    market: {},
    brand: {},
    news: [],
    modifiers: [],
    pendingEvents: [],
    scheduledEvents: [],
    eventCooldowns: {},
    nextId: 1,
    gameOver: null,
    rng: Object.fromEntries(RNG_STREAMS.map((s) => [s, seedState(opts.seed, s)])),
  };
  const market = new Rng(state.rng.market!);
  state.districts = createDistricts(opts.startCity, market);
  seedListings(state, opts.startCity, market);
  seedLand(state, opts.startCity, market);
  seedChains(state, opts.startCity);
  for (let i = 0; i < 6; i++) state.applicants.push(makeApplicant(state, opts.startCity, market));
  state.rng.market = market.state;
  const staffRng = new Rng(state.rng.staff!);
  for (let i = 0; i < 3; i++) state.managerCandidates.push(makeManagerCandidate(state, opts.startCity, staffRng));
  state.rng.staff = staffRng.state;
  state.exchange = newExchange(state);
  state.news.push({ week: 0, tone: "neutral", text: `${opts.companyName} is founded in ${CITIES[opts.startCity].name} with ${"$60,000"} of savings. Find a location to open your first café.` });
  state.boards[mainCompanyId] = newBoard(mainCompanyId, 0);
  ensureFeatures(state);
  updateCreditLine(state);
  return state;
}

// ───────────────────────── Costs helpers (shared with UI) ─────────────────────────

export function fitoutCost(listing: Pick<Listing, "city" | "sizeM2">, f: Fitout) {
  const c = CITIES[listing.city];
  const ci = c.constructionIndex;
  const interior = cents(listing.sizeM2 * DECOR[f.decor].costPerM2 * ci);
  const seats = cents(f.seats * SEAT_COST * ci);
  const equipment = cents((MACHINES[f.machine].cost + GRINDER_AND_SMALLWARES) * Math.sqrt(ci));
  const style = lookCost(listing.city, f.look);
  return { interior, seats, equipment, style, total: interior + seats + equipment + style };
}

export const depositFor = (rentPerWeek: Cents) => Math.round((rentPerWeek * 52 * DEPOSIT_MONTHS) / 12);

/** Total cash needed to sign a lease and fit out (excluding opening stock). */
export function openingCost(listing: Listing, f: Fitout) {
  const fit = fitoutCost(listing, f);
  const deposit = depositFor(listing.rentPerWeek);
  return { ...fit, deposit, grandTotal: fit.total + deposit };
}

function defaultMenu(city: CityId): Record<MenuItemId, MenuEntry> {
  return Object.fromEntries(
    MENU_IDS.map((id) => [id, { enabled: MENU[id].enabledByDefault, price: Math.round(refPrice(CITIES[city], id) / 10) * 10 }]),
  ) as Record<MenuItemId, MenuEntry>;
}

/** Market-entry cost for a new city: permits, legal set-up, local scouting. */
export const cityEntryCost = (city: CityId): Cents => cents(6000 * CITIES[city].constructionIndex);

/** Creates districts, listings, land and an applicant pool for a city. Deterministic per seed + city. */
export function openCity(state: GameState, city: CityId): void {
  const rng = Rng.fromSeed(state.seed, `city:${city}`);
  Object.assign(state.districts, createDistricts(city, rng));
  seedListings(state, city, rng);
  seedLand(state, city, rng);
  seedChains(state, city);
  for (let i = 0; i < 6; i++) state.applicants.push(makeApplicant(state, city, rng));
  for (let i = 0; i < 3; i++) state.managerCandidates.push(makeManagerCandidate(state, city, rng));
  if (!state.cities.includes(city)) state.cities.push(city);
  ensureSuburbs(state, true);
  ensureChains(state);
  ensureClubs(state);
  ensureLots(state);
}

/** Upgrade older saves in place. */
export function migrateState(s: GameState): GameState {
  const any = s as GameState & { cities?: CityId[] };
  if (s.schemaVersion === 5) {
    any.cities = [...new Set([s.startCity, ...Object.values(s.shops).map((x) => x.city)])];
    s.schemaVersion = 6;
  }
  if (s.schemaVersion === 6) {
    s.managerCandidates = [];
    for (const city of s.cities) {
      const rng = Rng.fromSeed(s.seed, `managers:${city}`);
      for (let i = 0; i < 3; i++) s.managerCandidates.push(makeManagerCandidate(s, city, rng));
    }
    s.template = defaultTemplate();
    for (const shop of Object.values(s.shops)) { shop.manager = null; shop.followTemplate = false; }
    s.schemaVersion = 7;
  }
  if (s.schemaVersion === 7) {
    s.rivalChains = {};
    s.market = {};
    s.brand = {};
    for (const city of s.cities) seedChains(s, city);
    s.schemaVersion = 8;
  }
  if (s.schemaVersion === 8) {
    s.economy = newEconomy(s.seed);
    for (const e of Object.values(s.entities)) {
      if (e.kind !== "company") continue;
      e.credit = newCredit();
      if (e.loans.length) e.credit.covenant.firstBorrowWeek = s.week;
    }
    s.schemaVersion = 9;
  }
  if (s.schemaVersion === 9) {
    s.growthOfficer = null;
    s.proposals = [];
    s.poachOffers = [];
    s.goals = {};
    s.schemaVersion = 10;
  }
  if (s.schemaVersion === 10) {
    const old = (s as GameState & { office?: import("./types").OfficeState | null }).office;
    s.offices = old ? { [old.city]: old } : {};
    s.hqCity = old?.city ?? s.startCity;
    delete (s as GameState & { office?: unknown }).office;
    s.schemaVersion = 11;
  }
  if (s.schemaVersion === 11) {
    s.executives = {};
    s.execCandidates = [];
    s.schemaVersion = 12;
  }
  if (s.schemaVersion === 12) {
    for (const shop of Object.values(s.shops)) shop.policy.reorderAt = 2;
    s.cmoBudgetPct = 0.04;
    s.schemaVersion = 13;
  }
  if (s.schemaVersion === 13) {
    s.execPolicy = { ...DEFAULT_EXEC_POLICY };
    s.cmoMemo = { brandPeak: {}, rivalStores: {}, lastCampaign: {} };
    s.schemaVersion = 14;
  }
  if (s.schemaVersion === 14) {
    s.research = { done: {}, current: null };
    s.supply = newSupply();
    s.schemaVersion = 15;
  }
  if (s.schemaVersion === 15) {
    s.ownership = newOwnership();
    s.schemaVersion = 16;
  }
  if (s.schemaVersion === 16) {
    const o = s.ownership as GameState["ownership"] & { board?: unknown; quarterDividend?: unknown };
    delete o.board; delete o.quarterDividend;
    s.boards = { [s.mainCompanyId]: newBoard(s.mainCompanyId, s.week) };
    s.netWorthHistory = [];
    s.schemaVersion = 17;
  }
  if (s.schemaVersion === 17) {
    for (const e of Object.values(s.entities)) e.ledger.investments ??= 0;
    s.startups = {};
    s.hub = newHub(s.week);
    s.schemaVersion = 18;
  }
  if (s.schemaVersion === 18) {
    s.exchange = newExchange(s);
    s.schemaVersion = 19;
  }
  if (s.schemaVersion === 19) {
    // Investing now runs through the company: move what the holding put in so exits book in one place.
    const h = s.entities[s.holdingId], co = s.entities[s.mainCompanyId];
    const inv = h?.ledger.investments ?? 0;
    if (h && co && inv) {
      // The holding brings its stakes into the company as capital: no cash moves.
      h.ledger.investments -= inv; h.ledger.equity_capital += inv;
      co.ledger.investments += inv; co.ledger.equity_capital -= inv;
    }
    for (const st of Object.values(s.startups ?? {})) if (st.round && !st.round.offered) st.round.offered = [0.05, 0.1];
    s.schemaVersion = 20;
  }
  if (s.schemaVersion === 20) {
    // Store managers were overpaid: bring existing ones to the new pay scale.
    for (const sh of Object.values(s.shops)) {
      const m = sh.manager;
      if (m && !m.star) m.hourlyWage = Math.round(m.hourlyWage * (1.0 + m.skill * 0.3) / (1.1 + m.skill * 0.4));
    }
    s.schemaVersion = 21;
  }
  if (s.schemaVersion === 21) {
    // Rent review: expensive cities were priced too high, and big units now rent for less per m².
    const OLD: Partial<Record<string, number>> = {"dubai":105,"paris":75,"sydney":70,"london":110,"los_angeles":65,"new_york":140};
    const fix = (city: string, m2: number) => (CITIES[city as CityId].retailRentM2Month / (OLD[city] ?? CITIES[city as CityId].retailRentM2Month)) * sizeRentFactor(m2);
    for (const sh of Object.values(s.shops)) sh.rentPerWeek = Math.round(sh.rentPerWeek * fix(sh.city, sh.sizeM2));
    for (const l of s.listings) l.rentPerWeek = Math.round(l.rentPerWeek * fix(l.city, l.sizeM2));
    s.schemaVersion = 22;
  }
  if (s.schemaVersion === 22) {
    // Private companies have no board: investors keep their shares but not a seat.
    for (const inv of s.ownership?.investors ?? []) inv.boardSeat = false;
    const b = s.boards?.[s.mainCompanyId];
    if (b && b.meeting && !b.meeting.special) b.meeting = null;
    s.schemaVersion = 23;
  }
  if (s.schemaVersion === 23) s.schemaVersion = 24;
  if (s.schemaVersion === 24) {
    if (s.funds && Object.keys(s.funds).length) s.fundHouse ??= { city: s.hqCity ?? s.startCity, since: s.week };
    s.schemaVersion = 25;
  }
  if (s.schemaVersion === 25) {
    // Charts start with the last year the bank already kept.
    const co = s.entities[s.mainCompanyId]!;
    const open = Object.values(s.shops).filter((x) => x.status === "open" && x.ownerId === co.id);
    const nw = new Map((s.netWorthHistory ?? []).map((h) => [h.week, h.total]));
    s.stats ??= (co.credit?.weekly ?? []).map((w) => ({ week: w.week, revenue: w.revenue, profit: w.profit ?? 0, cafes: open.length, cities: new Set(open.map((x) => x.city)).size, staff: open.reduce((n, x) => n + x.staff.length, 0), netWorth: nw.get(w.week) ?? 0, cash: co.ledger.cash }));
    s.schemaVersion = 26;
  }
  if (s.schemaVersion === 26) s.schemaVersion = 27;
  if (s.schemaVersion === 27) s.schemaVersion = 28;
  if (s.schemaVersion === 28) s.schemaVersion = 29;
  if (s.schemaVersion === 29) s.schemaVersion = 30;
  if (s.schemaVersion === 30) {
    const old = s as GameState & { aiSold?: { buyer: string; price: Cents; week: number; name: string } };
    if (old.aiSold) { s.sold = [{ kind: "ai", ...old.aiSold }]; delete old.aiSold; }
    const t = (s.ai as (typeof s.ai & { takeover?: { buyer: string; price: Cents; expires: number } | null }) | undefined);
    if (t?.takeover) s.bids = [{ id: "bid0", kind: "ai", buyer: t.takeover.buyer, icon: "💰", price: t.takeover.price, week: s.week, expires: t.takeover.expires }];
    if (t) delete t.takeover;
    s.schemaVersion = 31;
  }
  // From here on every feature fills in its own part.
  if (s.schemaVersion === 31) s.schemaVersion = 32;
  if (s.schemaVersion === 32) { growOldRoastery(s); s.schemaVersion = 33; }
  if (s.schemaVersion === 33) { splitLand(s); s.schemaVersion = 34; }
  if (s.schemaVersion === 34) {
    growExchange(s);
    // The advisor no longer rests for weeks after a plan.
    if (s.growthOfficer) s.growthOfficer.nextProposalWeek = Math.min(s.growthOfficer.nextProposalWeek, s.week);
    s.schemaVersion = 35;
  }
  if (s.schemaVersion === 35) {
    // The world's AI market no longer grows forever; a running lab keeps the market it has.
    if (s.ai) s.aiMarketFloor = oldAiMarket(s.week);
    s.schemaVersion = 36;
  }
  // Franchise, supermarkets, the rich list and new goals start empty; `ensureGoals` counts what is already done.
  if (s.schemaVersion === 36) { addShelfWeek(s); s.schemaVersion = 37; }
  if (s.schemaVersion === 37) { sortOldBeans(s); s.schemaVersion = 38; }
  // Plans for restaurants from before did not count what your own places nearby lose.
  const crowded = s.schemaVersion === 38;
  if (crowded) { s.proposals = (s.proposals ?? []).filter((p) => p.kind !== "restaurant"); s.schemaVersion = 39; }
  // Rents of homes, offices and malls went up; `buildingValue` counts older weeks at the new pace.
  if (s.schemaVersion === 39) {
    if (s.property) s.rentsUpWeek = s.week;
    // Startups only the fund was in vanished after their round, with its money. It gets that money back.
    for (const f of Object.values(s.funds ?? {})) for (const [key, cost] of Object.entries(f.costs)) {
      if (f.phase === "closed" || !key.startsWith("su:") || s.startups?.[key.slice(3)]) continue;
      f.cash += cost; f.invested -= cost; delete f.costs[key];
    }
    s.schemaVersion = 40;
  }
  if (s.schemaVersion === 40) { if (s.hotelGroup) s.hotelsUpWeek = s.week; s.schemaVersion = 41; }
  if (s.schemaVersion === 41) { moneyFromBefore(s); s.schemaVersion = 42; }
  if (s.schemaVersion === 42) { speedUpWorks(s); s.schemaVersion = 43; }
  if (s.schemaVersion === 43) {
    // Datacenters are paid like other buildings, and go up twice as fast too.
    for (const d of (s.ai?.datacenters ?? []) as (Datacenter & { weeksLeft?: number; toPay?: number })[]) {
      if (d.status === "building" && !d.works) { const weeksLeft = Math.max(1, d.weeksLeft ?? 1), toPay = d.toPay ?? 0; d.works = { weeksLeft, toPay, perWeek: Math.ceil(toPay / weeksLeft) }; }
      delete d.weeksLeft; delete d.toPay;
    }
    speedUpWorks(s);
    s.schemaVersion = 44;
  }
  if (s.schemaVersion === 44) { newClubs(s, (text) => { s.news.push({ week: s.week, text, tone: "good" }); }); s.schemaVersion = 45; }
  // Startups became worth less in their later rounds: those from before keep what they were worth.
  if (s.schemaVersion === 45) { for (const st of Object.values(s.startups ?? {})) if (st.status === "active") keepOldValue(st); s.schemaVersion = 46; }
  // A chair runs the whole team or stays out of it: a club where you signed players yourself stays yours.
  if (s.schemaVersion === 46) {
    for (const c of Object.values(s.clubs ?? {})) if (c.since !== undefined && c.chair && c.purse && !c.squad?.some((p) => p.mine)) c.runs = true;
    repairModel(s);
    s.schemaVersion = 47;
  }
  if (s.schemaVersion === 47) { withPlayOffs(s, (text) => { s.news.push({ week: s.week, text, tone: "good" }); }); s.schemaVersion = 48; }
  if (s.schemaVersion === 48) { realMoney(s, (text) => { s.news.push({ week: s.week, text, tone: "good" }); }); s.schemaVersion = 49; }
  // An app with far more chips than its people need simply gets what it needs.
  if (s.schemaVersion === 49) { const p = s.ai?.app; if (p && p.all === undefined && p.chips > appChips(s.ai!) * 1.5) p.all = true; s.schemaVersion = 50; }
  s.boardResults ??= [];
  // On the exchange nobody buys a part privately any more: offers of an older version lapse.
  if (s.ownListing && s.ownership) s.ownership.offers = [];
  ensureChains(s);
  ensureClubs(s);
  ensureFeatures(s);
  openBids(s);
  updateCreditLine(s);
  dropTooBig(s);
  dropWeak(s);
  fillShortlists(s);
  fillChiefs(s);
  if (crowded) startTidy(s);
  return s;
}

/** Builds a new (fitting-out) shop for a listing. Does not book any money. */
export function createShop(state: GameState, listing: Listing, f: Fitout, name: string, ownerId: string): Shop {
  return {
    id: `s${state.nextId++}`, ownerId,
    name: name.trim() || `${state.companyName} · ${listing.address.replace(/^\d+\s+/, "")}`,
    city: listing.city, districtId: listing.districtId, lot: listing.lot, address: listing.address,
    sizeM2: listing.sizeM2, visibility: listing.visibility, rentPerWeek: listing.rentPerWeek,
    status: "fitting_out", weeksUntilOpen: FIT_OUT_WEEKS, openedWeek: null, hoursPerDay: 12,
    machine: f.machine, seats: f.seats, decor: f.decor, beanTier: f.beanTier, look: f.look ?? defaultLook(state, listing),
    menu: defaultMenu(listing.city),
    staff: [],
    // The founder works the bar in their first café.
    founderHours: Object.values(state.shops).some((x) => x.founderHours > 0) ? 0 : 45,
    manager: null,
    followTemplate: false,
    stock: { beansG: 0, milkMl: 0, cups: 0, food: 0 },
    policy: { stockDays: 7, reorderAt: 2, autoFood: true, foodPerDay: 30, autoStaff: true },
    marketingPerWeek: 0,
    capex: fitoutCost(listing, f).total, depreciated: 0,
    awareness: 0, rating: 3.8, reviewCount: 0,
    lastDailyUsage: { beansG: 0, milkMl: 0, cups: 0, food: 0 },
    history: [],
  };
}

// ───────────────────────── Decisions ─────────────────────────

function hireApplicant(state: GameState, shop: Shop, a: Applicant, hoursPerWeek: number) {
  shop.staff.push({
    id: `b${state.nextId++}`,
    name: a.name,
    skill: Math.min(1, Math.round((a.skill + (state.research?.done.barista_academy !== undefined ? 0.08 : 0)) * 100) / 100),
    morale: 0.7,
    hourlyWage: cents(CITIES[shop.city].baristaWageHourly * a.wageAsk * modProduct(state, { id: "", districtId: "", city: shop.city }, "wageLevel")),
    hoursPerWeek,
    weeksEmployed: 0,
  });
  state.applicants = state.applicants.filter((x) => x !== a);
}

/** Default policy: hire the best value applicants until opening hours are covered. */
function autoStaff(state: GameState, shop: Shop, news: (t: string, tone?: NewsItem["tone"]) => void, rng?: Rng) {
  // Hiring is your job — until a manager (or a CHRO) does it for you.
  if (!shop.manager && !state.executives?.chro) return;
  const need = requiredStaffHours(shop);
  let headhunted = 0;
  while (staffHours(shop) < need * 0.95) {
    const pool = state.applicants.filter((a) => a.city === shop.city).sort((a, b) => b.skill / b.wageAsk - a.skill / a.wageAsk);
    let best = pool[0];
    // A CHRO's recruiters don't wait for walk-ins: they find people when the pool runs dry.
    if (!best && state.executives?.chro && rng && headhunted < 8) {
      best = makeApplicant(state, shop.city, rng);
      best.skill = Math.min(1, Math.round((best.skill + 0.03) * 100) / 100);
      state.applicants.push(best);
      headhunted++;
    }
    if (!best) break;
    // Hire for the hours that are missing, not a fixed block.
    const gap = need - staffHours(shop);
    hireApplicant(state, shop, best, Math.min(38, Math.max(12, Math.ceil(gap / 4) * 4)));
    news(`${shop.name} hired ${best.name} (skill ${Math.round(best.skill * 100)}).`);
  }
  // Too many hours for the traffic: the manager trims the rota, priciest hours first (no one is fired).
  let excess = staffHours(shop) - Math.round(need * 1.05);
  if (excess >= 4) {
    for (const b of shop.staff.slice().sort((x, y) => y.hourlyWage / Math.max(0.1, y.skill) - x.hourlyWage / Math.max(0.1, x.skill))) {
      if (excess < 4) break;
      const cut = Math.min(excess, b.hoursPerWeek - 12);
      if (cut < 4) continue;
      b.hoursPerWeek -= cut;
      b.morale = Math.max(0, b.morale - 0.02);
      excess -= cut;
    }
  }
}

const fmt = (c: Cents) => (c / 100).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

function applyDecision(state: GameState, d: Decision, warn: (t: string) => void, news: (t: string, tone?: NewsItem["tone"], story?: Story) => void) {
  withGroupMoney(state, d, () => carryOut(state, d, warn, news));
}

function carryOut(state: GameState, d: Decision, warn: (t: string) => void, news: (t: string, tone?: NewsItem["tone"], story?: Story) => void) {
  const company = state.entities[state.mainCompanyId]!;
  const shopOf = (id: string) => {
    const s = state.shops[id];
    if (!s) warn(`Shop ${id} not found.`);
    return s;
  };
  switch (d.type) {
    case "openShop": {
      const listing = state.listings.find((l) => l.id === d.listingId);
      if (!listing) return warn("That property is no longer available.");
      const f = d.fitout;
      if (f.seats < 0 || f.seats > maxSeats(listing.sizeM2)) return warn(`Seats must be between 0 and ${maxSeats(listing.sizeM2)}.`);
      const cost = openingCost(listing, f);
      if (company.ledger.cash < cost.grandTotal) return warn("Not enough cash to sign the lease and fit out this place.");
      post(company, [["fixed_assets", cost.total], ["deposits", cost.deposit], ["cash", -cost.grandTotal]]);
      const shop = createShop(state, listing, f, d.name, company.id);
      state.shops[shop.id] = shop;
      state.listings = state.listings.filter((l) => l !== listing);
      news(`Lease signed at ${listing.address}. Fit-out takes ${FIT_OUT_WEEKS} weeks.`, "good");
      return;
    }
    case "setPrice": {
      const s = shopOf(d.shopId); if (!s) return;
      const ref = refPrice(CITIES[s.city], d.item);
      if (d.price < ref * 0.2 || d.price > ref * 4) return warn("Price is outside the allowed range.");
      s.menu[d.item].price = Math.round(d.price);
      return;
    }
    case "setMenuItem": { const s = shopOf(d.shopId); if (s) s.menu[d.item].enabled = d.enabled; return; }
    case "setBeanTier": { const s = shopOf(d.shopId); if (s) s.beanTier = d.tier; return; }
    case "setPolicy": {
      const s = shopOf(d.shopId); if (!s) return;
      s.policy = { ...s.policy, ...d.policy };
      s.policy.stockDays = Math.min(21, Math.max(1, s.policy.stockDays));
      s.policy.foodPerDay = Math.min(500, Math.max(0, Math.round(s.policy.foodPerDay)));
      return;
    }
    case "setHours": { const s = shopOf(d.shopId); if (s) s.hoursPerDay = Math.min(18, Math.max(6, Math.round(d.hoursPerDay))); return; }
    case "setMarketing": { const s = shopOf(d.shopId); if (s) s.marketingPerWeek = Math.max(0, Math.round(d.perWeek)); return; }
    case "hire": {
      const s = shopOf(d.shopId); if (!s) return;
      const a = state.applicants.find((x) => x.id === d.applicantId && x.city === s.city);
      if (!a) return warn("That applicant already found another job.");
      hireApplicant(state, s, a, Math.min(40, Math.max(8, d.hoursPerWeek)));
      return;
    }
    case "fire": {
      const s = shopOf(d.shopId); if (!s) return;
      const b = s.staff.find((x) => x.id === d.baristaId);
      if (!b) return warn("Barista not found.");
      s.staff = s.staff.filter((x) => x !== b);
      // Hired by mistake: who did not start yet gets nothing, and nobody minds.
      if (b.weeksEmployed === 0) return;
      const severance = mulRate(b.hoursPerWeek * b.hourlyWage * 2, 1 + CITIES[s.city].employerPayrollTax);
      expense(company, "wages", severance);
      for (const o of s.staff) o.morale = Math.max(0, o.morale - 0.05);
      return;
    }
    case "setFounderHours": {
      const s = shopOf(d.shopId); if (!s) return;
      const free = FOUNDER_MAX_HOURS - founderHoursElsewhere(state, s.id);
      s.founderHours = Math.min(free, Math.max(0, Math.round(d.hours)));
      if (d.hours > free) warn(`You only have ${free} hours left this week (max ${FOUNDER_MAX_HOURS} in total).`);
      return;
    }
    case "upgradeMachine": {
      const s = shopOf(d.shopId); if (!s) return;
      if (!MACHINES[d.tier]) return warn("Nobody sells that machine.");
      if (d.tier === s.machine) return warn("That machine is already there.");
      const cost = cents(MACHINES[d.tier].cost * Math.sqrt(CITIES[s.city].constructionIndex));
      if (company.ledger.cash < cost) return warn("Not enough cash for that machine.");
      post(company, [["fixed_assets", cost], ["cash", -cost]]);
      s.capex += cost;
      s.machine = d.tier;
      return;
    }
    case "takeLoan": {
      const r = takeLoan(state, company, d.amount, d.years, d.area);
      if (typeof r === "string") return warn(r);
      news(`Bank loan of $${(d.amount / 100).toLocaleString("en-US")} approved at ${(r.annualRate * 100).toFixed(1)}%.`);
      return;
    }
    case "resolveEvent": {
      const err = resolveEventNow(state, d.eventId, d.choice, (t, tone) => news(t, tone));
      if (err) warn(err);
      return;
    }
    case "drawCredit": {
      const before = company.creditLine?.drawn ?? 0;
      const err = drawCredit(company, d.amount);
      if (err) return warn(err);
      news(`Drew ${fmt((company.creditLine?.drawn ?? 0) - before)} from the credit line.`);
      return;
    }
    case "repayCredit": {
      const before = company.creditLine?.drawn ?? 0;
      const err = repayCredit(company, d.amount);
      if (err) return warn(err);
      news(`Paid ${fmt(before - (company.creditLine?.drawn ?? 0))} back on the credit line.`);
      return;
    }
    case "hireManager": {
      const s = shopOf(d.shopId); if (!s) return;
      const err = hireManager(state, s, d.candidateId);
      if (err) return warn(err);
      news(`${s.manager!.name} now runs ${s.name}.`, "good");
      return;
    }
    case "fireManager": {
      const s = shopOf(d.shopId); if (!s?.manager) return warn("No manager to let go.");
      expense(company, "wages", mulRate(s.manager.hourlyWage * 40 * 4, 1 + CITIES[s.city].employerPayrollTax)); // 4 weeks' notice
      news(`${s.manager.name} left ${s.name}.`);
      s.manager = null;
      s.followTemplate = false;
      return;
    }
    case "setFollowTemplate": { const s = shopOf(d.shopId); if (s) s.followTemplate = d.on && !!s.manager; return; }
    case "setTemplate": {
      state.template = { ...state.template, ...d.template, menu: { ...state.template.menu, ...(d.template.menu ?? {}) } };
      state.template.hoursPerDay = Math.min(18, Math.max(6, Math.round(state.template.hoursPerDay)));
      state.template.marketingPerWeek = Math.max(0, Math.round(state.template.marketingPerWeek));
      return;
    }
    case "enterCity": {
      if (state.cities.includes(d.city)) return warn("You are already active in that city.");
      const fee = cityEntryCost(d.city);
      if (company.ledger.cash < fee) return warn(`Entering ${CITIES[d.city].name} costs ${fmt(fee)} (permits, lawyers, scouting).`);
      expense(company, "fees", fee);
      openCity(state, d.city);
      news(`${CITIES[d.city].flag} ${state.companyName} entered ${CITIES[d.city].name}. Scouts found ${state.listings.filter((l) => l.city === d.city).length} shop units for lease.`, "good");
      return;
    }
    case "rentOfficeFloor": { const err = rentOfficeFloor(state, company, d.dept, d.city, (t) => news(t, "good")); if (err) warn(err); return; }
    case "closeOfficeFloor": { const err = closeOfficeFloor(state, company, d.dept, d.city); if (err) return warn(err); news(`Office floor in ${CITY_DATA[d.city].name} given up; deposit returned.`); return; }
    case "moveHq": { const err = moveHq(state, d.city); if (err) return warn(err); news(`Head office moved to ${CITY_DATA[d.city].name}.`, "good"); return; }
    case "orderStock": {
      const s = shopOf(d.shopId); if (!s) return;
      const cost = orderStockNow(s, company, Math.min(21, Math.max(1, d.days)), unitCosts(s, state));
      news(cost > 0 ? `Ordered ${fmt(cost)} of beans and cups for ${s.name}.` : `${s.name} already has enough stock.`);
      return;
    }
    case "acceptInvestment": {
      const o = state.ownership.offers.find((x) => x.id === d.offerId);
      const err = acceptInvestment(state, d.offerId, (t, tone) => news(t, tone));
      if (err) return warn(err);
      if (o) news(`🤝 ${o.name} invested ${fmt(o.amount)} for ${Math.round(o.stake * 100)}% of ${company.name}.`, "good");
      return;
    }
    case "declineInvestment": { state.ownership.offers = state.ownership.offers.filter((x) => x.id !== d.offerId); return; }
    case "buyOutInvestor": {
      const inv = state.ownership.investors.find((x) => x.id === d.investorId);
      const price = inv ? buyoutPrice(state, inv.id) : 0;
      const err = buyOutInvestor(state, d.investorId);
      if (err) return warn(err);
      news(`You bought out ${inv!.name} for ${fmt(price)}.`, "good");
      return;
    }
    case "boardVote": { const err = voteMeeting(state, d.companyId, d.choices, (t, tone, x) => news(t, tone, x)); if (err) warn(err); return; }
    case "goPublic": { const err = goPublic(state, d.float, (t, tone, x) => news(t, tone, x)); if (err) warn(err); return; }
    case "buyBackOwn": { const err = buyBackOwn(state, d.shares, (t, tone, x) => news(t, tone, x)); if (err) warn(err); return; }
    case "buyRest": { const err = buyRest(state, d.companyId, (t, tone, x) => news(t, tone, x)); if (err) warn(err); return; }
    case "launchFund": { const err = launchFund(state, d.commit, d.settings, (t, tone, x) => news(t, tone, x), d.city); if (err) warn(err); return; }
    case "setInsurance": { const err = setPolicy(state, d.policy, d.on, d.deductible); if (err) warn(err); return; }
    case "foundDining": { const err = foundDining(state, d.name, d.capital ?? 0, valuation(state).equity, (id, name, owner) => makeEntity(id, name, "company", "dining", hqCity(state), owner), (t, tone, x) => news(t, tone, x)); if (err) warn(err); return; }
    case "fundDining": { const err = fundDining(state, d.amount); if (err) warn(err); return; }
    case "openRestaurant": { const err = openRestaurant(state, d, (t, tone, x) => news(t, tone, x)); if (err) warn(err); return; }
    case "closeRestaurant": { const err = closeRestaurant(state, d.restaurantId, (t, tone, x) => news(t, tone, x)); if (err) warn(err); return; }
    case "setRestaurant": { const err = setRestaurant(state, d.restaurantId, d.patch); if (err) warn(err); return; }
    case "hireChef": { const err = hireChef(state, d.restaurantId, d.chefId, (t, tone, x) => news(t, tone, x)); if (err) warn(err); return; }
    case "hireGm": { const err = hireGm(state, d.restaurantId, d.candidateId); if (err) warn(err); return; }
    case "foundProperty": { const err = foundProperty(state, d.name, d.capital ?? 0, valuation(state).equity, (id, name, owner) => makeEntity(id, name, "company", "property", hqCity(state), owner), (t, tone, x) => news(t, tone, x)); if (err) warn(err); return; }
    case "fundProperty": { const err = fundProperty(state, d.amount); if (err) warn(err); return; }
    case "buyLand": { const err = buyLand(state, d.plotId, (t, tone, x) => news(t, tone, x)); if (err) warn(err); return; }
    case "bankSite": {
      const all = d.siteId === "all" ? bankTakesAll(state) : null, quiet: string[] = [];
      if (all && !all.ids.length) { warn("There is nothing the bank can take over now."); return; }
      const err = (all?.ids ?? [d.siteId]).map((id) => bankSite(state, id, (t, tone) => (all && all.ids.length > 1 ? quiet.push(t) : news(t, tone)))).find((x) => x);
      if (quiet.length) news(`🏦 ${bankCo(state)!.name} pays the rest of ${quiet.length} sites: ${fmtM(all!.later)}. You pay it back from the day they are ready.`, "good");
      if (err) warn(err);
      return;
    }
    case "repaySiteLoan": { const err = repaySiteLoan(state, d.siteId, d.amount, d.loanId); if (err) warn(err); return; }
    case "develop": { const err = develop(state, d.buildingId, d, (t, tone, x) => news(t, tone, x)); if (err) warn(err); return; }
    case "buyBuilding": { const err = buyBuilding(state, d.listingId, (t, tone, x) => news(t, tone, x)); if (err) warn(err); return; }
    case "buyPremises": { const err = buyPremises(state, d.kind, d.id, (t, tone, x) => news(t, tone, x)); if (err) warn(err); return; }
    case "setBuilding": { const err = setBuilding(state, d.buildingId, d.patch); if (err) warn(err); return; }
    case "renovate": { const err = renovate(state, d.buildingId, { module: d.module, tier: d.tier }, (t, tone, x) => news(t, tone, x)); if (err) warn(err); return; }
    case "sellBuilding": { const err = sellBuilding(state, d.buildingId, d.on); if (err) warn(err); return; }
    case "takeMortgage": { const err = takeMortgage(state, d.amount); if (err) warn(err); return; }
    case "repayMortgage": { const err = repayMortgage(state, d.amount); if (err) warn(err); return; }
    case "hireCare": case "fireCare": case "setCare": { const err = applyCare(state, d, (t, tone) => news(t, tone)); if (err) warn(err); return; }
    case "foundSports": case "buyClub": case "sellClub": case "setSports": case "setClub": case "buildClub": case "signPlayer": case "sellPlayer": case "returnPlayer": case "hireChair": case "fireChair": {
      const err = applyClubs(state, d, valuation(state).equity, (id, name, owner) => makeEntity(id, name, "company", "sports", hqCity(state), owner), (t, tone, x) => news(t, tone, x));
      if (err) warn(err);
      return;
    }
    case "foundAir": case "setAir": case "openRoute": case "setRoute": case "addPlanes": case "bestTickets": case "closeRoute": case "sellPlanes": case "fixFuel": case "hireAirBoss": case "fireAirBoss": case "answerAir":
    case "bidAirport": case "leaveAuction": case "setAirport": case "growAirport": case "sellAirport": {
      const err = applyAir(state, d, valuation(state).equity, (id, name, owner) => makeEntity(id, name, "company", "air", hqCity(state), owner), (t, tone, x) => news(t, tone, x));
      if (err) warn(err);
      return;
    }
    case "buildPart": case "pausePart": case "sellMega": case "setFare": case "launch": case "setLaunch": case "hireMegaBoss": case "fireMegaBoss": case "answerMega": {
      const err = applyMega(state, d, valuation(state).equity, (id, name, owner) => makeEntity(id, name, "company", "mega", hqCity(state), owner), (t, tone, x) => news(t, tone, x));
      if (err) warn(err);
      return;
    }
    case "buildFactory": case "growFactory": case "sellFactory": case "setIndustry": case "takeOrder": case "leaveOffer": case "hireIndustryBoss": case "fireIndustryBoss": case "answerIndustry": {
      const err = applyIndustry(state, d, valuation(state).equity, (id, name, owner) => makeEntity(id, name, "company", "industry", hqCity(state), owner), (t, tone, x) => news(t, tone, x));
      if (err) warn(err);
      return;
    }
    case "foundEnergy": case "setEnergy": case "setTap": case "fixOil": case "hireEnergyBoss": case "fireEnergyBoss": case "answerEnergy":
    case "buyBlock": case "studyBlock": case "drill": case "stopDrill": case "buildField": case "sellBlock": case "shareFind": case "restField": case "cleanField": case "buildPlant": case "sellPlant": case "askAtom": {
      const err = applyEnergy(state, d, valuation(state).equity, (id, name, owner) => makeEntity(id, name, "company", "energy", hqCity(state), owner), (t, tone, x) => news(t, tone, x));
      if (err) warn(err);
      return;
    }
    case "startLabel": case "setFormula": case "setLabel": case "openLabel": case "askCity": case "hireCeo": case "fireCeo": case "answerLabel": case "convertChain": case "stopLabel": {
      const err = applyLabels(state, d, (t, tone, x) => news(t, tone, x));
      if (err) warn(err);
      return;
    }
    case "foundStores": case "buyChain": case "sellChain": case "setChain": case "refitChain": case "openStores": case "hireStoreBoss": case "fireStoreBoss": case "setStorePurse": case "setHoard": case "answerStores": case "addService": case "dropService": case "setStorePlan": case "openRegion": case "closeRegion": case "openOut": {
      const err = applyStores(state, d, valuation(state).equity, (id, name, owner) => makeEntity(id, name, "company", "stores", hqCity(state), owner), (t, tone, x) => news(t, tone, x));
      if (err) warn(err);
      return;
    }
    case "foundHotels": { const err = foundHotels(state, d.name, d.capital ?? 0, valuation(state).equity, (id, name, owner) => makeEntity(id, name, "company", "hotels", hqCity(state), owner), (t, tone, x) => news(t, tone, x)); if (err) warn(err); return; }
    case "fundHotels": { const err = fundHotels(state, d.amount); if (err) warn(err); return; }
    case "buyHotel": { const err = buyHotel(state, d.listingId, (t, tone, x) => news(t, tone, x)); if (err) warn(err); return; }
    case "buyPackage": { const err = buyPackage(state, d.packId, (t, tone, x) => news(t, tone, x)); if (err) warn(err); return; }
    case "buyHotelLand": { const err = buyHotelLand(state, d.plotId, (t, tone, x) => news(t, tone, x)); if (err) warn(err); return; }
    case "buildHotel": { const err = buildHotel(state, d.hotelId, d, (t, tone, x) => news(t, tone, x)); if (err) warn(err); return; }
    case "setHotel": { const err = setHotel(state, d.hotelId, d.patch); if (err) warn(err); return; }
    case "hireHotelGm": { const err = hireHotelGm(state, d.hotelId, d.candidateId); if (err) warn(err); return; }
    case "addFacility": { const err = addFacility(state, d.hotelId, d.facility, (t, tone, x) => news(t, tone, x)); if (err) warn(err); return; }
    case "foundAi": { const err = foundAi(state, d.name, d.capital ?? 0, valuation(state).equity, (id, name, owner) => makeEntity(id, name, "company", "ai", hqCity(state), owner), (t, tone, x) => news(t, tone, x)); if (err) warn(err); return; }
    case "fundAi": { const err = fundAi(state, d.amount); if (err) warn(err); return; }
    case "setAi": { const err = setAi(state, d.patch); if (err) warn(err); return; }
    case "hireResearcher": { const err = hireResearcher(state, d.candidateId, d.scientist); if (err) warn(err); return; }
    case "fireResearcher": { const err = fireResearcher(state, d.researcherId); if (err) warn(err); return; }
    case "startTraining": { const err = startTraining(state, d.size, (t, tone, x) => news(t, tone, x)); if (err) warn(err); return; }
    case "cancelTraining": { const err = cancelTraining(state); if (err) warn(err); return; }
    case "buildDatacenter": { const err = buildDatacenter(state, d.city, d.gpus, (t, tone, x) => news(t, tone, x), d.bank, d.own); if (err) warn(err); return; }
    case "clearChips": { const err = clearChips(state, d.city, d.gpus, d.of, d.to, !!d.bank, (t, tone, x) => news(t, tone, x)); if (err) warn(err); return; }
    case "swapChips": { const err = swapChips(state, d.city, d.gpus, d.own, !!d.bank, (t, tone, x) => news(t, tone, x)); if (err) warn(err); return; }
    case "buildPark": { const err = buildPark(state, d.city, !!d.bank, (t, tone, x) => news(t, tone, x)); if (err) warn(err); return; }
    case "designChip": { const err = designChip(state, d.name, d.aim, !!d.bank, (t, tone, x) => news(t, tone, x)); if (err) warn(err); return; }
    case "startApp": case "setApp": case "setPro": case "stopApp": { const err = applyApp(state, d, (t, tone, x) => news(t, tone, x)); if (err) warn(err); return; }
    case "answerRival": case "rivalMove": { const err = applyMogul(state, d, (t, tone, x) => news(t, tone, x)); if (err) warn(err); return; }
    case "pickPerk": { const err = pickPerk(state, d.perk); if (err) warn(err); return; }
    case "answerRace": { const err = answerRace(state, d.pick, (t, tone, x) => news(t, tone, x)); if (err) warn(err); return; }
    case "answerLab": { const err = answerLab(state, d.pick, (t, tone, x) => news(t, tone, x)); if (err) warn(err); return; }
    case "answerDeal": { const err = answerDeal(state, d.dealId, d.accept, (t, tone, x) => news(t, tone, x), d.price); if (err) warn(err); return; }
    case "offerCompany": { const err = setOnSale(state, d.kind, d.on); if (err) warn(err); return; }
    case "answerBid": { const err = answerBid(state, d.bidId, d.accept, (t, tone, x) => news(t, tone, x)); if (err) warn(err); return; }
    case "setCounsel": { const err = setCounsel(state, d.counsel); if (err) warn(err); return; }
    case "answerCase": { const err = answerCase(state, d.caseId, d.how, (t, tone, x) => news(t, tone, x)); if (err) warn(err); return; }
    case "answerSuit": { const err = answerSuit(state, d.suitId, d.how, (t, tone, x) => news(t, tone, x)); if (err) warn(err); return; }
    case "fundSettings": { const err = setFundSettings(state, d.fundId, d.settings); if (err) warn(err); return; }
    case "endFundInvesting": { const err = endInvesting(state, d.fundId, (t, tone, x) => news(t, tone, x)); if (err) warn(err); return; }
    case "mergeCompany": { const err = mergeIntoGroup(state, d.companyId, (t, tone, x) => news(t, tone, x)); if (err) warn(err); return; }
    case "requestBoardItem": { const err = requestItem(state, d.companyId, d.kind); if (err) return warn(err); if (!ownPrivate(state, d.companyId)) news("🏛️ Added to the board's agenda."); return; }
    case "setListing": { const err = setListing(state, d.startupId, d.sell, d.always); if (err) warn(err); return; }
    case "setStartupsAutoVote": { state.hub.autoVote = d.on; for (const x of Object.values(state.startups)) x.board.autoVote = d.on; return; }
    case "setBoardAutoVote": { const b = boardOf(state, d.companyId); if (b) b.autoVote = d.on; return; }
    // Voting yourself again also means that management does not do it.
    case "setBoardSelf": { const b = boardOf(state, d.companyId); if (b) { b.self = d.on || undefined; if (d.on) b.autoVote = false; } return; }
    case "tradeShares": { const err = tradeShares(state, d.companyId, d.trade, (t, tone, x) => news(t, tone, x)); if (err) warn(err); return; }
    case "investStartup": { const err = investInStartup(state, d.startupId, d.how, (t, tone, x) => news(t, tone, x)); if (err) warn(err); return; }
    case "startResearch": {
      const err = startResearch(state, d.id);
      if (err) return warn(err);
      news(`🧪 Started research: ${RESEARCH[d.id].label} (${RESEARCH[d.id].weeks} weeks).`, "good");
      return;
    }
    case "buildRoastery": {
      const err = buildRoastery(state, company, d.city);
      if (err) return warn(err);
      news(`🔥 Your roastery in ${CITIES[d.city].name} is roasting. Your cafés now get your own beans.`, "good");
      return;
    }
    case "upgradeRoastery": {
      const err = upgradeRoastery(state, company, d.track);
      if (err) return warn(err);
      news(`🔥 Your roastery now has: ${roastLevel(d.track, state.supply.roastery![d.track]).name.toLowerCase()}.`, "good");
      return;
    }
    case "buyPlantation": {
      const farm = buyPlantation(state, company, d.offerId);
      if (typeof farm === "string") return warn(farm);
      news(`🌱 ${farm.name} in ${ORIGINS[farm.origin].label} is yours: ${farm.hectares} hectares. The first harvest comes after at least half a year.`, "good");
      return;
    }
    case "sellPlantation": { const err = sellPlantation(state, company, d.farmId); if (err) return warn(err); news("Plantation sold."); return; }
    case "setExecPolicy": {
      state.execPolicy ??= { ...DEFAULT_EXEC_POLICY };
      if (d.cfoRepay !== undefined) state.execPolicy.cfoRepay = d.cfoRepay;
      if (d.cfoBorrow !== undefined) state.execPolicy.cfoBorrow = d.cfoBorrow;
      if (d.repAsks !== undefined) {
        state.execPolicy.repAsks = d.repAsks;
        // They look at every startup again: no fixed rule any more.
        if (!d.repAsks) delete state.hub.onListing;
      }
      if (d.repShares !== undefined) state.execPolicy.repShares = d.repShares;
      if (d.repBuys !== undefined) state.execPolicy.repBuys = d.repBuys;
      if (d.repShare !== undefined && REP_SHARES.some((x) => x === d.repShare)) state.execPolicy.repShare = d.repShare;
      if (d.cooBudgetQuarter !== undefined) state.execPolicy.cooBudgetQuarter = Math.max(0, Math.round(d.cooBudgetQuarter));
      return;
    }
    case "setCmoBudget": { state.cmoBudgetPct = Math.min(0.15, Math.max(0, Math.round(d.pct * 1000) / 1000)); return; }
    case "hireExecutive": {
      const c = state.execCandidates.find((x) => x.id === d.candidateId);
      const err = hireExecutive(state, company, d.candidateId);
      if (err) return warn(err);
      if (c) news(`${c.name} joins as ${EXEC_INFO[c.role].short}.`, "good");
      if (c?.role === "chro") {
        const r = Rng.fromSeed(state.seed, `chro:${state.week}`);
        for (const shop of Object.values(state.shops)) if (shop.status === "open") autoStaff(state, shop, news, r);
      }
      return;
    }
    case "fireExecutive": {
      const e = state.executives[d.role];
      const err = fireExecutive(state, company, d.role);
      if (err) return warn(err);
      if (e) news(`${e.name} (${EXEC_INFO[d.role].short}) leaves with a severance package.`);
      return;
    }
    case "hireGrowthOfficer": {
      const same = state.growthOfficer?.tier === d.tier, err = hireGrowthOfficer(state, company, d.tier, d.pace);
      if (err) return warn(err);
      if (same) return news(`${state.growthOfficer!.name} now looks for about ${d.pace === 1 ? "one plan" : `${d.pace} plans`} a month.`);
      news(`${state.growthOfficer!.name} joins as your growth advisor. First proposal next week.`, "good");
      return;
    }
    case "fireGrowthOfficer": {
      if (!state.growthOfficer) return;
      news(`${state.growthOfficer.name} leaves the company.`);
      state.growthOfficer = null;
      state.proposals = [];
      return;
    }
    case "tidyUp": { const err = tidyUp(state, d.close, (t, tone) => news(t, tone)); if (err) warn(err); return; }
    case "approveProposal": {
      const p = state.proposals.find((x) => x.id === d.proposalId);
      if (!p) return warn("That proposal is no longer on the table.");
      pruneProposals(state);
      if (!state.proposals.includes(p)) return warn("That opportunity is gone: someone else took it. The proposal was removed.");
      if (p.kind === "found") return warn("Start the company from its page in the group menu.");
      const payer = p.payerId ?? state.mainCompanyId;
      // Money comes from wherever it sits in the group, never from the bank.
      const err = raiseAbout(state, payer, p.upfront, Math.round(p.upfront * 0.02));
      if (err && (state.entities[payer]?.ledger.cash ?? 0) < p.upfront) return warn(err);
      let done = false;
      const kind = p.kind ?? "cafe";
      const takeHotel = (id: string): boolean => {
        const l = state.brokers?.hotels.find((x) => x.id === id), before = new Set(Object.keys(state.hotels ?? {}));
        applyDecision(state, { type: "buyHotel", listingId: id }, warn, news);
        const h = Object.values(state.hotels ?? {}).find((x) => !before.has(x.id));
        // What guests expect and miss comes first; the builders do one thing at a time.
        const lack = l && h ? STARS[l.stars].expects.find((f) => !h.facilities.includes(f)) : undefined;
        if (h && lack) applyDecision(state, { type: "addFacility", hotelId: h.id, facility: lack }, () => {}, news);
        return !!h;
      };
      if (p.places) {
        for (const x of p.places) {
          if (x.hotel) { if (takeHotel(x.listingId)) done = true; continue; }
          if (x.building) { applyDecision(state, { type: "buyBuilding", listingId: x.listingId }, warn, news); if (!state.property?.listings.some((l) => l.id === x.listingId)) done = true; continue; }
          if (x.restaurant) applyDecision(state, { type: "openRestaurant", listingId: x.listingId, name: "", ...x.restaurant } as Decision, warn, news);
          else applyDecision(state, { type: "openShop", listingId: x.listingId, name: "", fitout: x.fitout ?? p.fitout }, warn, news);
          if (!state.listings.some((l) => l.id === x.listingId)) done = true;
        }
      } else if (kind === "cafe" || kind === "city") {
        let listingId = p.listingId;
        if (kind === "city") {
          applyDecision(state, { type: "enterCity", city: p.city }, warn, news);
          if (!state.cities.includes(p.city)) return;
          listingId = state.listings.find((l) => l.city === p.city && l.address === p.address)?.id ?? "";
          if (!listingId) { state.proposals = state.proposals.filter((x) => x !== p); return warn(`You're in ${CITIES[p.city].name} now, but that unit is gone. Look at the city's other listings.`); }
        }
        const before = Object.keys(state.shops).length;
        applyDecision(state, { type: "openShop", listingId, name: "", fitout: p.fitout }, warn, news);
        done = Object.keys(state.shops).length > before;
        if (kind === "city") done = true;
      } else if (kind === "upgrade" && p.upgrades) {
        const busy = p.upgrades.find((u) => state.modifiers.some((m) => m.shopId === u.shopId && m.label === BUILDERS));
        if (busy) return warn(`The builders are still at work at ${state.shops[busy.shopId]!.name}. Try again next week.`);
        for (const { shopId, machine, decor, seats } of p.upgrades) applyDecision(state, { type: "refitShop", shopId, machine, decor, seats }, warn, news);
        done = true;
      } else if (kind === "restaurant" && p.restaurant) {
        const before = Object.keys(state.restaurants ?? {}).length;
        applyDecision(state, { type: "openRestaurant", listingId: p.listingId, name: "", ...p.restaurant } as Decision, warn, news);
        done = (Object.keys(state.restaurants ?? {}).length) > before;
      } else if (kind === "building" && p.buildingListingId) {
        const before = Object.keys(state.buildings ?? {}).length;
        applyDecision(state, { type: "buyBuilding", listingId: p.buildingListingId }, warn, news);
        done = (Object.keys(state.buildings ?? {}).length) > before;
      } else if (kind === "chain" && p.chainId) {
        applyDecision(state, { type: "buyChain", chainId: p.chainId }, warn, news);
        const c = state.chains?.[p.chainId];
        done = c?.since !== undefined;
        if (c && done && c.look < 0.8) applyDecision(state, { type: "refitChain", chainId: c.id }, () => {}, news);
      } else if (kind === "hotel" && p.hotelListingId) {
        done = takeHotel(p.hotelListingId);
      } else if (kind === "hotel" && p.plotId && p.hotel) {
        const plot = state.landPlots.find((x) => x.id === p.plotId);
        const before = new Set(Object.keys(state.hotels ?? {}));
        applyDecision(state, { type: "buyHotelLand", plotId: p.plotId }, warn, news);
        const h = Object.values(state.hotels ?? {}).find((x) => !before.has(x.id) && (!plot || x.address === plot.address));
        if (h) { applyDecision(state, { type: "buildHotel", hotelId: h.id, ...p.hotel }, warn, news); done = true; }
      }
      if (done) state.proposals = state.proposals.filter((x) => x !== p);
      return;
    }
    case "dismissProposal": { refusePlan(state, d.proposalId); return; }
    case "askQuarter": { const no = askQuarter(state, d.districtId); if (no) warn(no); return; }
    case "fillQuarters": { const go = state.growthOfficer; if (!go) return warn("Hire a growth advisor first."); if (d.on) go.fill = true; else delete go.fill; return; }
    case "answerPoach": {
      const o = state.poachOffers.find((x) => x.id === d.offerId);
      const err = answerPoach(state, d.offerId, d.match);
      if (err) return warn(err);
      if (o) news(d.match ? `You matched the offer: ${o.managerName} stays (+${Math.round(o.raise * 100)}% pay).` : `${o.managerName} leaves for ${o.chainName}.`, d.match ? "good" : "neutral");
      return;
    }
    case "moveCredit": {
      const r = moveCredit(state);
      if (typeof r === "string") return warn(r);
      news(`The bank takes over ${fmt(r.principal)} of your credit, as a 10-year loan at ${(r.annualRate * 100).toFixed(1)}%.`);
      return;
    }
    case "refinanceLoan": {
      const r = refinanceLoan(state, company, d.loanId);
      if (typeof r === "string") return warn(r);
      news(`Loan refinanced at ${(r * 100).toFixed(1)}% (1% fee paid).`, "good");
      return;
    }
    case "repayLoan": {
      const before = company.loans.find((l) => l.id === d.loanId)?.balance ?? 0;
      const err = repayLoan(company, d.loanId, d.amount);
      if (err) return warn(err);
      const after = company.loans.find((l) => l.id === d.loanId)?.balance ?? 0;
      news(after === 0 ? `Loan fully repaid (${fmt(before)}).` : `Repaid ${fmt(before - after)} — ${fmt(after)} left on the loan.`);
      return;
    }
    case "setSmall": {
      const err = applyFeature(state, d, news, () => undefined);
      if (err) return warn(err);
      const did = settle(state);
      if (did.length) news(`Your people settle ${did.length === 1 ? "one thing" : `${did.length} things`} from your desk.`, "good");
      return;
    }
    default: {
      const err = applyFeature(state, d, (t, tone, story) => news(t, tone, story), (x) => applyDecision(state, x, warn, news));
      if (err) warn(err);
    }
  }
}

/**
 * Apply decisions right now, between weeks (bank actions, renting office floors).
 * Pure: returns a new state plus any warnings/news.
 */
export function applyInstant(prev: GameState, decisions: Decision[]): { state: GameState; warnings: string[]; news: string[] } {
  const state: GameState = copyState(prev);
  const warnings: string[] = [];
  const news: string[] = [];
  for (const d of decisions) {
    const said = news.length;
    rememberDeed(state, d, () => applyDecision(state, d, (t) => warnings.push(t), (t, tone = "neutral", story) => {
      news.push(t);
      state.news.push({ week: state.week, text: t, tone, scope: "company", ...(story ? { story } : {}) });
    }), () => news[said]);
  }
  openOwned(state);
  // The last word on money: nothing you do may cost more than the balance in the top bar.
  const over = overspent(prev, state, decisions);
  return over ? { state: prev, warnings: [over], news: [] } : { state, warnings, news };
}

// ───────────────────────── Week resolution ─────────────────────────

const PNL_LABELS: [Account, string][] = [
  ["revenue", "Sales (excl. tax)"], ["other_income", "Other income"], ["cogs", "Ingredients"], ["spoilage", "Spoilage"],
  ["wages", "Wages & payroll tax"], ["rent", "Rent"], ["utilities", "Utilities & insurance"], ["maintenance", "Maintenance"],
  ["marketing", "Marketing"], ["depreciation", "Depreciation"], ["interest", "Interest"], ["fees", "Fees"],
  ["corporate_tax", "Corporate tax"],
];

/** The lines of one company. With its icon: in the words of its trade. */
const linesOf = (p: Partial<Record<Account, Cents>>, icon?: string): ReportLine[] => PNL_LABELS.filter(([a]) => (p[a] ?? 0) !== 0).map(([a, label]) => ({ label: (icon && TRADE[icon]?.[a]) || label, amount: -(p[a] ?? 0) }));
const TRADE: Record<string, Partial<Record<Account, string>>> = {
  "🍽️": { utilities: "Energy" }, "☕": { utilities: "Energy" },
  "🏢": { revenue: "Rent and tickets", cogs: "Souvenirs and drinks", utilities: "Running the buildings", fees: "Paid to the city", depreciation: "Wear of the buildings" },
  "🏨": { revenue: "Rooms and more", cogs: "Breakfast and laundry", utilities: "Running the hotels", fees: "Booking sites and fees", depreciation: "Wear of the hotels" },
  "🤖": { cogs: "Making your own chips", rent: "Rented chips", utilities: "Power", depreciation: "Chips and halls wearing out", fees: "App, deals and research" },
  "🛍️": { cogs: "Goods for the shelves", utilities: "Light and cooling" },
  "🏟️": { revenue: "Tickets, TV and shirts", other_income: "Prizes and transfers", wages: "Players and staff", rent: "Stadiums", utilities: "Stadium energy", marketing: "Youth teams" },
  "✈️": { revenue: "Tickets", other_income: "Airports and sales", cogs: "Fuel", wages: "Crews and staff", maintenance: "Mechanics", spoilage: "Food and care on board", rent: "Rented planes", fees: "Airports, selling and fees", utilities: "Power of your airports", depreciation: "Wear of planes and airports", marketing: "Ads for new routes" },
  "🏗️": { revenue: "Trains, island and launches", other_income: "Houses and projects sold", cogs: "Launches", wages: "Running it, and staff", maintenance: "Repairs and lost rockets", fees: "Setbacks and fees", depreciation: "Wear" },
  "⚡": { revenue: "Oil and power sold", other_income: "Sales of fields and plants", cogs: "Bringing it up", wages: "Staff", maintenance: "Care of your plants", fees: "What countries keep, drilling and fees", depreciation: "Wear, and oil that is gone", marketing: "Asking the people" },
  "🏭": { revenue: "What your factories made", other_income: "Factories sold", cogs: "Material and people", wages: "Office", fees: "Repairs, wages and late orders", depreciation: "Wear of machines" },
  "🏛️": { other_income: "Shares, funds and deals", wages: "Chiefs and office teams", utilities: "Insurance for the whole group", fees: "Lawyers and deals", rent: "Office rent" },
};

/** Pure: never mutates the input state. */
export function resolveWeek(prev: GameState, decisions: Decision[]): { state: GameState; report: WeekReport } {
  const state: GameState = copyState(prev);
  const company = state.entities[state.mainCompanyId]!;
  const cashStart = company.ledger.cash;
  const diningCashStart = state.dining ? state.entities[state.dining.companyId]?.ledger.cash ?? 0 : 0;
  const propCashStart = state.property ? state.entities[state.property.companyId]?.ledger.cash ?? 0 : 0;
  const hotelCashStart = state.hotelGroup ? state.entities[state.hotelGroup.companyId]?.ledger.cash ?? 0 : 0;
  const aiCashStart = state.ai ? state.entities[state.ai.companyId]?.ledger.cash ?? 0 : 0;
  const storeCashStart = storeCo(state)?.ledger.cash ?? 0, sportCashStart = sportCo(state)?.ledger.cash ?? 0, airCashStart = airCo(state)?.ledger.cash ?? 0, energyCashStart = energyCo(state)?.ledger.cash ?? 0, megaCashStart = megaCo(state)?.ledger.cash ?? 0, industryCashStart = industryCo(state)?.ledger.cash ?? 0;
  const walletStart = state.entities[state.holdingId]?.ledger.cash ?? 0;
  const prevNetProfit = company.credit?.weekly.at(-1)?.profit ?? 0;
  const warnings: string[] = [];
  const weekNews: NewsItem[] = [];
  const news = (text: string, tone: NewsItem["tone"] = "neutral", story?: Story) => weekNews.push({ week: state.week, text, tone, scope: "company", ...(story ? { story } : {}) });
  const rng = Object.fromEntries(
    RNG_STREAMS.map((s) => [s, new Rng(state.rng[s] ?? seedState(state.seed, s))]),
  ) as Record<(typeof RNG_STREAMS)[number], Rng>;

  if (state.gameOver) {
    return { state, report: { week: state.week, cashStart, cashEnd: cashStart, pnl: [], netProfit: 0, shops: [], news: [], warnings: ["The game is over."] } };
  }

  for (const d of decisions) { const said = weekNews.length; rememberDeed(state, d, () => applyDecision(state, d, (t) => warnings.push(t), news), () => weekNews[said]?.text); }
  // From here on the week itself moves the balance.
  moneyLog(state);
  const mid = groupMoney(state), books = { mainCompanyId: state.mainCompanyId, entities: structuredClone(state.entities) };
  const eventNews = (text: string, tone: NewsItem["tone"], scope: NewsItem["scope"]) => weekNews.push({ week: state.week, text, tone, scope });
  const answers = new Map(decisions.flatMap((d) => (d.type === "resolveEvent" ? [[d.eventId, d.choice] as const] : [])));
  resolvePendingEvents(state, answers, rng.events, eventNews);

  const weekPnl: Partial<Record<Account, Cents>> = {};
  const shopReports: WeekReport["shops"] = [];
  chroStaffManagers(state, company, rng.staff, (t, tone) => news(t, tone));
  for (const shop of Object.values(state.shops)) if (shop.status === "open") autoStaff(state, shop, news, rng.staff);
  runMarketing(state);
  tickGreenMarket(state);
  planRoastery(state);
  runCmo(state, company, (t, tone) => news(t, tone));

  for (const shop of Object.values(state.shops)) {
    const owner = state.entities[shop.ownerId]!;
    if (shop.status === "fitting_out") {
      if (shop.weeksUntilOpen <= 0) {
        shop.status = "open";
        shop.openedWeek = state.week;
        shop.awareness = openingAwareness(state, shop);
        autoStaff(state, shop, news, rng.staff);
        // Opening stock: rough estimate of a first week's usage.
        shop.lastDailyUsage = { beansG: 1800, milkMl: 12000, cups: 70, food: 0 };
        reorderStock(shop, owner, state);
        news(`🎉 ${shop.name} opens its doors in ${state.districts[shop.districtId]?.name}!`, "good");
      } else {
        expense(owner, "rent", shop.rentPerWeek, weekPnl);
        shop.weeksUntilOpen -= 1;
        continue;
      }
    }
    if (shop.status !== "open") continue;
    applyManagement(state, shop);
    const res = simulateShopWeek(state, shop, owner, rng.demand);
    payManager(shop, owner, res.pnl);
    res.kpis.profit -= managerWeeklyCost(shop);
    for (const [k, v] of Object.entries(res.pnl)) weekPnl[k as Account] = (weekPnl[k as Account] ?? 0) + (v ?? 0);
    for (const e of res.events) news(e, "bad");
    shopReports.push({ shopId: shop.id, name: shop.name, kpis: res.kpis });
  }

  speedWorks(state);
  const diningPnl = runRestaurants(state, rng.demand, (t, tone, x) => news(t, tone, x));
  const { pnl: propPnl, intraRent } = runProperties(state, rng.demand, (t, tone, x) => news(t, tone, x));
  const hotelPnl = runHotels(state, rng.demand, (t, tone, x) => news(t, tone, x));
  runCare(state, "property", propPnl, news); runCare(state, "hotels", hotelPnl, news);
  const storePnl = runStores(state, (t, tone, x) => news(t, tone, x));
  const sportPnl = runClubs(state, (t, tone, x) => news(t, tone, x));
  tickOil(state, (t, tone, x) => news(t, tone, x));
  const airPnl = runAir(state, (t, tone, x) => news(t, tone, x)), energyPnl = runEnergy(state, (t, tone, x) => news(t, tone, x)), megaPnl = runMega(state, (t, tone, x) => news(t, tone, x)), industryPnl = runIndustry(state, (t, tone, x) => news(t, tone, x)), shelves = state.industry?.between ?? 0;
  reviewPay(state, news);
  hintMega(state, valuation(state).equity, (t, tone, x) => news(t, tone, x));
  const aiPnl = runAiLab(state, rng.demand, (t, tone, x) => news(t, tone, x));
  const aiLicense = applyAiBoost(state, [
    { e: company, pnl: weekPnl },
    ...(state.dining ? [{ e: state.entities[state.dining.companyId]!, pnl: diningPnl }] : []),
    ...(state.hotelGroup ? [{ e: state.entities[state.hotelGroup.companyId]!, pnl: hotelPnl }] : []),
  ].filter((x) => x.e), aiPnl);
  runPerks(state, { cafes: weekPnl, dining: diningPnl, hotels: hotelPnl, property: propPnl, stores: storePnl, sports: sportPnl });
  const labWeek = state.ai?.history.at(-1); if (labWeek && aiLicense > 0) { labWeek.licenseRevenue = aiLicense; labWeek.profit += aiLicense; }
  tickBids(state, Rng.fromSeed(state.seed, `bids:${state.week}`), (t, tone, x) => news(t, tone, x));
  const pnlFor = (e: Entity) => (e.id === state.mainCompanyId ? weekPnl : e.id === state.dining?.companyId ? diningPnl : e.id === state.property?.companyId ? propPnl : e.id === state.hotelGroup?.companyId ? hotelPnl : e.id === state.storeGroup?.companyId ? storePnl : e.id === state.sportGroup?.companyId ? sportPnl : e.id === state.air?.companyId ? airPnl : e.id === state.energy?.companyId ? energyPnl : e.id === state.mega?.companyId ? megaPnl : e.id === state.industry?.companyId ? industryPnl : e.id === state.ai?.companyId ? aiPnl : {});
  // End of week: restaff, restock, revalue.
  for (const shop of Object.values(state.shops)) {
    if (shop.status !== "open") continue;
    autoStaff(state, shop, news, rng.staff);
  }
  runCoo(state, company, (t, tone) => news(t, tone));
  runChro(state, company, (t, tone) => news(t, tone));

  // The first company pays for the whole group as well: the chiefs, the insurance, the lawyers, its own loans. The report shows that apart from the cafés.
  const hqPnl: Partial<Record<Account, Cents>> = {};
  const forAll = (run: () => void) => { const was = { ...weekPnl }; run(); for (const k of Object.keys(weekPnl) as Account[]) { const d = (weekPnl[k] ?? 0) - (was[k] ?? 0); if (d) hqPnl[k] = (hqPnl[k] ?? 0) + d; } };
  forAll(() => {
    payOffice(state, company, weekPnl);
    payGrowthOfficer(state, company, weekPnl);
    payExecutives(state, company, weekPnl);
    runFeatures(state, { pnlFor, say: news, run: (x) => applyDecision(state, x, () => undefined, news) });
  });
  settleGroup(state);
  updateCreditLine(state);
  for (const e of Object.values(state.entities)) {
    if (e.kind !== "company") continue;
    revalueInventory(state, e);
    forAll(() => { const pnl = pnlFor(e), was = pnl.interest ?? 0; serviceLoans(e, pnl); serviceCreditLine(state, e, pnl); perkPays(state, "bank", e, "interest", (pnl.interest ?? 0) - was, pnl); });
  }
  // Loan payments can empty one company while the others have money: no overdraft interest for that.
  settleGroup(state);
  cfoCovers(state, company, (t, tone) => news(t, tone));
  settleGroup(state);
  forAll(() => { for (const e of Object.values(state.entities)) if (e.kind === "company") chargeOverdraft(e, pnlFor(e)); });
  runRoastery(state, company, weekPnl, news);
  runFarms(state, company, weekPnl, (t, tone) => news(t, tone));
  tickResearch(state, company, weekPnl, (t, tone) => news(t, tone));
  tickFarmMarket(state);
  forAll(() => { payPremiums(state, weekPnl); runLegal(state, weekPnl, (t, tone, x) => news(t, tone, x)); });
  runCases(state, (t, tone, x) => news(t, tone, x));
  runCfo(state, company, (t, tone) => news(t, tone));

  const endOfQuarter = (state.week + 1) % 13 === 0;
  const endOfYear = (state.week + 1) % 52 === 0;
  // Taxes are paid as you go, every week.
  if (!endOfQuarter) for (const e of Object.values(state.entities)) if (e.kind === "company") settleTaxes(e, pnlFor(e), taxCut(state, e));
  if (endOfQuarter) {
    for (const e of Object.values(state.entities)) {
      if (e.kind !== "company") continue;
      const { tax } = quarterEnd(e, pnlFor(e), taxCut(state, e));
      if (e.id === state.mainCompanyId) news(`Quarter closed: ${fmt(tax)} corporate tax this quarter, paid week by week.`);
      testCovenant(e, state.week, pnlFor(e), (t, tone) => news(t, tone), e.id === state.mainCompanyId ? bankView(state) : e);
    }
  }
  if (endOfQuarter) { diningUpstream(state); propertyUpstream(state); hotelsUpstream(state); aiUpstream(state); storesUpstream(state); sportsUpstream(state); airUpstream(state); energyUpstream(state); megaUpstream(state); industryUpstream(state); }
  if (endOfYear) for (const e of Object.values(state.entities)) closeYear(e);

  settleGroup(state);
  cfoCovers(state, company, (t, tone) => news(t, tone));
  settleGroup(state);
  // Solvency
  const short: Entity[] = [];
  for (const e of Object.values(state.entities)) {
    if (e.kind !== "company") continue;
    if (e.ledger.cash < 0) {
      e.weeksInsolvent += 1;
      short.push(e);
    } else e.weeksInsolvent = 0;
    if (e.weeksInsolvent >= INSOLVENCY_WEEKS) {
      e.bankrupt = true;
      if (e.id === state.mainCompanyId) state.gameOver = { week: state.week, reason: `${e.name} went bankrupt.` };
    }
  }

  if (short.length) {
    // One message, also when several companies are short: it is one group and one balance.
    const left = INSOLVENCY_WEEKS - Math.max(...short.map((e) => e.weeksInsolvent)), names = short.map((e) => e.name), below = -short.reduce((a, e) => a + e.ledger.cash, 0);
    warnings.push(`${names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)} are together` : `${names[0]} is`} ${fmt(below)} below zero. ${left > 0 ? `Borrow at the bank or sell something within ${left} week${left === 1 ? "" : "s"}, or the bank closes your accounts.` : "The bank has closed your accounts."}`);
  }

  // The bank looks at this week's results.
  {
    const dco = state.dining ? state.entities[state.dining.companyId] : undefined;
    if (dco) {
      const pre = preTaxProfitOf(diningPnl);
      updateCredit(dco, state.week, { revenue: -((diningPnl.revenue ?? 0) + (diningPnl.other_income ?? 0)), ebitda: pre + (diningPnl.interest ?? 0) + (diningPnl.depreciation ?? 0), interest: diningPnl.interest ?? 0, negCash: dco.ledger.cash < 0, profit: profitOf(diningPnl) }, () => {});
    }
    const aco = state.ai ? state.entities[state.ai.companyId] : undefined;
    if (aco) {
      const pre = preTaxProfitOf(aiPnl);
      updateCredit(aco, state.week, { revenue: -((aiPnl.revenue ?? 0) + (aiPnl.other_income ?? 0)), ebitda: pre + (aiPnl.interest ?? 0) + (aiPnl.depreciation ?? 0), interest: aiPnl.interest ?? 0, negCash: aco.ledger.cash < 0, profit: profitOf(aiPnl) }, () => {});
    }
    for (const [e, pnl] of [[storeCo(state), storePnl], [sportCo(state), sportPnl], [airCo(state), airPnl], [energyCo(state), energyPnl], [megaCo(state), megaPnl], [industryCo(state), industryPnl]] as const) if (e) {
      const pre = preTaxProfitOf(pnl);
      updateCredit(e, state.week, { revenue: -((pnl.revenue ?? 0) + (pnl.other_income ?? 0)), ebitda: pre + (pnl.interest ?? 0) + (pnl.depreciation ?? 0), interest: pnl.interest ?? 0, negCash: e.ledger.cash < 0, profit: profitOf(pnl) }, () => {});
    }
    const hco = state.hotelGroup ? state.entities[state.hotelGroup.companyId] : undefined;
    if (hco) {
      const pre = preTaxProfitOf(hotelPnl);
      updateCredit(hco, state.week, { revenue: -((hotelPnl.revenue ?? 0) + (hotelPnl.other_income ?? 0)), ebitda: pre + (hotelPnl.interest ?? 0) + (hotelPnl.depreciation ?? 0), interest: hotelPnl.interest ?? 0, negCash: hco.ledger.cash < 0, profit: profitOf(hotelPnl) }, () => {});
    }
    const pco = state.property ? state.entities[state.property.companyId] : undefined;
    if (pco) {
      const pre = preTaxProfitOf(propPnl);
      updateCredit(pco, state.week, { revenue: -((propPnl.revenue ?? 0) + (propPnl.other_income ?? 0)), ebitda: pre + (propPnl.interest ?? 0) + (propPnl.depreciation ?? 0), interest: propPnl.interest ?? 0, negCash: pco.ledger.cash < 0, profit: profitOf(propPnl) }, () => {});
    }
  }
  // The company that borrows comes last: the bank judges it by what the whole group did this week.
  {
    const pre = preTaxProfitOf(weekPnl);
    const interest = weekPnl.interest ?? 0;
    const dep = weekPnl.depreciation ?? 0;
    updateCredit(company, state.week, {
      revenue: -((weekPnl.revenue ?? 0) + (weekPnl.other_income ?? 0)),
      ebitda: pre + interest + dep,
      interest,
      negCash: company.ledger.cash < 0,
      profit: profitOf(weekPnl),
    }, (t, tone) => news(t, tone), () => bankView(state));
  }
  runStartups(state, (t, tone, x) => news(t, tone, x));
  runExchange(state, (t, tone, x) => news(t, tone, x));
  runOwnListing(state, (t, tone, x) => news(t, tone, x));
  runGroup(state, (t, tone, x) => news(t, tone, x));
  runFunds(state, (t, tone, x) => news(t, tone, x));
  runBoards(state, (t, tone, x) => news(t, tone, x));
  // Your funds had the first pick; then the board representative buys for you.
  repTrades(state, (t, tone) => news(t, tone));
  repInvests(state, (t, tone) => news(t, tone));
  tickInvestors(state, (t, tone) => news(t, tone));
  tickGoals(state, (t, tone) => news(t, tone));
  tickParty(state, news);
  tickParts(state);
  tickRich(state, news);
  stageShows(state, news);

  const cities = [...new Set([...state.cities, ...Object.values(state.shops).map((s) => s.city)])];
  tickEconomy(state, rng.economy);
  recordRates(state);
  tickModifiers(state);
  rollEvents(state, cities, rng.events, eventNews);
  tickListings(state, cities, rng.market);
  tickLand(state, cities, rng.market);
  tickBrokers(state, (t, tone, x) => news(t, tone, x));
  tickMarket(state, cities);
  tickChains(state, cities, rng.rivals);
  tickRivals(state, cities, rng.rivals);
  tickApplicants(state, cities, rng.staff);
  tickManagerCandidates(state, cities, rng.staff);
  tickExecCandidates(state, rng.staff);
  tickPoaching(state, rng.staff, (t, tone) => news(t, tone));
  tickGrowth(state, (t, tone) => news(t, tone));
  tickTidy(state);
  for (const n of state.news.filter((n) => n.week === state.week && !weekNews.includes(n))) weekNews.push(n);
  // News about companies you have nothing in stays in this week's paper; the exchange keeps its own headlines.
  state.news = [...state.news.filter((n) => n.week !== state.week), ...weekNews.filter((n) => n.story?.section !== "markets" || !!n.story.badge)].slice(-200);
  recordStats(state, -(weekPnl.revenue ?? 0) - (diningPnl.revenue ?? 0) - (propPnl.revenue ?? 0) - (hotelPnl.revenue ?? 0) - (aiPnl.revenue ?? 0) - aiLicense - intraRent, profitOf(weekPnl) + profitOf(diningPnl) + profitOf(propPnl) + profitOf(hotelPnl) + profitOf(aiPnl), weekNews);

  for (const s of RNG_STREAMS) state.rng[s] = rng[s].state;
  ensureChains(state);
  ensureClubs(state);
  ensureLots(state);
  const reportWeek = state.week;
  recordNetWorth(state);
  const meetingsThisWeek = state.boardResults ?? [];
  state.boardResults = [];
  state.week += 1;

  const pnl = linesOf(weekPnl);
  const subs = [
    { e: state.dining ? state.entities[state.dining.companyId] : undefined, pnl: diningPnl, start: diningCashStart, icon: "🍽️" },
    { e: state.property ? state.entities[state.property.companyId] : undefined, pnl: propPnl, start: propCashStart, icon: "🏢" },
    { e: state.hotelGroup ? state.entities[state.hotelGroup.companyId] : undefined, pnl: hotelPnl, start: hotelCashStart, icon: "🏨" },
    { e: state.ai ? state.entities[state.ai.companyId] : undefined, pnl: aiPnl, start: aiCashStart, icon: "🤖" },
    { e: storeCo(state), pnl: storePnl, start: storeCashStart, icon: "🛍️" },
    { e: sportCo(state), pnl: sportPnl, start: sportCashStart, icon: "🏟️" },
    { e: airCo(state), pnl: airPnl, start: airCashStart, icon: "✈️" },
    { e: energyCo(state), pnl: energyPnl, start: energyCashStart, icon: "⚡" },
    { e: megaCo(state), pnl: megaPnl, start: megaCashStart, icon: "🏗️" },
    { e: industryCo(state), pnl: industryPnl, start: industryCashStart, icon: "🏭" },
  ].filter((x): x is { e: Entity; pnl: Partial<Record<Account, Cents>>; start: Cents; icon: string } => !!x.e);
  let group: WeekReport["group"];
  if (subs.length) {
    // Rent your own cafés and restaurants pay your property company cancels out inside the group.
    const all = (a: Account) => (weekPnl[a] ?? 0) + subs.reduce((t, x) => t + (x.pnl[a] ?? 0), 0) + (a === "revenue" ? intraRent + aiLicense + shelves : a === "rent" ? -intraRent : a === "fees" ? -aiLicense : a === "cogs" ? -shelves : 0);
    const rev = (p: Partial<Record<Account, Cents>>) => -((p.revenue ?? 0) + (p.other_income ?? 0));
    // The tax of the first company goes by what each half of it earned.
    const before = preTaxProfitOf(weekPnl), hqBefore = preTaxProfitOf(hqPnl), tax = weekPnl.corporate_tax ?? 0, hqTax = before ? Math.round(tax * (hqBefore / before)) : 0;
    if (hqTax) hqPnl.corporate_tax = hqTax;
    const cafes = Object.fromEntries((Object.keys(weekPnl) as Account[]).map((k) => [k, (weekPnl[k] ?? 0) - (hqPnl[k] ?? 0)])) as Partial<Record<Account, Cents>>;
    group = {
      revenue: rev(weekPnl) + subs.reduce((t, x) => t + rev(x.pnl), 0) - intraRent - aiLicense - shelves,
      netProfit: profitOf(weekPnl) + subs.reduce((t, x) => t + profitOf(x.pnl), 0),
      cashStart: cashStart + subs.reduce((t, x) => t + x.start, 0),
      cashEnd: company.ledger.cash + subs.reduce((t, x) => t + x.e.ledger.cash, 0),
      pnl: PNL_LABELS.filter(([a]) => all(a) !== 0).map(([a, label]) => ({ label, amount: -all(a) })),
      parts: [
        { name: company.name, icon: "☕", revenue: rev(cafes), netProfit: profitOf(cafes), cashChange: company.ledger.cash - cashStart, pnl: linesOf(cafes, "☕") },
        ...subs.map((x) => ({ name: x.e.name, icon: x.icon, revenue: rev(x.pnl), netProfit: profitOf(x.pnl), cashChange: x.e.ledger.cash - x.start, pnl: linesOf(x.pnl, x.icon), ...(x.icon === "🏟️" && myClubs(state).length ? { usual: Math.round(clubBooks(state, myClubs(state)).left / 52) } : {}) })),
        ...(Object.values(hqPnl).some(Boolean) ? [{ name: "Head office", icon: "🏛️", revenue: rev(hqPnl), netProfit: profitOf(hqPnl), cashChange: 0, pnl: linesOf(hqPnl, "🏛️") }] : []),
      ],
      ...(intraRent + aiLicense + shelves ? { between: intraRent + aiLicense + shelves } : {}),
      cashFlow: cashBridge(prev, [company, ...subs.map((x) => x.e)], profitOf(weekPnl) + subs.reduce((t, x) => t + profitOf(x.pnl), 0), state.money?.came),
    };
  }
  const soFar = endOfYear || reportWeek === 0 ? { hq: {}, between: 0 } : state.yearSoFar;
  if (soFar) {
    if (!endOfYear) { for (const k of Object.keys(hqPnl) as Account[]) soFar.hq[k] = (soFar.hq[k] ?? 0) + (hqPnl[k] ?? 0); soFar.between += group?.between ?? 0; }
    state.yearSoFar = soFar;
  }
  const report: WeekReport = {
      week: reportWeek,
      cashStart,
      cashEnd: company.ledger.cash,
      pnl,
      netProfit: profitOf(weekPnl),
      cashFlow: cashBridge(prev, [company], profitOf(weekPnl)),
      vatOwed: -company.ledger.vat_payable,
      revenue: -((weekPnl.revenue ?? 0) + (weekPnl.other_income ?? 0)),
      prevNetProfit,
      walletStart,
      walletEnd: state.entities[state.holdingId]?.ledger.cash ?? 0,
      meetings: meetingsThisWeek,
      shops: shopReports,
      group,
      news: weekNews,
      warnings,
  };
  report.digest = weekDigest(prev, state, report);
  state.digestMemo = { week: reportWeek, lines: digestLines(report), ...(group ? { parts: group.parts.map((p) => ({ icon: p.icon, net: p.netProfit, lines: p.pnl ?? [] })) } : {}) };
  const whole = group ?? report;
  closeMoneyWeek(state, { week: reportWeek, mid, revenue: whole.revenue ?? 0, profit: whole.netProfit, pnl: whole.pnl, ...(group ? { parts: group.parts.map(({ name, icon, revenue, netProfit }) => ({ name, icon, revenue, netProfit })), ...(group.between ? { between: group.between } : {}) } : {}), flow: cashBridge(books, [company, ...subs.map((x) => x.e)], whole.netProfit, state.money?.came) });
  const small = settle(state);
  if (small.length) {
    report.small = small;
    // What somebody else has done already is not a question to you any more.
    report.news = report.news.filter((n) => !small.some((x) => n.text.includes(x.title)));
    state.news = state.news.filter((n) => n.week !== reportWeek || !small.some((x) => n.text.includes(x.title)));
    if (report.digest) report.digest.agenda = agendaOf(state);
  }
  return { state, report };
}

/** Your people do the small things, as if you had pressed the button yourself after the week. */
function settle(state: GameState): SmallDone[] {
  const did = settleSmall(state, (d) => {
    let ok = true;
    rememberDeed(state, d, () => applyDecision(state, d, () => { ok = false; }, () => undefined), () => undefined);
    return ok;
  });
  if (did.length) openOwned(state);
  return did;
}

const SIGN: Partial<Record<Entity["sector"], string>> = { coffee: "☕", dining: "🍽️", property: "🏢", hotels: "🏨", ai: "🤖", stores: "🛍️", sports: "🏟️", air: "✈️", energy: "⚡", mega: "🏗️", industry: "🏭" };
/** The books of this year so far, per company as in the week report, and added up. The head office is only apart from the first full year on. */
export function yearBooks(s: GameState): { parts: { name: string; icon: string; revenue: Cents; netProfit: Cents; pnl: ReportLine[] }[]; between: Cents; revenue: Cents; netProfit: Cents; accounts: Partial<Record<Account, Cents>> } {
  const main = s.entities[s.mainCompanyId]!, hq = s.yearSoFar?.hq ?? {}, all = [main, ...Object.values(s.entities).filter((e) => e !== main && e.kind === "company" && e.shareholders[main.id] && SIGN[e.sector])];
  const rev = (p: Partial<Record<Account, Cents>>) => -((p.revenue ?? 0) + (p.other_income ?? 0)), accounts: Partial<Record<Account, Cents>> = {};
  const parts = all.map((e) => {
    const p = Object.fromEntries(PNL_LABELS.map(([a]) => [a, e.ledger[a] - (e === main ? hq[a] ?? 0 : 0)])) as Partial<Record<Account, Cents>>, icon = SIGN[e.sector] ?? "☕";
    for (const [a] of PNL_LABELS) accounts[a] = (accounts[a] ?? 0) + e.ledger[a];
    return { name: e.name, icon, revenue: rev(p), netProfit: profitOf(p), pnl: linesOf(p, icon) };
  });
  if (all.length > 1 && Object.values(hq).some(Boolean)) parts.push({ name: "Head office", icon: "🏛️", revenue: rev(hq), netProfit: profitOf(hq), pnl: linesOf(hq, "🏛️") });
  const between = s.yearSoFar?.between ?? 0;
  return { parts, between, revenue: parts.reduce((t, p) => t + p.revenue, 0) - between, netProfit: parts.reduce((t, p) => t + p.netProfit, 0), accounts };
}

/** Companies whose fixed assets are buildings, not the machines of a café. */
const BUILDERS_FOR: readonly Entity["sector"][] = ["property", "hotels", "ai", "stores", "sports", "air", "energy", "mega", "industry"];

/**
 * Explain the cash change since `prev`: result plus the items that move cash but not profit (or the other way round).
 * The first company owns the others: money it puts into them stays in the family and is not shown.
 */
function cashBridge(prev: Pick<GameState, "entities" | "mainCompanyId">, companies: readonly Entity[], profit: Cents, notes: readonly MoneyNote[] = []): ReportLine[] {
  const moved = (list: readonly Entity[], ...ks: Account[]) => list.reduce((t, e) => t + ks.reduce((q, k) => q + e.ledger[k] - (prev.entities[e.id]?.ledger[k] ?? 0), 0), 0);
  const d = (...ks: Account[]) => moved(companies, ...ks), builds = companies.filter((e) => BUILDERS_FOR.includes(e.sector)), others = companies.filter((e) => !builds.includes(e));
  const vat = -d("vat_payable");
  // What is left to pay on the day a building opens becomes a debt: that money never comes past your balance. And paying the builders off is still building.
  let direct = 0, builders = 0;
  for (const e of companies) {
    const before = prev.entities[e.id]?.loans ?? [];
    for (const l of e.loans) if (l.site && !before.some((x) => x.id === l.id)) { direct += l.principal; if (l.builder) builders += l.principal - l.balance; }
    for (const l of before) if (l.builder) builders += l.balance - (e.loans.find((x) => x.id === l.id)?.balance ?? 0);
  }
  // What was sold leaves the books with its wear, and for less than it was worth there: neither is money.
  const worn = notes.reduce((t, n) => t + (n.worn ?? 0), 0), loss = notes.reduce((t, n) => t + (n.loss ?? 0), 0);
  const stuck = notes.reduce((t, n) => t + (n.line === STUCK_LINE ? n.amount : 0), 0);
  const lines: ReportLine[] = [
    { label: "Result this week", amount: profit },
    { label: "Depreciation (costs no cash)", amount: worn - d("accum_depreciation") },
    { label: vat >= 0 ? "Sales tax still to pay" : "Sales tax paid to the tax office", amount: vat },
    { label: "Stock bought vs stock used", amount: -d("inventory") },
    { label: companies.some((e) => e.sector === "mega") ? "Buildings and big projects" : companies.some((e) => e.sector === "industry") ? "Buildings, planes and factories" : companies.some((e) => e.sector === "air" || e.sector === "energy") ? "Buildings, planes and plants" : "Buildings you build or buy", amount: direct - builders - moved(builds, "fixed_assets") - worn - loss },
    { label: "Machines, fit-outs, deposits", amount: -moved(others, "fixed_assets") - d("deposits") - stuck },
    { label: STUCK_LINE, amount: stuck },
    { label: "Shares and startups", amount: -d("investments") - moved(companies.slice(1), "equity_capital") },
    { label: "Your own shares", amount: companies[0]?.id === prev.mainCompanyId ? -moved(companies.slice(0, 1), "equity_capital") : 0 },
    { label: "Loans and credit line", amount: builders - direct - d("loans", "credit_line") },
  ];
  const cash = d("cash");
  const other = cash - lines.reduce((t, l) => t + l.amount, 0);
  if (other !== 0) lines.push({ label: "Other", amount: other });
  return lines.filter((l, i) => i === 0 || l.amount !== 0);
}
