import type { MoneyLog } from "./moneyNotes";
import type { DigestMemo, WeekDigest } from "./digest";
import type { FeatureDecision } from "./features";
import type { CafeLook } from "./looks";
import type { MonumentState } from "./monuments";
import type { Exchange, ListedBump, ListedCo, TradeKind } from "./exchange";
import type { OwnListing } from "./ipo";
import type { Fund, FundSettings } from "./funds";
import type { CaseAnswer } from "./cases";
import type { RoastTrack, Roastery } from "./roastery";
import type { ShowState } from "./shows";
import type { Counsel, Deductible, InsuranceState, LegalState, PolicyId } from "./legal";
import type { Moment, StatPoint } from "./stats";
import type { DiningState, Restaurant, RestaurantPatch, RestaurantSetup } from "./restaurant";
import type { Building, BuildingPatch, BuildingTier, Design, ModuleId, PropertyState } from "./property";
import type { FacilityId, Hotel, HotelDesign, HotelPatch, HotelState } from "./hotel";
import type { CareDecision } from "./upkeep";
import type { AiPatch, AiState, RunSize } from "./ai";
import type { ChipAim } from "./aichips";
import type { CompanyBid, GroupKind, SoldCompany } from "./bids";
import type { CompanyBoard } from "./boards";
import type { Hub, InvestKind, Startup } from "./startups";
import type { Cents } from "./money";
import type { RngState } from "./rng";

/** Binding contract between engine and UI. Extend, never silently repurpose. */
export const SCHEMA_VERSION = 50;

export type CityId =
  | "lisbon" | "madrid" | "brussels" | "paris" | "london"
  | "dubai" | "osaka" | "sydney" | "new_york" | "los_angeles";

export type DistrictKind = "old_town" | "business" | "university" | "residential" | "shopping"
  /** The quarter outside the old city, around the airport and the fields. */
  | "suburb";
export type SegmentId = "students" | "office" | "tourists" | "snobs" | "families";
export type MenuItemId =
  | "espresso" | "cappuccino" | "latte" | "filter" | "cold_brew" | "tea" | "pastry" | "sandwich";
export type BeanTier = "commodity" | "specialty" | "single_origin";
/** Kind of coffee machine, see MACHINES. */
export type MachineTier = 1 | 2 | 3 | 4 | 5 | 6;
export type DecorTier = 0 | 1 | 2 | 3;

export type EntityId = string;
export type ShopId = string;

// ───────────────────────── Accounting ─────────────────────────

export type Account =
  // assets (debit-positive)
  | "cash" | "inventory" | "fixed_assets" | "accum_depreciation" | "deposits" | "investments"
  // liabilities & equity (credit → negative balances)
  | "loans" | "credit_line" | "vat_payable" | "equity_capital" | "retained_earnings"
  // income & expenses (closed into retained earnings each year)
  | "revenue" | "cogs" | "spoilage" | "wages" | "rent" | "utilities" | "marketing"
  | "maintenance" | "depreciation" | "interest" | "corporate_tax" | "fees" | "other_income";

export const PNL_ACCOUNTS: Account[] = [
  "revenue", "other_income", "cogs", "spoilage", "wages", "rent", "utilities", "marketing",
  "maintenance", "depreciation", "interest", "fees", "corporate_tax",
];

/** Signed double-entry: debit = +, credit = −. Sum of all balances is always 0. */
export type Ledger = Record<Account, Cents>;

// ───────────────────────── Entities ─────────────────────────

/** Every business is its own legal entity with shareholders (holding owns stakes). */
export interface Entity {
  id: EntityId;
  name: string;
  kind: "holding" | "company";
  sector: "holding" | "coffee" | "dining" | "property" | "hotels" | "ai" | "stores" | "sports" | "air" | "energy" | "mega" | "industry";
  hqCity: CityId;
  /** shareholderId ("player" or an EntityId) -> shares */
  shareholders: Record<string, number>;
  sharesOutstanding: number;
  ledger: Ledger;
  /** P&L of the current quarter, used for corporate tax. */
  quarterPnl: Partial<Record<Account, Cents>>;
  taxLossCarryforward: Cents;
  loans: Loan[];
  /** Revolving credit line (kaskrediet); drawn balance is a liability. */
  creditLine: CreditLine | null;
  /** Credit rating, track record and loan covenant (operating companies). */
  credit?: CreditState;
  /** Consecutive weeks with negative cash. */
  weeksInsolvent: number;
  bankrupt: boolean;
}

export interface CreditLine {
  limit: Cents;
  drawn: Cents;
  annualRate: number;
  /** What was used at the end of the last weeks, the newest last. */
  past?: Cents[];
  /** The week in which the bank last took over a part. */
  moved?: number;
}

export interface Loan {
  id: string;
  principal: Cents;
  balance: Cents;
  annualRate: number;
  weeklyPayment: Cents;
  weeksLeft: number;
  /** Extra yearly rate charged while a covenant is breached. */
  penalty?: number;
  /** A mortgage on buildings: outside the debt covenant, limited by loan-to-value instead. */
  secured?: boolean;
  /** The building or hotel this was for: what was left to pay on the day it opened. */
  site?: string;
  /** Owed to the builders instead of the bank: no interest. */
  builder?: boolean;
  /** Made this week, when the builders were paid already: the first payment is next week. */
  fresh?: boolean;
  /** Discount that is already in `annualRate` because you own a part of the bank. */
  bankCut?: number;
  /** Already in `annualRate`: points on top, because this was credit once. Refinancing does not take them away. */
  dear?: number;
  /** The part of the world whose bank lent it, and whose rate it follows when you refinance. Without it: where the company began. */
  area?: RateArea;
}

