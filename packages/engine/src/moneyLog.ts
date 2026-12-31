import { groupMoney } from "./groupCash";
import type { Cents } from "./money";
import { exitText } from "./startups";
import { noteDeed, type MoneyLog, type MoneyNote, type MoneyWeek } from "./moneyNotes";
import type { Decision, GameState } from "./types";

/** This week and five back. */
export const MONEY_WEEKS = 6;
const KEEP = 6;

export const moneyLog = (s: GameState): MoneyLog => (s.money ??= { from: groupMoney(s), did: [], came: [], weeks: [] });

/** For the few decisions that say nothing when they are done. */
const DEED: Partial<Record<Decision["type"], string>> = {
  upgradeMachine: "A new coffee machine", fire: "Staff you let go", takeMortgage: "Borrowed on your buildings", repayMortgage: "Paid back on your buildings", repaySiteLoan: "Paid back on a building", repayLoan: "Bank loan paid back",
  refinanceLoan: "Loan moved to a better rate", hireResearcher: "New people for the AI lab", fireResearcher: "People who left the AI lab", refitShop: "Rebuilding your cafés", hireGm: "A new Restaurant Manager", hireHotelGm: "A new General Manager",
  resolveEvent: "Your answer to an event", setInsurance: "Insurance", openShop: "New cafés", boardVote: "A board decision", tradeShares: "Shares bought and sold",
};
/** "🌱 Finca Alta is yours: 20 hectares. The first harvest …" → "Finca Alta is yours: 20 hectares". */
const inShort = (t: string): string => t.replace(/^[^\p{L}\p{N}“"$]+/u, "").split(/(?<=[^.\s][.!?])\s+(?=\p{Lu})/u)[0]!.replace(/[.]$/, "");

/** Carries out something you decide, and remembers by name what it did to your balance. */
export function rememberDeed(s: GameState, d: Decision, run: () => void, said: () => string | undefined): void {
  const log = moneyLog(s), before = groupMoney(s), notes = structuredClone(log.came);
  run();
  log.came = notes; // what the decision itself noted is this same money
  const text = said();
  noteDeed(log, text ? inShort(text) : DEED[d.type] ?? (groupMoney(s) < before ? "Something you paid for" : "Money you received"), groupMoney(s) - before);
}

const biggest = (list: MoneyNote[]): MoneyNote[] => [...list].sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount)).slice(0, KEEP);

/** Closes the week in the log. `mid` = the balance after your own decisions, before the week ran. */
export function closeMoneyWeek(s: GameState, w: Pick<MoneyWeek, "week" | "mid" | "revenue" | "profit" | "flow" | "pnl" | "parts" | "between">): void {
  const log = moneyLog(s), end = groupMoney(s);
  log.weeks = [...log.weeks, { ...w, start: log.from, end, did: biggest(log.did), came: biggest(log.came) }].slice(-MONEY_WEEKS);
  log.from = end;
  log.did = [];
  log.came = [];
}

/** What you did since the last week ended, as a week that is not over yet. */
export function moneyNow(s: GameState): MoneyWeek | null {
  const log = s.money, end = groupMoney(s);
  return log?.did.length && log.weeks.length ? { week: s.week, start: log.from, mid: end, end, revenue: 0, profit: 0, did: biggest(log.did), came: [], flow: [], pnl: [] } : null;
}

export interface MoneyRow { text: string; amount: Cents; /** You did it yourself, or it happened in the week. */ you: boolean; profit?: boolean; /** Only in the books: a cost in the profit that takes no money. */ paper?: boolean }

const LINE: Record<string, [came: string, went: string]> = {
  "Buildings you build or buy": ["Buildings sold", "Building and buying property"],
  "Buildings, planes and plants": ["Buildings, planes and plants sold", "The next part of all you are building"],
  "Buildings and big projects": ["Buildings and projects sold", "The next part of all you are building"],
  "Machines, fit-outs, deposits": ["Machines and deposits back", "New places, machines and deposits"],
  "Your own shares": ["New shares of your company", "Own shares bought back"],
  "Loans and credit line": ["Borrowed from the bank", "Paid back to the bank"],
  "Sales tax still to pay": ["Sales tax you still have to pay", "Sales tax"],
  "Sales tax paid to the tax office": ["Sales tax", "Sales tax paid"],
  "Depreciation (costs no cash)": ["Wear and tear: no money leaves", "Wear and tear"],
  "Stock bought vs stock used": ["Stock used up", "Stock bought"],
};
/** With planes, plants or big projects the line of the buildings has another name; a note still points at the first one. */
const BUILD = "Buildings you build or buy", BUILDS = [BUILD, "Buildings, planes and plants", "Buildings and big projects"];
const SMALL = "Smaller things", UNKNOWN: [string, string] = ["Money from things you sold, shares or loans", "Things you bought, built or paid back"];

