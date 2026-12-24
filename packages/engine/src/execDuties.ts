import { cents, mulRate, type Cents } from "./money";
import { CITIES } from "./data/cities";
import { MACHINES, MENU_IDS } from "./data/menu";
import { monthOf } from "./calendar";
import { expense, post } from "./ledger";
import { covenantLimit, leverageRatio, ratingOf } from "./credit";
import { drawCredit, refinanceLoan, refinanceRate, repayCredit, repayLoan } from "./finance";
import { refPrice, shopQualities } from "./shop";
import { answerPoach, marketWageMult } from "./talent";
import { managerWeeklyCost } from "./managers";
import { execPayroll } from "./execs";
import { groupMoney, managersPay } from "./groupCash";
import type { CityId, Entity, ExecRole, Executive, GameState, MenuItemId, NewsItem, Shop } from "./types";

type Say = (t: string, tone: NewsItem["tone"]) => void;

export const DEFAULT_EXEC_POLICY = { cfoBufferWeeks: 4, cooBudgetQuarter: 2_500_000, cooSpent: 0, cooQuarter: 0 };

const policy = (s: GameState) => (s.execPolicy ??= { ...DEFAULT_EXEC_POLICY });
const ownOpen = (s: GameState) => Object.values(s.shops).filter((x) => x.status === "open" && x.ownerId === s.mainCompanyId);
const shortName = (s: GameState, shop: Shop) => shop.name.replace(`${s.companyName} · `, "");

// ───────────────────────── Events ─────────────────────────

/** Which executive answers which decision event. */
export const EXEC_EVENTS: Record<string, ExecRole> = {
  landlord_extension: "cfo", slip_claim: "gc",
  descaling: "coo", inspection: "coo", noise_complaint: "coo",
  bad_review_viral: "cmo", coffee_award: "cmo", delivery_app: "cmo", charity: "cmo", film_crew: "cmo",
  star_offer: "chro", training_request: "chro", staff_party: "chro", union_talk: "chro",
};

/** The executive who will answer this event, if you have one. */
export const eventHandler = (s: GameState, defId: string): Executive | undefined => {
  const role = EXEC_EVENTS[defId];
  return role ? s.executives?.[role] : undefined;
};

/** Experienced executives take the proactive answer; weaker ones play safe (the default). */
export const execChoice = (e: Executive, choices: number, defaultChoice: number) => (e.skill >= 0.45 || choices === 1 ? 0 : defaultChoice);

// ───────────────────────── CFO ─────────────────────────

/** Rough weekly cash the company needs to keep running (rent, wages, executives, loan payments). */
export function weeklyFixedCosts(s: GameState): Cents {
  const co = s.entities[s.mainCompanyId]!;
  let c = execPayroll(s) + co.loans.reduce((a, l) => a + l.weeklyPayment, 0);
  for (const shop of ownOpen(s)) {
    const city = CITIES[shop.city];
    c += shop.rentPerWeek + managerWeeklyCost(shop);
    c += mulRate(shop.staff.reduce((a, b) => a + b.hourlyWage * b.hoursPerWeek, 0), 1 + city.employerPayrollTax);
  }
  return c;
}

export const cashBuffer = (s: GameState) => weeklyFixedCosts(s) * policy(s).cfoBufferWeeks;
export const covenantAtRisk = (co: Entity) => co.loans.length > 0 && leverageRatio(co) > covenantLimit(co) * 0.85;

/** Only when you ask for it: the CFO fills a balance below zero from the credit line. It pays bills, never a purchase, so what you can spend stays what you have. */
export function cfoCovers(s: GameState, co: Entity, say: Say): void {
  const cfo = s.executives?.cfo, cl = co.creditLine, short = -groupMoney(s);
  if (!cfo || !policy(s).cfoBorrow || !cl || short <= 0) return;
  const before = cl.drawn;
  if (drawCredit(co, Math.ceil(short / 1000_00) * 1000_00)) return;
  const still = -groupMoney(s);
  say(`💼 ${cfo.name} (CFO) took ${fmt(cl.drawn - before)} from the credit line, because the bills were ${fmt(short)} more than you had.${still > 0 ? ` The line is full now, and you are still ${fmt(still)} short.` : ""}`, still > 0 ? "bad" : "neutral");
}

