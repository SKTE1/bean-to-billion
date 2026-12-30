import { useState } from "react";
import { groupMoney } from "@b2b/engine";
import { PNL_ACCOUNTS, allDebts, weekToDate, yearBooks, type Account } from "@b2b/engine";
import { Companies } from "../components/report/Companies";
import { useApp } from "../store";
import { Icon } from "../ui/Icon";
import { LineChart } from "../ui/LineChart";
import { usd, usd0, usdShort } from "../lib/format";
import { brief, Fold, KV, Look, minus, Section, signed, signedShort, tone, WeekBars, weeks } from "../places/office/parts";

const LABEL: Partial<Record<Account, string>> = {
  revenue: "Sales, without tax", cogs: "Ingredients", spoilage: "Spoilage", wages: "Wages and payroll tax", rent: "Rent",
  utilities: "Utilities and insurance", maintenance: "Maintenance", marketing: "Marketing", depreciation: "Wear of equipment",
  interest: "Interest", corporate_tax: "Corporate tax", fees: "Fees", other_income: "Other income",
};
/** To the dollar while that fits, short from ten million on. */
const num = (v: number) => (Math.abs(v) >= 1e9 ? minus(v) : usd0(v));
/** Weeks the forecast looks ahead, and how many past weeks it learns from. */
const AHEAD = 13, LEARN = 8;