/** Everything that moved the balance, the biggest first. Together it is exactly the change of the balance. */
export function moneyRows(w: MoneyWeek): MoneyRow[] {
  const you: MoneyRow[] = w.did.map((n) => ({ text: n.text, amount: n.amount, you: true })), sum = (l: { amount: Cents }[]) => l.reduce((a, x) => a + x.amount, 0);
  const week: MoneyRow[] = w.came.map((n) => ({ text: n.text, amount: n.amount, you: false })), left = new Map<string, Cents>(), result = (v: Cents): MoneyRow => ({ text: v < 0 ? "Loss of your companies" : "Profit of your companies", amount: v, you: false, profit: true });
  if (w.said) {
    const known = [result(w.profit), ...week], rest = w.end - w.start - sum(known);
    return [...known, ...(rest ? [{ text: UNKNOWN[rest > 0 ? 0 : 1], amount: rest, you: false }] : [])].sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount));
  }
  if (w.flow.length) {
    const profit = w.profit - w.came.reduce((a, n) => a + (n.gain ?? 0), 0);
    week.push(result(profit));
    for (const l of w.flow) if (LINE[l.label]) left.set(l.label, (left.get(l.label) ?? 0) + l.amount);
    for (const n of w.came) if (n.line) { const line = n.line === BUILD ? BUILDS.find((l) => left.has(l)) ?? BUILD : n.line; left.set(line, (left.get(line) ?? 0) - (n.amount - (n.gain ?? 0))); }
    for (const [label, amount] of left) if (LINE[label]) week.push({ text: LINE[label]![amount > 0 ? 0 : 1], amount, you: false, ...(label.startsWith("Depreciation") ? { paper: true } : {}) });
    const stakes = sum(w.flow.filter((l) => l.label === "Shares and startups" || l.label === "Other")) - w.came.reduce((a, n) => a + (n.line ? 0 : n.amount - (n.gain ?? 0)), 0);
    week.push({ text: stakes > 0 ? "Other income" : "Other costs", amount: stakes, you: false });
  }
  const big = Math.max(1_000_00, ...[...you, ...week].map((r) => Math.abs(r.amount) * 0.01));
  const tidy = (rows: MoneyRow[], total: Cents, mine: boolean): MoneyRow[] => {
    const kept = rows.filter((r) => r.profit || Math.abs(r.amount) >= big).sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount)), rest = total - sum(kept);
    return Math.abs(rest) >= 1 ? [...kept, { text: SMALL, amount: rest, you: mine }] : kept;
  };
  return [...tidy(you, w.mid - w.start, true), ...tidy(week, w.end - w.mid, false)];
}

// ───────────────────────── Games from before the log ─────────────────────────

const SUM = String.raw`(\$[\d,]*\.?\d+[KMBT]?)`;
const inDollars = (t: string): Cents => { const m = /\$([\d,]*\.?\d+)([KMBT])?/.exec(t); return m ? Math.round(Number(m[1]!.replace(/,/g, "")) * ({ K: 1e3, M: 1e6, B: 1e9, T: 1e12 }[m[2] ?? ""] ?? 1) * 100) : 0; };
/** Sums the old news tells about, and what to call them. */
const TOLD: [RegExp, 1 | -1, string][] = [
  [new RegExp(`You invested ${SUM} in `), -1, "Put into startups"], [new RegExp(`Drew ${SUM} from the credit line`), 1, "Borrowed from the bank"], [new RegExp(`\\(CFO\\) took ${SUM} from the credit line`), 1, "Borrowed from the bank"],
  [new RegExp(`Bank loan of ${SUM} approved`), 1, "Borrowed from the bank"], [new RegExp(`Paid ${SUM} back on the credit line`), -1, "Paid back to the bank"], [new RegExp(`Loan fully repaid \\(${SUM}`), -1, "Paid back to the bank"], [new RegExp(`^\\W*Repaid ${SUM}`), -1, "Paid back to the bank"],
  [new RegExp(`Bought [\\d,]+ \\w+ for ${SUM}\\.`), -1, "Shares you bought"], [new RegExp(`Sold [\\d,]+ \\w+ for ${SUM} `), 1, "Shares you sold"],
];
const HINT = /\bpays out\b|insurance pays|dividend|bids? .* accepted|is sold|was sold|You get|you got/i;
/** What the news of a week says about your money. */
function told(s: GameState, week: number): { notes: MoneyNote[]; said: string[] } {
  const log: MoneyLog = { from: 0, did: [], came: [], weeks: [] }, said: string[] = [], news = (s.news ?? []).filter((n) => n.week === week && n.scope === "company" && (!n.story || n.story.badge));
  for (const x of Object.values(s.startups ?? {})) if (x.exit?.week === week && x.exit.yours > 0) {
    const n = news.find((k) => k.text.includes(`${x.name} `) && k.text.includes("goes to your company")), tax = n?.text.split("Tax on the profit:")[1];
    noteDeed(log, exitText(x.name, x.exit.kind), x.exit.yours - (tax ? inDollars(tax) : 0));
  }
  for (const n of news) {
    const hit = TOLD.map(([re, sign, text]) => ({ m: re.exec(n.text), sign, text })).find((x) => x.m);
    if (hit) noteDeed(log, hit.text, hit.sign * inDollars(hit.m![1]!));
    else if (HINT.test(n.text) && inDollars(n.text) >= 10_000_00) said.push(n.text.replace(/^[^\p{L}\p{N}“"$]+/u, ""));
  }
  return { notes: log.did, said: said.sort((a, b) => inDollars(b) - inDollars(a)).slice(0, 3) };
}
/** The balance of the last weeks is known, and part of the reasons. */
export function moneyFromBefore(s: GameState): void {
  if (s.money) return;
  const log = moneyLog(s), stats = (s.stats ?? []).slice(-MONEY_WEEKS - 1);
  for (let i = 1; i < stats.length; i++) {
    const p = stats[i]!, start = stats[i - 1]!.cash, { notes, said } = told(s, p.week);
    if (p.week !== stats[i - 1]!.week + 1) { log.weeks = []; continue; }
    log.weeks.push({ week: p.week, start, mid: start, end: p.cash, revenue: p.revenue, profit: p.profit, did: [], came: biggest(notes), flow: [], pnl: [], said });
  }
  if (!log.weeks.length) return;
  log.from = log.weeks.at(-1)!.end;
  log.did = told(s, s.week).notes;
  noteDeed(log, "Other things you did before this update", groupMoney(s) - log.from - log.did.reduce((a, n) => a + n.amount, 0));
}