// ───────────────────────── Credit & economy ─────────────────────────

export type CreditRating = "AAA" | "AA" | "A" | "BBB" | "BB" | "B" | "CCC" | "D";

export interface CreditWeek {
  week: number;
  revenue: Cents;
  ebitda: Cents;
  interest: Cents;
  negCash: boolean;
  /** Net profit after tax (for goals and the inbox). */
  profit?: Cents;
}

export interface CreditState {
  rating: CreditRating;
  /** Smoothed 0..100. */
  score: number;
  /** Last 52 weeks of results the bank looks at. */
  weekly: CreditWeek[];
  covenant: {
    status: "ok" | "waiver" | "breach";
    /** Consecutive failed quarterly tests. */
    breaches: number;
    lastTestWeek: number | null;
    lastRatio: number | null;
    /** Tests start a year after the first loan. */
    firstBorrowWeek: number | null;
    /** Stricter limit for debt while your loans are at a bank you own. */
    limit?: number;
  };
  history: { week: number; rating: CreditRating }[];
}

export type EconomyPhase = "expansion" | "slowdown" | "recession" | "recovery";

/** Currency areas set interest rates (the euro countries share one central bank). */
export type RateArea = "EUR" | "GBP" | "AED" | "JPY" | "AUD" | "USD";

export interface EconomyState {
  phase: EconomyPhase;
  phaseWeeks: number;
  /** World output gap, about −1 (deep recession) … +1 (boom). */
  world: number;
  /** Per country: own wobble on top of the world cycle and the resulting gap. */
  countries: Record<string, { local: number; gap: number }>;
  /** Central-bank policy rate per currency area. */
  rates: Record<RateArea, number>;
  history: { week: number; world: number }[];
}

// ───────────────────────── City & property market ─────────────────────────

export interface DistrictState {
  id: string; // `${city}:${kind}`
  city: CityId;
  kind: DistrictKind;
  name: string;
  /** Daily passers-by who are potential coffee buyers. */
  footfall: number;
  rentMultiplier: number;
  /** Number of independent rival cafés (named chain stores live in GameState.rivalChains). */
  competitors: number;
  /** The district's long-run rival count; openings/closures drift around it. */
  baseCompetitors: number;
  /** Rival average quality 0..1 and price index (1 = city norm). */
  competitorQuality: number;
  competitorPriceIndex: number;
}

export interface Listing {
  id: string;
  city: CityId;
  districtId: string;
  /** Lot on the city plan. */
  lot?: string;
  address: string;
  sizeM2: number;
  /** 0..1 — corner/main street = high. Drives awareness growth. */
  visibility: number;
  rentPerWeek: Cents;
  weeksLeft: number;
  relists: number;
  prime: boolean;
}

export type BestUse = "office" | "residential" | "mall" | "hotel";

/** Development land for the real-estate sector (build to rent out). */
export interface LandPlot {
  id: string;
  city: CityId;
  districtId: string;
  /** Lot on the city plan. */
  lot?: string;
  address: string;
  sizeM2: number;
  price: Cents;
  /** What it is for: "hotel" is land for hotels only; on all other land you build homes, offices or shops, and this suits it best. */
  bestUse: BestUse;
  weeksLeft: number;
}

export type Department = "finance" | "marketing" | "hr";

/** Rented head-office space: one floor per department. */
export interface OfficeState {
  city: CityId;
  address: string;
  rentPerFloorWeek: Cents;
  floors: { dept: Department; since: number; /** Who works there (see teams.ts). */ team?: import("./teams").OfficeTeam }[];
}

export interface Applicant {
  id: string;
  city: CityId;
  name: string;
  skill: number; // 0..1
  /** Multiplier on city barista wage they ask for. */
  wageAsk: number;
  weeksLeft: number;
}

// ───────────────────────── Shops ─────────────────────────

export interface Barista {
  id: string;
  name: string;
  skill: number;
  morale: number;
  hourlyWage: Cents;
  hoursPerWeek: number;
  weeksEmployed: number;
}

/** A store manager runs a shop: pricing, stock, staffing and small decisions. */
export interface Manager {
  id: string;
  name: string;
  skill: number; // 0..1
  hourlyWage: Cents;
  weeksEmployed: number;
  /** A star from the talent market (rivals try harder to poach them). */
  star?: boolean;
}

export interface ManagerCandidate {
  id: string;
  city: CityId;
  name: string;
  skill: number;
  wageAsk: number; // × city barista wage
  weeksLeft: number;
  star?: boolean;
  /** Career highlight shown for stars. */
  bio?: string;
}

// ───────────────────────── Growth, talent & goals ─────────────────────────

export type GrowthTier = "junior" | "senior" | "partner";

/** Expansion advisor who scouts locations and proposes new cafés. */
/** Plans a month you ask an advisor for. */
export type GrowthPace = 1 | 2 | 3 | 4;
export interface GrowthOfficer {
  id: string;
  name: string;
  tier: GrowthTier;
  /** Missing in older games: what was usual for the level. */
  pace?: GrowthPace;
  hiredWeek: number;
  /** The advisor starts to look in this week. */
  nextProposalWeek: number;
  /** Weeks in a row without a plan. */
  quiet?: number;
  /** Kinds of plan pitched lately, so the next one looks at another part of the group. */
  recent?: ProposalKind[];
  /** Last time everything on offer was too big for the group. */
  tooBig?: boolean;
  /** The week of the last plan of each kind. */
  last?: Partial<Record<ProposalKind, number>>;
  /** What you said no to, and when: it does not come back for a year. */
  refused?: Record<string, number>;
  /** Your order: every week a plan for one of the emptiest quarters, until they are full. */
  fill?: boolean;
  /** Upgrades for cafés found so far, kept until together they are worth your time (large groups). */
  notes?: import("./refit").ShopUpgrade[];
}