export function runCfo(s: GameState, co: Entity, say: Say): void {
  const cfo = s.executives?.cfo;
  if (!cfo) return;
  const buffer = cashBuffer(s);
  const did: string[] = [];
  const breach = co.credit?.covenant.status === "breach";

  // The CFO never borrows for a buffer, and pays back early only when you ask: money you borrowed to buy something must still be there next week.
  const cl = co.creditLine, repay = !!policy(s).cfoRepay;
  if (repay && cl && cl.drawn > 0 && co.ledger.cash > buffer * 1.5) {
    const before = cl.drawn;
    if (!repayCredit(co, Math.min(cl.drawn, co.ledger.cash - Math.round(buffer * 1.2)))) did.push(`repaid ${fmt(before - cl.drawn)} on the credit line`);
  }

  // Loans: refinance when cheaper, prepay with spare cash.
  if (!breach && co.credit?.covenant.status !== "waiver") {
    for (const l of co.loans) {
      const old = l.annualRate;
      if (refinanceRate(s, co, l) <= old - 0.005) {
        const r = refinanceLoan(s, co, l.id);
        if (typeof r === "number") did.push(`refinanced a loan from ${(old * 100).toFixed(1)}% to ${(r * 100).toFixed(1)}%`);
      }
    }
  }
  const atRisk = covenantAtRisk(co);
  if (repay && !atRisk && co.ledger.cash > buffer * 3 && co.loans.length && !(cl && cl.drawn > 0)) {
    const loan = [...co.loans].sort((a, b) => b.annualRate - a.annualRate)[0]!;
    const pay = Math.min(loan.balance, co.ledger.cash - buffer * 2);
    if (pay > 0 && !repayLoan(co, loan.id, pay)) did.push(`paid ${fmt(pay)} off a ${(loan.annualRate * 100).toFixed(1)}% loan early`);
  }
  if (did.length) say(`💼 ${cfo.name} (CFO) ${did.join(", ")}.`, "neutral");
}

// ───────────────────────── COO ─────────────────────────

export function runCoo(s: GameState, co: Entity, say: Say): void {
  const coo = s.executives?.coo;
  if (!coo) return;
  const p = policy(s);
  const quarter = Math.floor(s.week / 13);
  if (p.cooQuarter !== quarter) { p.cooQuarter = quarter; p.cooSpent = 0; }
  const holdBack = covenantAtRisk(co);
  for (const shop of ownOpen(s)) {
    const h = shop.history.slice(-8);
    const last = h.at(-1);
    if (!last) continue;
    const name = shortName(s, shop);
    // Stock-outs → order earlier and more.
    if (last.stockoutRate > 0.03 && !shop.manager) {
      shop.policy.reorderAt = Math.min(5, Math.max(2, (shop.policy.reorderAt || 1) + 1));
      shop.policy.stockDays = Math.min(14, shop.policy.stockDays + 2);
      say(`⚙️ ${coo.name} (COO) tightened restocking at ${name} after a stock-out.`, "neutral");
    }
    // Queues out the door two weeks running → bigger machine.
    const busy = h.slice(-2);
    if (busy.length === 2 && busy.every((k) => k.utilization > 0.9) && shop.machine < 3 && !holdBack) {
      const tier = (shop.machine + 1) as 2 | 3;
      const cost = cents(MACHINES[tier].cost * Math.sqrt(CITIES[shop.city].constructionIndex));
      if (p.cooSpent + cost <= p.cooBudgetQuarter && managersPay(s, co, cost, 2)) {
        post(co, [["fixed_assets", cost], ["cash", -cost]]);
        shop.capex += cost;
        shop.machine = tier;
        p.cooSpent += cost;
        say(`⚙️ ${coo.name} (COO) installed a ${MACHINES[tier].label} at ${name} (${fmt(cost)}) — queues were too long.`, "good");
      }
    }
    // Losing money on empty hours → trim them.
    const weeksOpen = shop.openedWeek === null ? 0 : s.week - shop.openedWeek;
    if (weeksOpen > 20 && h.length === 8 && h.every((k) => k.profit < 0) && last.utilization < 0.4 && shop.hoursPerDay > 8 && !shop.followTemplate) {
      shop.hoursPerDay -= 1;
      say(`⚙️ ${coo.name} (COO) cut ${name}'s opening hours to ${shop.hoursPerDay}h — it kept losing money on quiet hours.`, "neutral");
    }
  }
}

