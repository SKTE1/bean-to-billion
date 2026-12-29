import { useState } from "react";
import { allDebts, billsAhead, debtAhead, debtsToCome, groupMoney, lenderName, weekToDate, type Debt, type DebtKind, type Decision, type GameState } from "@b2b/engine";
import { useApp } from "../store";
import { AmountPicker } from "../components/AmountPicker";
import { WORTH } from "../components/worth";
import { Icon } from "../ui/Icon";
import { LineChart } from "../ui/LineChart";
import { Fact } from "./BuildPay";
import { StillToPay } from "./StillToPay";
import { Head, plural, usdShort } from "./parts";

/** The same colours as in your net worth. */
const LOOK: Record<DebtKind, { label: string; icon: string; id: string; one: string }> = {
  ...(Object.fromEntries((["ai", "dining", "property", "hotels", "stores", "sports", "air", "energy", "mega", "industry"] as const).map((k) => [k, { ...WORTH[k], id: k, one: "loan" }])) as Record<"ai" | "dining" | "property" | "hotels" | "stores" | "sports" | "air" | "energy" | "mega" | "industry", { label: string; icon: string; id: string; one: string }>),
  monuments: { label: "Monuments", icon: "monument", id: "group", one: "payment plan" },
  company: { label: "Loans of your company", icon: "money", id: "coffee", one: "loan" },
  credit: { label: "Credit line", icon: "wallet", id: "shares", one: "credit line" },
};
const pc = (x: number) => `${(x * 100).toFixed(1)}%`, sum = (l: Debt[], f: (d: Debt) => number) => l.reduce((t, d) => t + f(d), 0);
const time = (w: number) => (w > 104 ? `${(w / 52).toFixed(1).replace(/\.0$/, "")} years to go` : `${plural(w, "week")} to go`);
const cost = (r: number) => (r > 0 ? `${pc(r)} a year` : "no interest");

/** How you pay this one back, or null when it can't be done from here. */
function payBack(d: Debt, amount: number): Decision | null {
  if (d.monument) return { type: "payMonument", id: d.monument };
  if (d.siteId) return { type: "repaySiteLoan", siteId: d.siteId, amount, loanId: d.id };
  if (d.mortgage) return { type: "repayMortgage", amount };
  if (d.kind === "credit") return d.main ? { type: "repayCredit", amount } : null;
  return d.main ? { type: "repayLoan", loanId: d.id, amount } : null;
}