export type ExecRole = "cfo" | "coo" | "cmo" | "chro" | "gc" | "rep";

export type InvestorKind = "angel" | "family_office" | "vc";

export interface InvestorOffer {
  id: string;
  kind: InvestorKind;
  name: string;
  amount: Cents;
  /** Share of the company after the money comes in. */
  stake: number;
  preMoney: Cents;
  boardSeat: boolean;
  /** Revenue growth per quarter they expect. */
  targetGrowthQ: number;
  weeksLeft: number;
}

export interface Investor {
  /** Also their key in the company's shareholder register. */
  id: string;
  kind: InvestorKind;
  name: string;
  invested: Cents;
  boardSeat: boolean;
  targetGrowthQ: number;
  joinedWeek: number;
  dividends: Cents;
}

export type ResearchId = "barista_academy" | "loyalty_app" | "roasting" | "direct_trade" | "bottled_cold_brew";
export type Origin = "vietnam" | "brazil" | "india" | "colombia" | "guatemala" | "peru" | "ethiopia" | "rwanda" | "panama";
export type FarmTrait = "river" | "drying" | "machines" | "young" | "hurry";

export interface Plantation {
  id: string;
  origin: Origin;
  hectares: number;
  boughtWeek: number;
  price: Cents;
  lastHarvestKg: number;
  lastHarvestWeek: number | null;
  name?: string;
  trait?: FarmTrait;
  /** A farm from before every country had its own bean: until this week you get back what you paid. */
  fullPriceUntil?: number;
}
/** A farm for sale. */
export interface FarmOffer { id: string; origin: Origin; name: string; hectares: number; trait: FarmTrait | null; price: Cents; until: number }

/** A member of the C-suite. Their skill scales company-wide effects. */
export interface Executive {
  id: string;
  role: ExecRole;
  name: string;
  skill: number;
  salaryWeek: Cents;
  bio: string;
  hiredWeek: number;
  /** The board representative: decisions voted on, how often the board went another way than management wanted, and what the votes did to your shares. */
  record?: { votes: number; turned: number; gain: Cents; sold: number };
}

export interface ExecCandidate {
  id: string;
  role: ExecRole;
  name: string;
  skill: number;
  salaryWeek: Cents;
  bio: string;
  weeksLeft: number;
}

export type ProposalKind = "cafe" | "city" | "upgrade" | "restaurant" | "building" | "hotel" | "quarter" | "chain" | "found";
export type GroupSector = "dining" | "property" | "hotels" | "ai" | "stores" | "sports" | "air" | "energy" | "mega" | "industry";

/** A ready-to-sign expansion plan from the Growth Officer: anywhere in the group. */
export interface Proposal {
  id: string;
  week: number;
  /** What kind of plan (older saves: a café). */
  kind?: ProposalKind;
  /** Café, restaurant or new-city café: the shop unit to lease ("" otherwise). */
  listingId: string;
  city: CityId;
  fitout: Fitout;
  /** Short headline, e.g. "Restaurant · 12 Rua Augusta". */
  title?: string;
  /** Which company pays (default: the coffee company). */
  payerId?: string;
  restaurant?: { concept: import("./restaurant").Concept; cuisine: import("./restaurant").Cuisine; kitchen: 1 | 2 | 3; decor: 1 | 2 | 3; seats: number };
  buildingListingId?: string;
  plotId?: string;
  /** For kind "hotel": one that already runs, instead of a plot. */
  hotelListingId?: string;
  /** For kind "chain": the chain of stores to take over. */
  chainId?: string;
  /** For kind "upgrade": your cafés that get better, and how. */
  upgrades?: import("./refit").ShopUpgrade[];
  /** Several cafés, restaurants or running hotels in one plan, for a group that is too big for one at a time. */
  places?: { listingId: string; address: string; city: CityId; upfront: Cents; weekly: Cents; fitout?: Fitout; restaurant?: Proposal["restaurant"]; /** The place is a running hotel for sale. */ hotel?: true; /** Or a building with tenants. */ building?: true }[];
  /** For kind "quarter": the quarter outside the city where all those places are. */ districtId?: string;
  hotel?: import("./hotel").HotelDesign;
  /** For kind "city": the address of the café unit the scout picked there. */
  address?: string;
  /** For kind "found": the group company to start. */
  sector?: GroupSector;
  upfront: Cents;
  /** The officer's estimate — junior advisors can be badly wrong. */
  estWeeklyProfit: Cents;
  estVisitsPerDay: number;
  estPaybackWeeks: number | null;
  confidence: "low" | "medium" | "high";
  note: string;
}

/** A rival chain tries to hire away one of your store managers. */
export interface PoachOffer {
  id: string;
  shopId: ShopId;
  managerName: string;
  chainName: string;
  /** Raise you must match, e.g. 0.2 = +20%. */
  raise: number;
  weeksLeft: number;
}

export type PriceStrategy = "budget" | "match" | "premium";

/** Chain-wide standards that managed shops apply every week. */
export interface ChainTemplate {
  priceStrategy: PriceStrategy;
  beanTier: BeanTier;
  hoursPerDay: number;
  menu: Record<MenuItemId, boolean>;
  marketingPerWeek: Cents;
}

