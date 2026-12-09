import { cents, type Cents } from "./money";
import { Rng } from "./rng";
import { post } from "./ledger";
import { leverageRatio, trailing } from "./credit";
import { EXEC_ROLES, fireExecutive } from "./execs";
import { PNL_ACCOUNTS, type BoardItem, type Entity, type GameState, type Investor, type InvestorKind, type InvestorOffer, type NewsItem } from "./types";

type Say = (t: string, tone: NewsItem["tone"]) => void;

// ───────────────────────── Valuation ─────────────────────────

const debtOf = (e: Entity): Cents => e.loans.reduce((a, l) => a + l.balance, 0) + (e.creditLine?.drawn ?? 0);

/** Growth of revenue over the last 13 weeks vs the 13 before (null without half a year of history). */
export function quarterGrowth(e: Entity): number | null {
  const w = e.credit?.weekly ?? [];
  if (w.length < 26) return null;
  const sum = (a: typeof w) => a.reduce((x, y) => x + y.revenue, 0);
  const prev = sum(w.slice(-26, -13)), cur = sum(w.slice(-13));
  return prev > 0 ? cur / prev - 1 : null;
}

/**
 * What the company is worth to an investor: a multiple of a year's EBITDA (higher when growing),
 * never below what its assets are worth, minus debt plus cash.
 */
export function valuation(s: GameState) {
  const co = s.entities[s.mainCompanyId]!;
  const t = trailing(co);
  const l = co.ledger;
  const assets = l.fixed_assets + l.accum_depreciation + l.inventory + l.deposits;
  const g = quarterGrowth(co) ?? 0;
  const multiple = t.weeks >= 13 ? Math.round(Math.min(11, Math.max(4, 6 + g * 25)) * 10) / 10 : 0;
  const ev = Math.max(assets, t.ebitda * multiple);
  const debt = debtOf(co);
  const equity = Math.max(0, ev - debt + Math.max(0, l.cash));
  return { ebitda: t.ebitda, multiple, assets, ev, debt, cash: l.cash, equity, growth: g };
}

export const stakeOf = (e: Entity, holder: string) => (e.shareholders[holder] ?? 0) / e.sharesOutstanding;

// ───────────────────────── Investors ─────────────────────────

const KINDS: Record<InvestorKind, { label: string; icon: string; stake: [number, number]; price: [number, number]; board: boolean; target: number; min: Cents; max: Cents; names: string[]; pitch: string }> = {
  angel: { label: "Angel investor", icon: "😇", stake: [0.05, 0.12], price: [0.85, 1.05], board: false, target: 0, min: cents(40_000), max: cents(300_000),
    names: ["Margot Lefèvre", "Tom Ashby", "Rui Monteiro", "Yuki Sato", "Elena Petrova"], pitch: "A former café owner who likes what you're doing. Money, advice now and then, no seat at the table." },
  family_office: { label: "Family office", icon: "🏛️", stake: [0.1, 0.2], price: [0.95, 1.1], board: true, target: 0.03, min: cents(75_000), max: cents(3_000_000),
    names: ["Van Aerde Family Office", "Casa Albuquerque Capital", "Hartwell Trust", "Nakagawa Holdings"], pitch: "Patient money from an old family fortune. Takes a board seat, wants steady growth (+3% a quarter) and dividends." },
  vc: { label: "Venture capital", icon: "🚀", stake: [0.15, 0.3], price: [1.05, 1.35], board: true, target: 0.1, min: cents(250_000), max: cents(20_000_000),
    names: ["Northbeam Ventures", "Copperline Partners", "Redfern Growth", "Atlas Peak Capital"], pitch: "Pays the best price but wants a board seat and fast growth (+10% revenue a quarter). Not interested in dividends." },
};
export const INVESTOR_KINDS = KINDS;
/** You keep control: the holding never goes below this. */
export const MIN_CONTROL = 0.51;

const openCafes = (s: GameState) => Object.values(s.shops).filter((x) => x.status === "open" && x.ownerId === s.mainCompanyId).length;

export function investorsLocked(s: GameState): string | null {
  const co = s.entities[s.mainCompanyId]!;
  if (openCafes(s) < 3) return "Investors start calling once you run 3 cafés.";
  if ((co.credit?.weekly.length ?? 0) < 26) return "Investors want to see half a year of results first.";
  return null;
}