/** Finance: how it went, where the cash goes, what is owned and owed. */
export function FinanceTab() {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), [all, setAll] = useState(false);
  const co = game.entities[game.mainCompanyId]!, books = yearBooks(game), group = books.parts.length > 1, ours = Object.values(game.entities).filter((e) => e.kind === "company" && (e === co || e.shareholders[co.id])), l = (...a: Account[]) => ours.reduce((t, e) => t + a.reduce((q, k) => q + e.ledger[k], 0), 0), stats = game.stats ?? [], last = stats.at(-1), year = stats.slice(-52);
  const lines = PNL_ACCOUNTS.filter((a) => books.accounts[a]).map((a) => ({ a, v: -books.accounts[a]! })), profit = lines.reduce((s, x) => s + x.v, 0), income = lines.reduce((s, x) => s + Math.max(0, x.v), 0);
  const costs = lines.filter((x) => x.v < 0).sort((a, b) => a.v - b.v);
  const past = stats.slice(-LEARN), step = past.length ? past.reduce((s, p) => s + p.profit, 0) / past.length : 0, cash = groupMoney(game), ahead = cash + step * AHEAD, left = step < 0 && cash > 0 ? Math.floor(cash / -step) : null;
  const has = ([["Cash", l("cash")], ["Stock", l("inventory")], [group ? "Buildings and equipment" : "Equipment and fit-out", l("fixed_assets", "accum_depreciation")], ["Rent deposits", l("deposits")]] as [string, number][]).filter(([, v]) => v !== 0), owes = -l("loans", "credit_line", "vat_payable"), left0 = has.reduce((t, [, v]) => t + v, 0) - owes;
  const loans = ours.flatMap((e) => e.loans).sort((a, b) => b.balance - a.balance), inWeeks = stats.filter((p) => Math.floor(p.week / 52) === Math.floor(game.week / 52)).reduce((t, p) => t + p.profit, 0), owed = allDebts(game).reduce((a, x) => a + x.balance, 0);
  const wide = Math.max(1, ...has.map(([, v]) => Math.abs(v)), Math.abs(owes), Math.abs(left0));

  return (
    <section className="stack">
      {last ? (
        <Look tone={last.profit < 0 ? "neg" : "gold"} icon="chart" label="Result of last week" value={<span className={tone(last.profit)}>{Math.abs(last.profit) >= 1e10 ? signedShort(last.profit) : signed(last.profit)}</span>} facts={[[brief(last.revenue), "sales"], [`${last.revenue ? Math.round((last.profit / last.revenue) * 100) : 0}%`.replace("-", "−"), "of sales is profit"], [minus(cash), "cash"]]}><WeekBars points={stats.slice(-16)} /></Look>
      ) : <Look tone="gold" icon="chart" label="Cash" value={usd0(cash)} note="Results appear after your first week." />}

      {year.length > 3 && <Section title="Cash" note={left !== null && left < 26 ? `Enough for ${weeks(left)}` : `The next ${AHEAD} weeks`} i={1}>
        <div className="wr-card of-chart">
          <LineChart height={150} format={minus} label={(x) => (x > game.week ? `in ${AHEAD} weeks` : weekToDate(x))} series={[{ name: "Cash", color: "var(--blue)", points: stats.slice(-26).map((p) => [p.week, p.cash] as const) }, { name: "Forecast", color: "var(--caramel)", points: [[last!.week, last!.cash], [last!.week + AHEAD, ahead]] }]} />
          <div className="share-legend tiny"><span><i style={{ background: "var(--blue)" }} />Cash until now</span><span><i style={{ background: "var(--caramel)" }} />If it goes on like the last {past.length} weeks</span></div>
          <KV k={`In ${AHEAD} weeks`} v={<span className={ahead < 0 ? "neg" : ""}>{minus(ahead)}</span>} /><KV k="Change each week" v={<span className={tone(step)}>{signedShort(step)}</span>} />
        </div>
      </Section>}

      {year.length > 3 && <Section title="Sales and result" note={`${year.length} weeks`} i={2}>
        <div className="wr-card of-chart"><LineChart height={140} format={minus} label={weekToDate} series={[{ name: "Sales", color: "var(--caramel)", points: year.map((p) => [p.week, p.revenue] as const) }, { name: "Result", color: "var(--pos)", points: year.map((p) => [p.week, p.profit] as const) }]} />
          <div className="share-legend tiny"><span><i style={{ background: "var(--caramel)" }} />Sales</span><span><i style={{ background: "var(--pos)" }} />Result</span></div></div>
      </Section>}

      {lines.length > 0 && <Section title="This year" note={<span className={tone(profit)}>{group ? signedShort(profit) : signed(profit)}</span>} i={3}>
        {group && <div className="wr-card of-year"><Companies parts={books.parts} between={books.between} revenue={books.revenue} profit={books.netProfit} />{Math.abs(profit - inWeeks) > Math.abs(inWeeks) * 0.05 && <div className="of-split"><KV k="Earned in the weeks" v={<span className={tone(inWeeks)}>{signedShort(inWeeks)}</span>} /><KV k="Your own orders: fights, drilling, cases" v={<span className={tone(profit - inWeeks)}>{signedShort(profit - inWeeks)}</span>} /></div>}{!game.yearSoFar && <p className="tiny muted">Until New Year the head office is still in the coffee line: lawyers, politics and the fight for number one.</p>}</div>}
        <div className="wr-card of-books">
          <p className="small muted">Where each dollar of sales goes</p>
          {costs.slice(0, all ? undefined : 5).map((x) => <div key={x.a} className="of-share"><span>{LABEL[x.a] ?? x.a}</span><b>{Math.round((-x.v / (income || 1)) * 100)}¢</b><small>{usdShort(-x.v)}</small><i style={{ width: `${Math.min(100, (-x.v / (income || 1)) * 100)}%` }} /></div>)}
          {all && <div>{lines.map((x) => <KV key={x.a} k={LABEL[x.a] ?? x.a} v={usd(x.v)} />)}<KV className="total" k="Result" v={usd(profit)} /></div>}
          <Fold open={all} onClick={() => setAll(!all)}>{all ? "Close the books" : "All lines to the cent"}</Fold>
          {co.taxLossCarryforward > 0 && <p className="tiny muted">Earlier losses that lower your next tax: {usd0(co.taxLossCarryforward)}</p>}
        </div>
      </Section>}

      <Section title="What you own and owe" i={4}>
        <div className="wr-card of-books">
          {has.map(([k, v]) => <div key={k} className="of-share own"><span>{k}</span><b className={v < 0 ? "neg" : ""}>{num(v)}</b><i style={{ width: `${(Math.max(0, v) / wide) * 100}%` }} /></div>)}
          <div className="of-share owe"><span>Loans, credit and sales tax</span><b className={owes > 0 ? "neg" : ""}>{num(owes ? -owes : 0)}</b><i style={{ width: `${(Math.max(0, owes) / wide) * 100}%` }} /></div>
          <div><KV k="Corporate tax this quarter, paid weekly" v={num(ours.reduce((t, e) => t + (e.quarterPnl.corporate_tax ?? 0), 0))} /><KV className="total" k="Left, by the books" v={num(left0)} /></div>
          {group && <p className="tiny muted">The books say what things cost, not what a buyer pays for them. That is on your net worth.</p>}
        </div>
      </Section>

      {loans.length > 0 && <Section title="Loans" note={num(owed)} i={5}>
        <div className="wr-card">{loans.slice(0, 5).map((x) => <div key={x.id} className="wr-row"><Icon name="bank" size={24} /><span className="wr-mid"><b>{x.builder ? `${num(x.balance)} to the builders` : `${num(x.balance)} at ${(x.annualRate * 100).toFixed(1)}%`}</b><small>{weeks(x.weeksLeft)} left</small></span><span className="wr-side"><b>{num(x.weeklyPayment)}</b><small>a week</small></span></div>)}{loans.length > 5 && <p className="tiny muted">And {loans.length - 5} smaller ones. The bank has the whole list.</p>}</div>
      </Section>}
      <button className="btn ghost" onClick={() => open({ kind: "bank" })}><Icon name="bank" size={20} />Go to the bank</button>
    </section>
  );
}