export interface MenuEntry {
  enabled: boolean;
  /** Customer price incl. sales tax, in cents. */
  price: Cents;
}

export interface Stock {
  beansG: number;
  milkMl: number;
  cups: number;
  food: number;
}

export interface ShopPolicy {
  /** Reorder: order up to this many days of beans & cups… */
  stockDays: number;
  /** …when stock falls below this many days (checked daily). 0 = order by hand. */
  reorderAt: number;
  /** Prepare food to match recent demand (+10%). */
  autoFood: boolean;
  /** Pastries + sandwiches prepared per day when autoFood is off (unsold spoils). */
  foodPerDay: number;
  /** Keep enough staff hours to cover opening hours (auto-hire / let go). */
  autoStaff: boolean;
}

export interface ShopKpis {
  week: number;
  visits: number;
  lostCustomers: number;
  revenueNet: Cents;
  profit: Cents;
  avgTicket: Cents;
  utilization: number;
  satisfaction: number;
  stars: number;
  stockoutRate: number;
}

export interface Shop {
  id: ShopId;
  ownerId: EntityId;
  name: string;
  city: CityId;
  districtId: string;
  /** Lot on the city plan. */
  lot?: string;
  address: string;
  sizeM2: number;
  visibility: number;
  rentPerWeek: Cents;
  status: "fitting_out" | "open" | "closed";
  weeksUntilOpen: number;
  openedWeek: number | null;
  hoursPerDay: number;
  machine: MachineTier;
  seats: number;
  decor: DecorTier;
  beanTier: BeanTier;
  menu: Record<MenuItemId, MenuEntry>;
  staff: Barista[];
  /** Unpaid hours the founder works here (only in one shop, max 60). */
  founderHours: number;
  manager: Manager | null;
  /** When managed: apply the chain template every week. */
  followTemplate: boolean;
  stock: Stock;
  policy: ShopPolicy;
  marketingPerWeek: Cents;
  /** Capitalised fit-out + equipment, and how much of it is depreciated. */
  capex: Cents;
  depreciated: Cents;
  /** Share of the district that knows the shop, 0..1. */
  awareness: number;
  /** Weighted average review score 1..5 and count. */
  rating: number;
  reviewCount: number;
  /** Rolling usage of last week, for auto-reorder. */
  lastDailyUsage: Stock;
  history: ShopKpis[];
  /** Style outside and inside. */
  look?: CafeLook;
  /** Skill of the manager who just quit (a CHRO replaces them with someone as good). */
  managerLeftSkill?: number;
}

// ───────────────────────── Rival chains & market ─────────────────────────

export type RivalArchetype = "giant" | "aggressive" | "budget" | "premium" | "specialty";

export interface RivalStore {
  id: string;
  city: CityId;
  districtId: string;
  /** Lot on the city plan. */
  lot?: string;
  openedWeek: number;
  /** Estimated customers per day last week. */
  visitsPerDay: number;
  /** Rent + staff + overheads per week; set from the first week of trading. */
  fixedWeek: Cents;
  /** Consecutive loss-making weeks. */
  weeksLoss: number;
}

/** A named AI-run coffee chain. */
export interface RivalChain {
  id: string;
  name: string;
  archetype: RivalArchetype;
  quality: number;
  basePriceIndex: number;
  /** Abstract treasury in cents (profits minus openings/campaigns). */
  cash: Cents;
  brand: Partial<Record<CityId, number>>;
  stores: RivalStore[];
  /** Active price cuts per city: factor on price and weeks left. */
  priceCuts: Partial<Record<CityId, { factor: number; weeksLeft: number }>>;
  /** First week a new price war may start. */
  warCooldownUntil: number;
  lastWeekProfit: Cents;
  status: "active" | "defunct";
}

/** Café market of one city, estimated weekly (customers per day). */
export interface CityMarket {
  week: number;
  totalPerDay: number;
  playerPerDay: number;
  independentsPerDay: number;
  chains: Record<string, number>;
  /** Your market share over time. */
  history: { week: number; share: number }[];
}

// ───────────────────────── Events & modifiers ─────────────────────────

export type ModKind =
  | "demand" | `demand:${SegmentId}` | "capacity" | "quality"
  | "beanCost" | "milkCost" | "cupCost" | "foodCost" | "utilityCost" | "wageLevel";

/** A temporary (or long-lasting) effect on shops, districts, a city or the world. */
export interface Modifier {
  kind: ModKind;
  value: number;
  weeksLeft: number;
  shopId?: ShopId;
  districtId?: string;
  city?: CityId;
  label: string;
}

/** Where an event happened. */
export interface EventTarget {
  shopId?: ShopId;
  districtId?: string;
  city?: CityId;
}

export interface PendingEvent extends EventTarget {
  id: string;
  defId: string;
  week: number;
  title: string;
  text: string;
  choices: { label: string; detail: string }[];
  /** Applied automatically if the player doesn't answer in time. */
  defaultChoice: number;
}

export interface ScheduledEvent extends EventTarget {
  defId: string;
  week: number;
}

// ───────────────────────── Game ─────────────────────────

export interface NewsItem {
  week: number;
  text: string;
  tone: "good" | "bad" | "neutral";
  /** "company" = about you; "world" = rivals, markets, city life. */
  scope?: "company" | "world";
  /** Rich newspaper story (headline, section, importance). */
  story?: Story;
}