/** Every couple of months, an investor or two makes an offer (while you keep control). */
export function tickInvestors(s: GameState, say: Say): void {
  const o = s.ownership;
  o.offers = o.offers.filter((x) => (x.weeksLeft -= 1) > 0);
  if (investorsLocked(s) || s.week < o.nextOfferWeek || o.offers.length >= 2) return;
  const rng = Rng.fromSeed(s.seed, `inv:${s.week}`);
  o.nextOfferWeek = s.week + rng.int(8, 14);
  const co = s.entities[s.mainCompanyId]!;
  const v = valuation(s);
  if (v.equity <= 0) return;
  const free = stakeOf(co, s.holdingId) - MIN_CONTROL;
  const kinds: InvestorKind[] = ["angel", "family_office"];
  if (v.growth > 0.05) kinds.push("vc", "vc");
  const kind = rng.pick(kinds);
  const k = KINDS[kind];
  const pre = Math.round(v.equity * rng.range(...k.price));
  let stake = Math.min(rng.range(...k.stake), free * 0.95);
  let amount = Math.round((pre * stake) / (1 - stake));
  amount = Math.min(k.max, amount);
  if (amount < k.min || stake < 0.02) return;
  stake = amount / (pre + amount);
  const offer: InvestorOffer = {
    id: `offer${s.nextId++}`, kind, name: rng.pick(k.names), amount, stake, preMoney: pre,
    boardSeat: k.board, targetGrowthQ: k.target, weeksLeft: 4,
  };
  o.offers.push(offer);
  say(`${k.icon} ${offer.name} offers ${fmt(amount)} for ${pct(stake)} of ${co.name} (valuing it at ${fmt(pre)} before the money).`, "good");
}

export function acceptInvestment(s: GameState, offerId: string, say: Say): string | null {
  const o = s.ownership;
  const offer = o.offers.find((x) => x.id === offerId);
  if (!offer) return "That offer has expired.";
  const co = s.entities[s.mainCompanyId]!;
  const newShares = Math.round((co.sharesOutstanding * offer.stake) / (1 - offer.stake));
  if ((co.shareholders[s.holdingId] ?? 0) / (co.sharesOutstanding + newShares) < MIN_CONTROL - 1e-9) return "You would lose control of the company.";
  const id = `inv${s.nextId++}`;
  co.shareholders[id] = newShares;
  co.sharesOutstanding += newShares;
  post(co, [["cash", offer.amount], ["equity_capital", -offer.amount]]);
  const inv: Investor = { id, kind: offer.kind, name: offer.name, invested: offer.amount, boardSeat: offer.boardSeat, targetGrowthQ: offer.targetGrowthQ, joinedWeek: s.week, dividends: 0 };
  o.investors.push(inv);
  o.offers = o.offers.filter((x) => x !== offer);
  if (inv.boardSeat && !o.board) {
    o.board = { confidence: 60, agenda: [], history: [] };
    say(`🏛️ ${inv.name} takes a seat on your new board of directors. The board meets every quarter.`, "neutral");
  }
  return null;
}

/** Buy an investor out at today's value plus a 20% premium. */
export function buyoutPrice(s: GameState, investorId: string): Cents {
  const co = s.entities[s.mainCompanyId]!;
  return Math.round(valuation(s).equity * stakeOf(co, investorId) * 1.2);
}

export function buyOutInvestor(s: GameState, investorId: string): string | null {
  const o = s.ownership;
  const inv = o.investors.find((x) => x.id === investorId);
  if (!inv) return "Investor not found.";
  const co = s.entities[s.mainCompanyId]!;
  const price = buyoutPrice(s, investorId);
  if (co.ledger.cash < price) return "Not enough cash in the company.";
  post(co, [["cash", -price], ["equity_capital", price]]);
  co.sharesOutstanding -= co.shareholders[investorId] ?? 0;
  delete co.shareholders[investorId];
  o.investors = o.investors.filter((x) => x !== inv);
  if (!o.investors.some((x) => x.boardSeat)) o.board = null;
  return null;
}

// ───────────────────────── Dividends ─────────────────────────