// ───────────────────────── CMO ─────────────────────────

const WARM: Record<"north" | "south", number[]> = { north: [4, 5, 6, 7, 8], south: [10, 11, 0, 1, 2] };

/** Weighted rival price level and quality in a city (1 = city norm). */
function rivalPosition(s: GameState, city: CityId): { price: number; quality: number; war: number } {
  let w = 0, price = 0, quality = 0, war = 1;
  for (const c of Object.values(s.rivalChains ?? {})) {
    if (c.status !== "active") continue;
    const n = c.stores.filter((x) => x.city === city).length;
    if (!n) continue;
    const cut = c.priceCuts[city]?.factor ?? 1;
    war = Math.min(war, cut);
    price += n * c.basePriceIndex * cut; quality += n * c.quality; w += n;
  }
  return w ? { price: price / w, quality: quality / w, war } : { price: 1, quality: 0.55, war: 1 };
}

function cmoPrices(s: GameState, cmo: Executive, shop: Shop): void {
  const city = CITIES[shop.city];
  const r = rivalPosition(s, shop.city);
  const q = shopQualities(shop, s).quality;
  // Charge for quality above the rivals; meet a price war halfway.
  let target = Math.min(1.3, Math.max(0.85, r.price * (1 + 0.5 * (q - r.quality))));
  if (r.war < 1) target *= 1 - (1 - r.war) * 0.5;
  for (const id of MENU_IDS) {
    const ref = refPrice(city, id);
    const cur = shop.menu[id].price / ref;
    const next = cur + (target - cur) * (0.5 + 0.5 * cmo.skill);
    shop.menu[id].price = Math.round((ref * next) / 10) * 10;
  }
}

function cmoMenu(s: GameState, shop: Shop): string[] {
  const warm = WARM[CITIES[shop.city].hemisphere].includes(monthOf(s.week));
  const officeNear = ["business", "shopping", "university"].includes(s.districts[shop.districtId]?.kind ?? "");
  const want: Partial<Record<MenuItemId, boolean>> = { cold_brew: warm, sandwich: officeNear };
  const changed: string[] = [];
  for (const [id, on] of Object.entries(want) as [MenuItemId, boolean][]) {
    if (shop.menu[id].enabled !== on) { shop.menu[id].enabled = on; changed.push(`${on ? "added" : "dropped"} ${id.replace("_", " ")}`); }
  }
  return changed;
}