export type StorySection = "coffee" | "markets" | "startups" | "world";
export interface Story {
  headline: string;
  body?: string;
  company?: string;
  logo?: { icon: string; color: string };
  /** Small uppercase label, e.g. the sector. */
  tag?: string;
  badge?: "hold" | "vote" | "you";
  chip?: { label: string; amount: Cents };
  section: StorySection;
  /** 0..100: what tops the paper. */
  importance: number;
  /** What the news did to the share price, or to the value of a company that is not listed (0.05 = up 5%). */
  move?: number;
  /** The story of how the week went for all shares: the branch that did best and the one that did worst. */
  sides?: { best: { label: string; change: number }; worst: { label: string; change: number } };
  /** About all shares together, not one company. */
  market?: boolean;
  startupId?: string;
  listedId?: string;
  /** What the paper prints: board votes, sales and market moves. Anything else stays out. */
  kind?: "vote" | "sale" | "market" | "other";
}

export interface PendingEffect {
  releaseWeek: number;
  companyId: string;
  question: string;
  choice: string;
  fit: number;
  voted: boolean;
  outvoted: boolean;
  /** Your board representative voted for you. */
  rep?: boolean;
  bump?: Partial<Record<"team" | "product" | "market" | "traction", number>> & { burn?: number; cashWeeks?: number; price?: number; dilute?: number };
  mood?: number;
  listed?: ListedBump;
}

/** A board decision: the verdict right after the vote (the effect follows in a later paper). */
export interface BoardOutcome {
  week: number;
  companyId: string;
  company: string;
  logo: { icon: string; color: string };
  question: string;
  choice: string;
  headline: string;
  body: string;
  votes: string;
  voted: boolean;
  outvoted: boolean;
  /** Your board representative voted for you. */
  rep?: boolean;
  valueBefore: Cents;
  valueAfter: Cents;
  refLabel?: string;
  refValue?: Cents;
  direction: "up" | "flat" | "down";
}