/** Profit you may pay out: retained earnings plus this year's result so far. */
export function distributable(e: Entity): Cents {
  const pnl = PNL_ACCOUNTS.reduce((a, k) => a + e.ledger[k], 0);
  return Math.max(0, -(e.ledger.retained_earnings + pnl));
}

export function payDividend(s: GameState, amount: Cents, say: Say): string | null {
  const co = s.entities[s.mainCompanyId]!;
  const holding = s.entities[s.holdingId]!;
  if (amount <= 0) return "Pick an amount.";
  if (amount > distributable(co)) return `You can only pay out profits: at most ${fmt(distributable(co))}.`;
  if (amount > co.ledger.cash) return "Not enough cash.";
  post(co, [["retained_earnings", amount], ["cash", -amount]]);
  const toHolding = Math.round(amount * stakeOf(co, s.holdingId));
  post(holding, [["cash", toHolding], ["other_income", -toHolding]]);
  for (const inv of s.ownership.investors) inv.dividends += Math.round(amount * stakeOf(co, inv.id));
  s.ownership.dividendsPaid += amount;
  s.ownership.quarterDividend += amount;
  say(`💸 ${co.name} paid a ${fmt(amount)} dividend: ${fmt(toHolding)} to your holding${amount > toHolding ? `, ${fmt(amount - toHolding)} to investors` : ""}.`, "good");
  return null;
}

// ───────────────────────── Board ─────────────────────────

export const boardTarget = (s: GameState) => s.ownership.board?.targetOverride ?? Math.max(0, ...s.ownership.investors.filter((x) => x.boardSeat).map((x) => x.targetGrowthQ));
/** Below this the board blocks new loans and executive hires. */
export const BOARD_VETO = 30;
export const boardVeto = (s: GameState) => (s.ownership?.board?.confidence ?? 100) < BOARD_VETO;

function lastQuarterProfit(e: Entity): Cents {
  return (e.credit?.weekly ?? []).slice(-13).reduce((a, x) => a + (x.profit ?? 0), 0);
}

function agendaFor(s: GameState): BoardItem[] {
  const co = s.entities[s.mainCompanyId]!;
  const out: BoardItem[] = [];
  const profitQ = lastQuarterProfit(co);
  const wantsDividend = s.ownership.investors.some((x) => x.boardSeat && x.kind === "family_office");
  if (profitQ > 0 && wantsDividend) {
    const amt = Math.min(distributable(co), Math.round(profitQ * 0.3));
    if (amt > 0) out.push({ id: `b${s.nextId++}`, kind: "dividend", title: "Dividend", amount: amt,
      text: `The family office asks for a dividend of ${fmt(amt)} (30% of last quarter's profit).`,
      options: ["Pay it", "Reinvest instead"], weeksLeft: 4 });
  }
  const lev = leverageRatio(co);
  if (lev > 2.5 && Number.isFinite(lev)) {
    const amt = Math.min(Math.max(0, co.ledger.cash - cents(10_000)), Math.round(debtOf(co) * 0.2));
    if (amt > 0) out.push({ id: `b${s.nextId++}`, kind: "debt", title: "Debt level", amount: amt,
      text: `Debt is ${lev.toFixed(1)}× a year's EBITDA. The board wants ${fmt(amt)} paid back now.`, options: ["Pay it down", "Keep the debt"], weeksLeft: 4 });
  }
  const execs = EXEC_ROLES.filter((r) => s.executives?.[r]);
  const missed = (s.ownership.board?.history.at(-1)?.met ?? true) === false;
  if (execs.length && missed) {
    const weakest = [...execs].sort((a, b) => s.executives[a]!.skill - s.executives[b]!.skill)[0]!;
    const e = s.executives[weakest]!;
    out.push({ id: `b${s.nextId++}`, kind: "exec", title: "C-suite review", role: weakest,
      text: `You missed the growth target. The board questions the cost of ${e.name} (${weakest.toUpperCase()}, skill ${Math.round(e.skill * 100)}).`,
      options: ["Keep the team", `Let ${e.name.split(" ")[0]} go`], weeksLeft: 4 });
  }
  out.push({ id: `b${s.nextId++}`, kind: "plan", title: "Plan for next quarter",
    text: `Investors expect revenue +${pct(boardTarget(s))} this quarter. You can promise more.`,
    options: [`Stick to +${pct(boardTarget(s))}`, `Promise +${pct(boardTarget(s) + 0.06)}`], weeksLeft: 4 });
  return out.slice(0, 3);
}