export function runCmo(s: GameState, co: Entity, say: Say): void {
  const cmo = s.executives?.cmo;
  if (!cmo) return;
  const memo = (s.cmoMemo ??= { brandPeak: {}, rivalStores: {}, lastCampaign: {} });
  const open = ownOpen(s);
  for (const shop of open) {
    cmoPrices(s, cmo, shop);
    const changes = cmoMenu(s, shop);
    if (changes.length) say(`📣 ${cmo.name} (CMO) ${changes.join(" and ")} at ${shortName(s, shop)}.`, "neutral");
  }
  for (const city of new Set(open.map((x) => x.city))) {
    const brand = s.brand?.[city] ?? 0;
    const rivals = Object.values(s.rivalChains ?? {}).reduce((a, c) => a + (c.status === "active" ? c.stores.filter((x) => x.city === city).length : 0), 0);
    const peak = Math.max(memo.brandPeak[city] ?? 0, brand);
    const slipping = brand < peak - 0.03;
    const newRival = rivals > (memo.rivalStores[city] ?? rivals);
    memo.brandPeak[city] = peak;
    memo.rivalStores[city] = rivals;
    if (!(slipping || newRival) || s.week - (memo.lastCampaign[city] ?? -99) < 12) continue;
    const shops = open.filter((x) => x.city === city);
    const weekRevenue = shops.reduce((a, x) => a + (x.history.at(-1)?.revenueNet ?? 0), 0);
    const cost = Math.max(cents(CITIES[city].cappuccinoPrice * 250), Math.round(weekRevenue * 0.25));
    if (covenantAtRisk(co) || !managersPay(s, co, cost, 2)) continue;
    expense(co, "marketing", cost);
    const lift = 0.03 + 0.04 * cmo.skill;
    s.brand[city] = Math.min(0.95, brand + lift);
    for (const x of shops) x.awareness = Math.min(1, x.awareness + lift);
    memo.lastCampaign[city] = s.week;
    say(`📣 ${cmo.name} (CMO) ran a ${fmt(cost)} campaign in ${CITIES[city].name} — ${newRival ? "a rival opened nearby" : "the brand was slipping"}.`, "good");
  }
}

/** With a CMO, managers no longer set prices or the menu. */
export const cmoRunsPricing = (s: GameState) => !!s.executives?.cmo;

// ───────────────────────── CHRO ─────────────────────────

export function runChro(s: GameState, co: Entity, say: Say): void {
  const chro = s.executives?.chro;
  if (!chro) return;
  // Poaching offers: keep the good ones.
  for (const o of [...(s.poachOffers ?? [])]) {
    const m = s.shops[o.shopId]?.manager;
    if (!m) continue;
    const keep = m.star || m.skill >= 0.75 - 0.15 * chro.skill;
    answerPoach(s, o.id, keep);
    say(keep
      ? `🤝 ${chro.name} (CHRO) matched ${o.chainName}'s offer — ${o.managerName} stays (+${Math.round(o.raise * 100)}%).`
      : `🤝 ${chro.name} (CHRO) let ${o.managerName} go to ${o.chainName}; a replacement is on the way.`, "neutral");
  }
  let raises = 0, bonuses = 0;
  for (const shop of Object.values(s.shops)) {
    if (shop.ownerId !== co.id || shop.status !== "open") continue;
    const wage = CITIES[shop.city].baristaWageHourly;
    for (const b of shop.staff) {
      const market = cents(wage * (0.95 + b.skill * 0.45));
      if (b.hourlyWage < market * 0.97) { b.hourlyWage = market; b.morale = Math.min(1, b.morale + 0.05); raises++; }
      if (b.morale < 0.45) {
        expense(co, "wages", mulRate(b.hourlyWage * b.hoursPerWeek, 1 + CITIES[shop.city].employerPayrollTax));
        b.morale = Math.min(1, b.morale + 0.15);
        bonuses++;
      }
    }
    const m = shop.manager;
    if (m) {
      const market = cents(wage * marketWageMult(m.skill, m.star));
      if (m.hourlyWage < market * 0.97) { m.hourlyWage = market; raises++; }
    }
  }
  if (raises || bonuses) say(`🤝 ${chro.name} (CHRO) ${[raises && `raised ${raises} wage${raises > 1 ? "s" : ""} to market`, bonuses && `paid ${bonuses} morale bonus${bonuses > 1 ? "es" : ""}`].filter(Boolean).join(" and ")}.`, "neutral");
}

const fmt = (c: Cents) => (c / 100).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