export interface GameState {
  schemaVersion: number;
  seed: number;
  week: number; // 0-based week index since start
  startCity: CityId;
  /** Cities where the company is active (has entered the market). */
  cities: CityId[];
  playerName: string;
  companyName: string;
  holdingId: EntityId;
  /** The founder's first operating company. */
  mainCompanyId: EntityId;
  entities: Record<EntityId, Entity>;
  districts: Record<string, DistrictState>;
  listings: Listing[];
  /** Which way of spreading offers over the city this game has seen (see `ensureLots`). */
  spread?: number;
  landPlots: LandPlot[];
  /** Office space per city; the head office is in hqCity. */
  offices: Partial<Record<CityId, OfficeState>>;
  hqCity: CityId;
  /** Your head office went to a country with another central bank; see owned.ts. */
  hqMove?: { from: RateArea; to: RateArea; week: number };
  executives: Partial<Record<ExecRole, Executive>>;
  execCandidates: ExecCandidate[];
  /** Share of revenue the CMO spends on marketing. */
  cmoBudgetPct: number;
  /** Your instructions to the C-suite. */
  execPolicy: { /** The CFO pays credit and loans back early, and leaves four weeks of costs. Off unless you ask: it is your balance. */ cfoRepay?: boolean; /** The CFO draws credit when the balance falls below zero. Off unless you ask. */ cfoBorrow?: boolean; /** The board representative brings the sale of a whole startup to you first. */ repAsks?: boolean; /** The board representative also sells shares on the exchange that look too dear. */ repShares?: boolean; /** What the board representative buys at the startup hub, and the part of your balance that may go there in four weeks. */ repBuys?: import("./rep").RepBuys; repShare?: number; cooBudgetQuarter: Cents; cooSpent: Cents; cooQuarter: number };
  /** What the CMO remembers per city (brand peak, rival stores, last campaign week). */
  ownership: { investors: Investor[]; offers: InvestorOffer[]; nextOfferWeek: number; dividendsPaid: Cents };
  /** Board per company with outside shareholders (your own company always has one). */
  boards: Record<string, CompanyBoard>;
  /** Net worth per week (last 2 years). */
  /** The rich people who want what you have. */
  moguls?: import("./moguls").MogulState;
  netWorthHistory: { week: number; total: Cents; parts: Record<string, Cents> }[];
  /** Startups at the hub: open rounds and the ones you hold. */
  startups: Record<string, Startup>;
  hub: Hub;
  /** Board decisions since the last week report. */
  boardResults: BoardOutcome[];
  /** Decision effects that show (and hit the meters/value) in a later week's paper. */
  boardPending?: PendingEffect[];
  /** The stock exchange (M5c). */
  exchange?: Exchange;
  /** Your company on the exchange (absent while it is private). */
  ownListing?: OwnListing;
  /** Listed companies you bought outright and added to your group. */
  group?: Record<string, ListedCo>;
  /** Funds your company runs for outside investors. */
  funds?: Record<string, Fund>;
  /** The fund company's office: one pin on that city's map. */
  fundHouse?: { city: CityId; since: number };
  insurance?: InsuranceState;
  legal?: LegalState;
  /** One point a week for the charts (up to 10 years). */
  stats?: StatPoint[];
  /** Your biggest moments, for the timeline. */
  timeline?: Moment[];
  /** Your restaurant company (a subsidiary of the coffee company). */
  dining?: DiningState;
  property?: PropertyState;
  /** Only in games from before version 0.36: the last week with the old, lower rents. */
  rentsUpWeek?: number;
  /** Only in games from before version 0.37: the last week with the old, lower room prices. */
  hotelsUpWeek?: number;
  hotelGroup?: HotelState;
  /** Chains of stores: your company for them, and the three chains of every city. */
  storeGroup?: import("./stores").StoreGroup;
  chains?: Record<string, import("./stores").StoreChain>;
  /** Sports: your company for them, and the three clubs of every city. */
  sportGroup?: import("./clubs").SportGroup;
  /** Your airline, and the airports that are yours. */
  air?: import("./air").AirState;
  /** Your energy company: oil fields, sun, wind and nuclear plants. */
  energy?: import("./energy").EnergyState;
  /** Your factories: building material, goods for stores, chips and planes. */
  industry?: import("./industry").IndustryState;
  /** The railway, the island and the spaceport. */
  mega?: import("./mega").MegaState; megaHint?: true;
  /** What three parliaments think of you. */
  politics?: import("./politics").PoliticsState;
  /** Bad times for the whole world: how it looks out there, and the crisis that runs now. Since 0.69. */
  crises?: import("./crisisdata").CrisesState;
  /** What is too small for you, and what your people did about it; see small.ts. */
  small?: import("./small").SmallState;
  /** The last chapter: who is number one; see crown.ts. */
  crown?: import("./crown").CrownState;
  /** The price of oil in the world. */
  oil?: import("./energydata").OilState;
  /** What the price of oil did to every company this week. */
  felt?: import("./links").Felt;
  clubs?: Record<string, import("./clubs").Club>;
  /** Football teams that went up or down, per country: the division they play in now. */
  clubMoves?: Record<string, Record<string, number>>;
  /** Hotels and packages for sale, and how well the brokers know you. */
  brokers?: import("./brokers").BrokerState;
  hotels?: Record<string, Hotel>;
  ai?: AiState;
  /** Only in games from before version 0.30.3 with an AI lab: the world market it had, which stays. */
  aiMarketFloor?: Cents;
  /** Open bids from outside buyers for your group companies: any number at once. */
  bids?: CompanyBid[];
  /** Group companies you put up for sale, and since which week. */
  onSale?: Partial<Record<GroupKind, number>>;
  /** The one-time advice of an old game to close places that stand too close together. */
  tidy?: import("./tidy").Tidy;
  /** Group companies you sold. */
  sold?: SoldCompany[];
  buildings?: Record<string, Building>;
  monuments?: MonumentState;
  /** Last week's result per line, for the week report. */
  digestMemo?: DigestMemo;
  /** This year so far, what no company's own books show: the head office inside the first company, and what the companies paid each other. */
  yearSoFar?: { hq: Partial<Record<Account, Cents>>; between: Cents };
  /** Why your balance changed: the last weeks, with every big sum by name. */
  money?: MoneyLog;
  restaurants?: Record<string, Restaurant>;
  research: { done: Partial<Record<ResearchId, number>>; current: { id: ResearchId; weeksLeft: number; spent: Cents } | null };
  /** Others who run cafés under your name. */
  franchise?: import("./franchise").FranchiseState;
  /** Your place on the rich list. */
  rich?: import("./richlist").RichState;
  /** A milestone to celebrate, and the highest one you had. */
  party?: { mark: Cents; week: number };
  /** Big moments: calls, verdicts, the bell; see shows.ts. */
  shows?: ShowState;
  topMark?: Cents;
  /** Which parts of the game show already, and the ones that appeared just now; see unlock.ts. */
  parts?: import("./unlockdata").OpenParts;
  partsNew?: import("./unlockdata").PartId[];
  /** Features you were told about, and when; see tips.ts. */
  tips?: import("./tips").TipsSeen;
  /** How you look; see avatar.ts. */
  avatar?: import("./avatar").Avatar;
  /** The trophy room, and a page for every year. */
  shelf?: import("./trophies").Trophy[];
  years?: import("./yearbook").YearPage[];
  supply: { shelves?: import("./shelves").Shelves; roastery: Roastery | null; farms: Plantation[]; forSale: FarmOffer[]; /** The list of farms has been opened once. */ farmsOpen?: boolean; greenIndex: number; /** Green beans of your own farms that wait for the roastery, in kilos. */ green: Record<BeanTier, number>; coverage: number; /** The part of each kind you roast that comes from your own farms, 0..1. */ ownShare: Record<BeanTier, number> };
  cmoMemo: { brandPeak: Partial<Record<CityId, number>>; rivalStores: Partial<Record<CityId, number>>; lastCampaign: Partial<Record<CityId, number>> };
  applicants: Applicant[];
  managerCandidates: ManagerCandidate[];
  template: ChainTemplate;
  shops: Record<ShopId, Shop>;
  rivalChains: Record<string, RivalChain>;
  economy: EconomyState;
  /** Rates over time and your own bank (see banking.ts). */
  banking?: import("./banking").BankingState;
  growthOfficer: GrowthOfficer | null;
  proposals: Proposal[];
  poachOffers: PoachOffer[];
  /** Goal id → week it was reached. */
  goals: Record<string, number>;
  market: Partial<Record<CityId, CityMarket>>;
  /** Your brand awareness per city, 0..1. */
  brand: Partial<Record<CityId, number>>;
  news: NewsItem[];
  modifiers: Modifier[];
  pendingEvents: PendingEvent[];
  scheduledEvents: ScheduledEvent[];
  /** defId → first week it may fire again. */
  eventCooldowns: Record<string, number>;
  nextId: number;
  gameOver: null | { week: number; reason: string };
  rng: Record<string, RngState>;
}

export interface NewGameOptions {
  seed: number;
  startCity: CityId;
  playerName: string;
  companyName: string;
  avatar?: import("./avatar").Avatar;
}

export interface Fitout {
  machine: MachineTier;
  decor: DecorTier;
  seats: number;
  beanTier: BeanTier;
  /** Style outside and inside (left out: the house style). */
  look?: CafeLook;
}