/** Everything you owe, in one place: who paid for what, what it costs a week, and what still comes. */
export function BankDebts({ game }: { game: GameState }) {
  const debts = allDebts(game), soon = debtsToCome(game), coming = soon.filter((d) => d.bank), total = sum(debts, (d) => d.balance), week = sum(debts, (d) => d.perWeek), interest = sum(debts, (d) => d.interest);
  const kinds = (Object.keys(LOOK) as DebtKind[]).map((k) => ({ k, list: debts.filter((d) => d.kind === k) })).filter((x) => x.list.length).map((x) => ({ ...x, owe: sum(x.list, (d) => d.balance), week: sum(x.list, (d) => d.perWeek) })).sort((a, b) => b.owe - a.owe);
  const [open, setOpen] = useState<DebtKind | null>(kinds.length === 1 ? kinds[0]!.k : null), later = coming.reduce((t, d) => t + d.balance, 0), line = debtAhead(game, debts, soon);
  if (!debts.length && !soon.length && !billsAhead(game).list.length) return <div className="card empty"><Icon name="check" size={40} /><b>You owe nobody anything</b><span>Loans and buildings the bank pays a part of show up here.</span></div>;
  return (
    <section className="stack">
      <div className="card">
        <div className="bank-now"><small>You owe in all</small><b>{usdShort(total)}</b></div>
        {kinds.length > 1 && <div className="sharebar of-tall" role="img" aria-label={kinds.map((x) => `${LOOK[x.k].label} ${usdShort(x.owe)}`).join(", ")}>{kinds.map((x) => <i key={x.k} style={{ width: `${(100 * x.owe) / total}%`, background: `var(--w-${LOOK[x.k].id})` }} />)}</div>}
        <div className="facts"><Fact label="You pay" value={usdShort(week)} sub="a week" /><Fact label="Of that interest" value={usdShort(interest)} sub="a week" /><Fact label="On average" value={total ? pc((interest * 52) / total) : "–"} sub="interest a year" /></div>
      </div>
      <StillToPay game={game} />
      {kinds.length > 0 && <div className="card debt-kinds">{kinds.map((x) => <div key={x.k}>
        <button className="line" aria-expanded={open === x.k} onClick={() => setOpen(open === x.k ? null : x.k)}>
          <span className={`w-chip w-ink w-${LOOK[x.k].id}`} style={{ background: `var(--w-${LOOK[x.k].id})` }} aria-hidden><Icon name={LOOK[x.k].icon} size={21} /></span>
          <span className="grow"><b>{LOOK[x.k].label}</b><small className="muted">{x.k === "credit" ? cost(x.list[0]!.rate) : plural(x.list.length, LOOK[x.k].one)}</small></span>
          <span className="right"><b>{usdShort(x.owe)}</b><small className="muted">{usdShort(x.week)} a week</small></span><Icon name="next" size={16} className={`chev${open === x.k ? " down" : ""}`} />
        </button>
        {open === x.k && <Loans game={game} list={x.list} />}
      </div>)}</div>}
      {coming.length > 0 && <div className="card lines"><Head icon="hammer" tone="gold" end={<b>{usdShort(later)}</b>}>The bank wants back later</Head>
        {coming.map((d) => <div key={d.id} className="line"><span className="debt-dot" style={{ background: `var(--w-${LOOK[d.kind].id})` }} aria-hidden /><span className="grow"><b>{d.name}</b><small className="muted">{d.inWeeks > 1 ? `In ${d.inWeeks} weeks` : "Next week"}, then {usdShort(d.perWeek)} a week for {d.weeks > 104 ? `${Math.round(d.weeks / 52)} years` : plural(d.weeks, "week")}</small></span><span className="right"><b>{usdShort(d.balance)}</b><small className="muted">{d.bank ? "bank" : "builders"}</small></span></div>)}
        <p className="tiny muted">When all of them are open you pay {usdShort(coming.reduce((t, d) => t + d.perWeek, 0))} a week more.</p>
      </div>}
      {line.length > 3 && <div className="card"><Head icon="chart" tone="blue">If you borrow nothing more</Head>
        <LineChart height={140} from={0} format={(v) => usdShort(v)} label={weekToDate} series={[{ name: "You owe", color: "var(--blue)", points: line }]} />
        {soon.length > 0 && <p className="tiny muted">It still goes up when the buildings above open.</p>}</div>}
    </section>
  );
}

function Loans({ game, list }: { game: GameState; list: Debt[] }) {
  const [all, setAll] = useState(false), [on, setOn] = useState<string | null>(null), show = all ? list : list.slice(0, 6);
  return (
    <div className="debt-list">{show.map((d) => {
      const can = payBack(d, 1), paid = 1 - d.balance / Math.max(1, d.start);
      return <div key={d.id} className="debt-one">
        <button disabled={!can} aria-expanded={on === d.id} onClick={() => setOn(on === d.id ? null : d.id)}>
          <span className="row between"><b>{d.name}</b><b>{usdShort(d.balance)}</b></span>
          <span className="meter thin"><span style={{ width: `${Math.max(1, paid * 100)}%` }} /></span>
          <span className="row between"><small className="muted">{d.kind === "credit" ? `${usdShort(d.start - d.balance)} of ${usdShort(d.start)} still free` : `${cost(d.rate)} · ${time(d.weeksLeft)}`}</small><small className="muted">{usdShort(d.perWeek)} a week</small></span>
        </button>
        {on === d.id && can && <Pay game={game} d={d} />}
      </div>;
    })}
      {list.length > show.length && <button className="wr-fold" onClick={() => setAll(true)}>Show all {list.length}</button>}
    </div>
  );
}

function Pay({ game, d }: { game: GameState; d: Debt }) {
  const act = useApp((s) => s.act), cash = Math.max(0, groupMoney(game)), max = Math.min(d.balance, cash), [raw, setRaw] = useState<number | null>(null), whole = !!d.monument, pay = whole ? d.balance : Math.min(max, raw ?? max), to = payBack(d, pay);
  return (
    <div className="debt-pay">
      {!whole && <AmountPicker label="You pay back now" value={pay} max={max} onChange={setRaw} />}
      <button className="btn small primary" disabled={!to || pay <= 0 || pay > cash} onClick={() => to && act(to)}>{pay >= d.balance ? `Pay it off: ${usdShort(d.balance)}` : `Pay back ${usdShort(pay)}`}</button>
      <small className="muted">{pay > cash ? `You have ${usdShort(cash)}. ` : ""}Owed to {lenderName(game, d)}. No fine for paying early.</small>
    </div>
  );
}
