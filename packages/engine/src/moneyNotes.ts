import type { Cents } from "./money";
import type { GameState, ReportLine } from "./types";

/**
 * Why did my balance change? For the last weeks the game remembers every big sum by name: what you did
 * between two weeks, and what came in or went out during the week. See `moneyLog.ts` for the week itself.
 */
export interface MoneyNote {
  text: string;
  amount: Cents;
  /** The part of it that is already in the result of the week. */
  gain?: Cents;
  /** The line of the cash overview it belongs to; without one: shares, startups and other. */
  line?: string;
  /** Something that left the books: how much of it was worn off already, and what it brought less than the rest was worth. No money, only in the books. */
  worn?: Cents; loss?: Cents;
}
export interface MoneyWeek {
  week: number;
  /** The balance when the week before ended, after what you did yourself, and at the end of this week. */
  start: Cents; mid: Cents; end: Cents;
  revenue: Cents; profit: Cents;
  did: MoneyNote[]; came: MoneyNote[];
  flow: ReportLine[]; pnl: ReportLine[];
  /** With more than one company: what each sold and kept, and what they paid each other. */
  parts?: { name: string; icon: string; revenue: Cents; netProfit: Cents }[]; between?: Cents;
  /** Only in weeks from before version 0.39: not every sum has a name, but this was in the news. */
  said?: string[];
}
export interface MoneyLog {
  /** The balance when the last week ended. */
  from: Cents;
  did: MoneyNote[]; came: MoneyNote[];
  weeks: MoneyWeek[];
}

const add = (list: MoneyNote[], n: MoneyNote): void => {
  const old = list.find((x) => x.text === n.text && x.line === n.line);
  if (!old) { list.push(n); return; }
  old.amount += n.amount;
  for (const k of ["gain", "worn", "loss"] as const) if (n[k]) old[k] = (old[k] ?? 0) + n[k]!;
};
/** Something with a name that moved the balance during the week. The same thing twice becomes one line. */
export function noteMoney(s: GameState, text: string, amount: Cents, more: Omit<MoneyNote, "text" | "amount"> = {}): void {
  if (s.money && amount !== 0) add(s.money.came, { text, amount, ...more });
}
export const noteDeed = (log: MoneyLog, text: string, amount: Cents): void => { if (amount !== 0) add(log.did, { text, amount }); };