export type Decision =
  | FeatureDecision
  | { type: "openShop"; listingId: string; name: string; fitout: Fitout }
  | { type: "setPrice"; shopId: ShopId; item: MenuItemId; price: Cents }
  | { type: "setMenuItem"; shopId: ShopId; item: MenuItemId; enabled: boolean }
  | { type: "setBeanTier"; shopId: ShopId; tier: BeanTier }
  | { type: "setPolicy"; shopId: ShopId; policy: Partial<ShopPolicy> }
  | { type: "setHours"; shopId: ShopId; hoursPerDay: number }
  | { type: "setMarketing"; shopId: ShopId; perWeek: Cents }
  | { type: "hire"; shopId: ShopId; applicantId: string; hoursPerWeek: number }
  | { type: "fire"; shopId: ShopId; baristaId: string }
  | { type: "setFounderHours"; shopId: ShopId; hours: number }
  | { type: "upgradeMachine"; shopId: ShopId; tier: MachineTier }
  | { type: "takeLoan"; amount: Cents; years: number; /** Whose bank lends it. Left out: the country of your head office. */ area?: RateArea }
  | { type: "repayLoan"; loanId: string; amount: Cents }
  | { type: "refinanceLoan"; loanId: string }
  /** The bank takes over a part of what you use of your credit line, as much as `creditMove` says. */
  | { type: "moveCredit" }
  | { type: "hireGrowthOfficer"; tier: GrowthTier; /** Plans a month. */ pace?: GrowthPace }
  | { type: "fireGrowthOfficer" }
  /** Your answer to the one-time clean-up: these places close, the others stay. */
  | { type: "tidyUp"; close: string[] }
  | { type: "approveProposal"; proposalId: string }
  | { type: "dismissProposal"; proposalId: string }
  | { type: "askQuarter"; districtId: string }
  | { type: "fillQuarters"; on: boolean }
  | { type: "answerPoach"; offerId: string; match: boolean }
  | { type: "resolveEvent"; eventId: string; choice: number }
  | { type: "drawCredit"; amount: Cents }
  | { type: "repayCredit"; amount: Cents }
  | { type: "enterCity"; city: CityId }
  | { type: "hireManager"; shopId: ShopId; candidateId: string }
  | { type: "fireManager"; shopId: ShopId }
  | { type: "setFollowTemplate"; shopId: ShopId; on: boolean }
  | { type: "setTemplate"; template: Partial<ChainTemplate> }
  | { type: "rentOfficeFloor"; dept: Department; city: CityId }
  | { type: "closeOfficeFloor"; dept: Department; city: CityId }
  | { type: "moveHq"; city: CityId }
  | { type: "hireExecutive"; candidateId: string }
  | { type: "fireExecutive"; role: ExecRole }
  | { type: "orderStock"; shopId: ShopId; days: number }
  | { type: "setCmoBudget"; pct: number }
  | { type: "acceptInvestment"; offerId: string }
  | { type: "declineInvestment"; offerId: string }
  | { type: "buyOutInvestor"; investorId: string }
  | { type: "boardVote"; companyId: string; choices: number[] | null }
  | { type: "requestBoardItem"; companyId: string; kind: string }
  | { type: "goPublic"; float: number }
  | { type: "buyRest"; companyId: string }
  /** Buy shares of your own listed company back; they are cancelled. */
  | { type: "buyBackOwn"; shares: number }
  | { type: "mergeCompany"; companyId: string }
  | { type: "launchFund"; commit: number; settings: FundSettings; city?: CityId }
  | { type: "fundSettings"; fundId: string; settings: Partial<FundSettings> }
  | { type: "endFundInvesting"; fundId: string }
  | { type: "setInsurance"; policy: PolicyId; on: boolean; deductible?: Deductible }
  | { type: "setCounsel"; counsel: Counsel }
  | { type: "foundDining"; name: string; /** Moves money in the books at once; not needed, it pays from the balance of the group. */ capital?: Cents }
  | { type: "fundDining"; amount: Cents }
  | ({ type: "openRestaurant" } & RestaurantSetup)
  | { type: "closeRestaurant"; restaurantId: string }
  | { type: "setRestaurant"; restaurantId: string; patch: RestaurantPatch }
  | { type: "hireChef"; restaurantId: string; chefId: string }
  | { type: "hireGm"; restaurantId: string; candidateId: string | null }
  | { type: "foundProperty"; name: string; /** Moves money in the books at once; not needed, it pays from the balance of the group. */ capital?: Cents }
  | { type: "fundProperty"; amount: Cents }
  | { type: "buyLand"; plotId: string }
  /** `bank`: the bank pays the last part at the opening, for owners of a part of it. */
  | ({ type: "develop"; buildingId: string; name?: string; bank?: boolean } & Design)
  /** The bank pays the rest of a site, or of all of them ("all"). */
  | { type: "bankSite"; siteId: string }
  | { type: "repaySiteLoan"; siteId: string; amount: Cents; /** Which one, where a site has more than one debt. */ loanId?: string }
  | { type: "buyBuilding"; listingId: string }
  | { type: "buyHotel"; listingId: string }
  | { type: "buyPackage"; packId: string }
  | { type: "buyPremises"; kind: "shop" | "restaurant"; id: string }
  | { type: "setBuilding"; buildingId: string; patch: BuildingPatch }
  | { type: "renovate"; buildingId: string; module?: ModuleId; tier?: BuildingTier }
  | { type: "sellBuilding"; buildingId: string; on: boolean }
  | { type: "takeMortgage"; amount: Cents }
  | { type: "repayMortgage"; amount: Cents }
  | import("./stores").StoreDecision
  | import("./labels").LabelDecision
  | import("./clubs").ClubDecision
  | import("./air").AirDecision
  | import("./energy").EnergyDecision
  | import("./industry").IndustryDecision
  | import("./mega").MegaDecision
  | import("./aiapp").AppDecision
  | { type: "foundHotels"; name: string; /** Moves money in the books at once; not needed, it pays from the balance of the group. */ capital?: Cents }
  | { type: "fundHotels"; amount: Cents }
  | { type: "buyHotelLand"; plotId: string }
  | ({ type: "buildHotel"; hotelId: string; name?: string; bank?: boolean } & HotelDesign)
  | { type: "setHotel"; hotelId: string; patch: HotelPatch }
  | { type: "hireHotelGm"; hotelId: string; candidateId: string | null }
  | { type: "addFacility"; hotelId: string; facility: FacilityId }
  | CareDecision
  | { type: "foundAi"; name: string; /** Moves money in the books at once; not needed, it pays from the balance of the group. */ capital?: Cents }
  | { type: "fundAi"; amount: Cents }
  | { type: "setAi"; patch: AiPatch }
  | { type: "hireResearcher"; /** With `scientist`: also someone of your own team, or one of `ai.chiefs`. */ candidateId: string; scientist?: boolean }
  | { type: "fireResearcher"; researcherId: string }
  | { type: "startTraining"; size: RunSize }
  | { type: "cancelTraining" }
  | { type: "buildDatacenter"; city: CityId; gpus: number; /** With the chip you designed instead of the newest in the shops. */ own?: boolean; /** The bank pays the last part, see `buildPay`. */ bank?: boolean }
  | { type: "clearChips"; city: CityId; gpus: number; /** Which kind, see `kindMark`. */ of: string; /** Not set = sell them. */ to?: CityId; bank?: boolean }
  | { type: "swapChips"; city: CityId; gpus: number; own?: boolean; bank?: boolean } | { type: "buildPark"; city: CityId; bank?: boolean } | { type: "designChip"; name: string; aim: ChipAim; bank?: boolean }
  | { type: "answerLab"; pick: number }
  | { type: "answerRace"; pick: number }
  | { type: "pickPerk"; perk: import("./aiperks").PerkId }
  | import("./moguls").MogulDecision
  | { type: "answerDeal"; dealId: string; accept: boolean; /** For a public order. */ price?: import("./aiwork").WorkPrice }
  | { type: "answerBid"; bidId: string; accept: boolean }
  | { type: "offerCompany"; kind: GroupKind; on: boolean }
  | { type: "answerSuit"; suitId: string; how: "settle" | "fight" }
  /** Someone did you wrong: what do you do about it? */
  | { type: "answerCase"; caseId: string; how: CaseAnswer }
  | { type: "investStartup"; startupId: string; how: InvestKind }
  | { type: "tradeShares"; companyId: string; trade: TradeKind }
  | { type: "setBoardAutoVote"; companyId: string; on: boolean }
  | { type: "setBoardSelf"; companyId: string; on: boolean }
  /** The same for every startup at once, now and later. */
  | { type: "setStartupsAutoVote"; on: boolean }
  /** A startup goes to the exchange: the share of your part you sell (1, 0.5 or 0), and whether you always do that. */
  | { type: "setListing"; startupId: string; sell: number; always?: boolean }
  | { type: "startResearch"; id: ResearchId }
  | { type: "buildRoastery"; city: CityId }
  | { type: "upgradeRoastery"; track: RoastTrack }
  | { type: "buyPlantation"; offerId: string }
  | { type: "sellPlantation"; farmId: string }
  | { type: "setExecPolicy"; cfoRepay?: boolean; cfoBorrow?: boolean; repAsks?: boolean; repShares?: boolean; repBuys?: import("./rep").RepBuys; repShare?: number; cooBudgetQuarter?: Cents };