function bump(s: GameState, d: number) {
  const b = s.ownership.board!;
  b.confidence = Math.round(Math.min(100, Math.max(0, b.confidence + d)));
}

/** Apply your answer (or the default when you let it lapse). */
export function boardVote(s: GameState, itemId: string, option: number, say: Say, lapsed = false): string | null {
  const b = s.ownership.board;
  const item = b?.agenda.find((x) => x.id === itemId);
  if (!b || !item) return "That agenda item is closed.";
  b.agenda = b.agenda.filter((x) => x !== item);
  const co = s.entities[s.mainCompanyId]!;
  if (lapsed) bump(s, -5);
  switch (item.kind) {
    case "dividend":
      if (option === 0 && !payDividend(s, item.amount!, say)) bump(s, 8);
      else bump(s, (quarterGrowth(co) ?? 0) >= boardTarget(s) ? 0 : -6);
      break;
    case "debt": {
      if (option === 0) {
        let left = Math.min(item.amount!, co.ledger.cash);
        if (co.creditLine && co.creditLine.drawn > 0) { const x = Math.min(left, co.creditLine.drawn); co.creditLine.drawn -= x; post(co, [["cash", -x], ["credit_line", x]]); left -= x; }
        for (const l of [...co.loans].sort((a, c) => c.annualRate - a.annualRate)) { if (left <= 0) break; const x = Math.min(left, l.balance); l.balance -= x; post(co, [["cash", -x], ["loans", x]]); left -= x; }
        co.loans = co.loans.filter((l) => l.balance > 0);
        bump(s, 6);
      } else bump(s, -6);
      break;
    }
    case "exec":
      if (option === 1 && item.role) { fireExecutive(s, co, item.role); bump(s, 5); }
      else bump(s, -3);
      break;
    case "plan":
      b.targetOverride = option === 1 ? boardTarget(s) + 0.06 : undefined;
      bump(s, option === 1 ? 4 : 0);
      break;
  }
  if (!lapsed) say(`🏛️ Board: ${item.title} — you chose "${item.options[option]}". Confidence ${b.confidence}.`, "neutral");
  return null;
}

/** Weekly: lapse old agenda items. Quarter end: review growth, set the new agenda. */
export function runBoard(s: GameState, endOfQuarter: boolean, say: Say): void {
  const b = s.ownership?.board;
  if (!b) return;
  for (const item of [...b.agenda]) if ((item.weeksLeft -= 1) <= 0) boardVote(s, item.id, item.kind === "plan" ? 0 : 1, say, true);
  if (!endOfQuarter) return;
  const co = s.entities[s.mainCompanyId]!;
  const g = quarterGrowth(co);
  const target = boardTarget(s);
  let d = 0;
  let line = "";
  if (g !== null) {
    const met = g >= target;
    d += met ? 8 : g >= target - 0.05 ? -5 : -12;
    line = `Revenue ${g >= 0 ? "+" : ""}${pct(g)} vs a target of +${pct(target)}${met ? " ✓" : " ✗"}`;
    b.history.push({ week: s.week, growth: g, target, met });
    if (b.history.length > 12) b.history.shift();
  }
  if (s.ownership.quarterDividend > 0) d += 4;
  if (co.credit?.covenant.status === "breach") d -= 10;
  const was = b.confidence;
  bump(s, d);
  b.targetOverride = undefined;
  s.ownership.quarterDividend = 0;
  b.agenda = agendaFor(s);
  say(`🏛️ Board meeting. ${line ? line + ". " : ""}Confidence ${was} → ${b.confidence}.${b.confidence < BOARD_VETO ? " The board now blocks new loans and executive hires." : ""} ${b.agenda.length} item${b.agenda.length === 1 ? "" : "s"} on the agenda.`, b.confidence >= was ? "good" : "bad");
}

export function newOwnership(): GameState["ownership"] {
  return { investors: [], offers: [], nextOfferWeek: 0, board: null, dividendsPaid: 0, quarterDividend: 0 };
}

const pct = (x: number) => `${Math.round(x * 100)}%`;
const fmt = (c: Cents) => (c / 100).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
