import { useState } from "react";
import { groupMoney } from "@b2b/engine";
import { PNL_ACCOUNTS, balanceSheet, type Account } from "@b2b/engine";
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
/** Weeks the forecast looks ahead, and how many past weeks it learns from. */
const AHEAD = 13, LEARN = 8;

/** Finance: how it went, where the cash goes, what is owned and owed. */
export function FinanceTab() {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), [all, setAll] = useState(false);
  const co = game.entities[game.mainCompanyId]!, l = co.ledger, bs = balanceSheet(co), stats = game.stats ?? [], last = stats.at(-1), year = stats.slice(-52);
  const lines = PNL_ACCOUNTS.filter((a) => l[a] !== 0).map((a) => ({ a, v: -l[a] })), profit = lines.reduce((s, x) => s + x.v, 0), income = lines.reduce((s, x) => s + Math.max(0, x.v), 0);
  const costs = lines.filter((x) => x.v < 0).sort((a, b) => a.v - b.v);
  const past = stats.slice(-LEARN), step = past.length ? past.reduce((s, p) => s + p.profit, 0) / past.length : 0, cash = groupMoney(game), ahead = cash + step * AHEAD, left = step < 0 && cash > 0 ? Math.floor(cash / -step) : null;
  const has: [string, number][] = [["Cash of this company", l.cash], ["Stock", l.inventory], ["Equipment and fit-out", l.fixed_assets + l.accum_depreciation], ["Rent deposits", l.deposits]], owes = -(l.loans + l.credit_line + l.vat_payable);
  const wide = Math.max(1, ...has.map(([, v]) => Math.abs(v)), Math.abs(owes), Math.abs(bs.equity));

  return (
    <section className="stack">
      {last ? (
        <Look tone={last.profit < 0 ? "neg" : "gold"} icon="chart" label="Result of last week" value={<span className={tone(last.profit)}>{signed(last.profit)}</span>} facts={[[brief(last.revenue), "sales"], [`${last.revenue ? Math.round((last.profit / last.revenue) * 100) : 0}%`.replace("-", "−"), "of sales is profit"], [minus(cash), "cash"]]}><WeekBars points={stats.slice(-16)} /></Look>
      ) : <Look tone="gold" icon="chart" label="Cash" value={usd0(cash)} note="Results appear after your first week." />}

      {year.length > 3 && <Section title="Cash" note={left !== null && left < 26 ? `Enough for ${weeks(left)}` : `The next ${AHEAD} weeks`} i={1}>
        <div className="wr-card of-chart">
          <LineChart height={150} format={minus} label={(x) => (x > game.week ? `in ${AHEAD} weeks` : `week ${x + 1}`)} series={[{ name: "Cash", color: "var(--blue)", points: stats.slice(-26).map((p) => [p.week, p.cash] as const) }, { name: "Forecast", color: "var(--caramel)", points: [[last!.week, last!.cash], [last!.week + AHEAD, ahead]] }]} />
          <div className="share-legend tiny"><span><i style={{ background: "var(--blue)" }} />Cash until now</span><span><i style={{ background: "var(--caramel)" }} />If it goes on like the last {past.length} weeks</span></div>
          <KV k={`In ${AHEAD} weeks`} v={<span className={ahead < 0 ? "neg" : ""}>{minus(ahead)}</span>} /><KV k="Change each week" v={<span className={tone(step)}>{signedShort(step)}</span>} />
        </div>
      </Section>}

      {year.length > 3 && <Section title="Sales and result" note={`${year.length} weeks`} i={2}>
        <div className="wr-card of-chart"><LineChart height={140} format={minus} label={(x) => `week ${x + 1}`} series={[{ name: "Sales", color: "var(--caramel)", points: year.map((p) => [p.week, p.revenue] as const) }, { name: "Result", color: "var(--pos)", points: year.map((p) => [p.week, p.profit] as const) }]} />
          <div className="share-legend tiny"><span><i style={{ background: "var(--caramel)" }} />Sales</span><span><i style={{ background: "var(--pos)" }} />Result</span></div></div>
      </Section>}

      {lines.length > 0 && <Section title="This year" note={<span className={tone(profit)}>{signed(profit)}</span>} i={3}>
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
          {has.map(([k, v]) => <div key={k} className="of-share own"><span>{k}</span><b className={v < 0 ? "neg" : ""}>{usd0(v)}</b><i style={{ width: `${(Math.max(0, v) / wide) * 100}%` }} /></div>)}
          <div className="of-share owe"><span>Loans, credit and sales tax</span><b className={owes > 0 ? "neg" : ""}>{usd0(owes ? -owes : 0)}</b><i style={{ width: `${(Math.max(0, owes) / wide) * 100}%` }} /></div>
          <div><KV k="Bank loans" v={usd0(l.loans)} /><KV k="Corporate tax this quarter, paid weekly" v={usd0(co.quarterPnl.corporate_tax ?? 0)} /><KV className="total" k="Equity" v={usd0(bs.equity)} /></div>
        </div>
      </Section>

      {co.loans.length > 0 && <Section title="Loans" note={usd0(co.loans.reduce((a, x) => a + x.balance, 0))} i={5}>
        <div className="wr-card">{co.loans.map((x) => <div key={x.id} className="wr-row"><Icon name="bank" size={24} /><span className="wr-mid"><b>{x.builder ? `${usd0(x.balance)} to the builders` : `${usd0(x.balance)} at ${(x.annualRate * 100).toFixed(1)}%`}</b><small>{weeks(x.weeksLeft)} left</small></span><span className="wr-side"><b>{usd(x.weeklyPayment)}</b><small>a week</small></span></div>)}</div>
      </Section>}
      <button className="btn ghost" onClick={() => open({ kind: "bank" })}><Icon name="bank" size={20} />Go to the bank</button>
    </section>
  );
}