export interface ReportLine {
  label: string;
  amount: Cents;
}

export interface WeekReport {
  week: number;
  cashStart: Cents;
  cashEnd: Cents;
  /** Company-wide P&L for the week (positive = income). */
  pnl: ReportLine[];
  netProfit: Cents;
  /** Why cash moved differently from the result (cash flow bridge). */
  cashFlow?: ReportLine[];
  revenue?: Cents;
  prevNetProfit?: Cents;
  walletStart?: Cents;
  walletEnd?: Cents;
  meetings?: BoardOutcome[];
  /** Sales tax collected and still owed; paid at the end of the quarter. */
  vatOwed?: Cents;
  shops: { shopId: ShopId; name: string; kpis: ShopKpis }[];
  /** With more than one operating company: the group's combined figures and the split per company. */
  group?: {
    revenue: Cents; netProfit: Cents; cashStart: Cents; cashEnd: Cents; pnl: ReportLine[];
    /** Why the cash of the whole group moved differently from its result. */
    cashFlow?: ReportLine[];
    parts: { name: string; icon: string; revenue: Cents; netProfit: Cents; cashChange: Cents; /** Its own sales and costs, in the words of its trade. */ pnl?: ReportLine[]; /** What an average week of the past year brought, where weeks go up and down with the season. */ usual?: Cents }[];
    /** Rent and licences your companies pay each other: in their sales and in their costs, not in those of the group. */ between?: Cents;
  };
  news: NewsItem[];
  warnings: string[];
  /** Small things your people settled without you. */
  small?: import("./small").SmallDone[];
  /** Movers, agenda and how your people did. */
  digest?: WeekDigest;
}
