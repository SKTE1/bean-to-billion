import { PNL_ACCOUNTS, balanceSheet, type Account } from "@b2b/engine";
import { useApp } from "../store";
import { usd, usd0 } from "../lib/format";
import { BackupCard } from "../components/BackupCard";

const LABEL: Partial<Record<Account, string>> = {
  revenue: "Sales (excl. tax)", cogs: "Ingredients", spoilage: "Spoilage", wages: "Wages & payroll tax", rent: "Rent",
  utilities: "Utilities & insurance", maintenance: "Maintenance", marketing: "Marketing", depreciation: "Depreciation",
  interest: "Interest", corporate_tax: "Corporate tax", fees: "Fees", other_income: "Other income",
};

export function FinanceTab() {
  const game = useApp((s) => s.game)!;
  const co = game.entities[game.mainCompanyId]!;
  const bs = balanceSheet(co);
  const ytd = PNL_ACCOUNTS.filter((a) => co.ledger[a] !== 0);
  const ytdProfit = -PNL_ACCOUNTS.reduce((s, a) => s + co.ledger[a], 0);

  return (
    <section className="stack">
      <h2>Finance</h2>
      <div className="card">
        <strong>Balance sheet</strong>
        <div className="row between small"><span>Cash</span><span>{usd0(co.ledger.cash)}</span></div>
        <div className="row between small"><span>Inventory</span><span>{usd0(co.ledger.inventory)}</span></div>
        <div className="row between small"><span>Equipment & fit-out (net)</span><span>{usd0(co.ledger.fixed_assets + co.ledger.accum_depreciation)}</span></div>
        <div className="row between small"><span>Rent deposits</span><span>{usd0(co.ledger.deposits)}</span></div>
        <div className="row between small"><span>Bank loans</span><span className="neg">{usd0(co.ledger.loans)}</span></div>
        <div className="row between small"><span>Sales tax owed</span><span className="neg">{usd0(co.ledger.vat_payable)}</span></div>
        <div className="row between"><b>Equity</b><b>{usd0(bs.equity)}</b></div>
      </div>

      <div className="card">
        <div className="row between"><strong>Profit & loss · this year</strong><span className={ytdProfit >= 0 ? "pos" : "neg"}>{usd0(ytdProfit)}</span></div>
        {ytd.map((a) => (
          <div key={a} className="row between small"><span className="muted">{LABEL[a] ?? a}</span><span>{usd(-co.ledger[a])}</span></div>
        ))}
        {co.taxLossCarryforward > 0 && <p className="tiny muted">Tax losses carried forward: {usd0(co.taxLossCarryforward)}</p>}
      </div>

      {co.loans.length > 0 && (
        <div className="card">
          <strong>Loans</strong>
          {co.loans.map((l) => (
            <div key={l.id} className="row between small">
              <span>{usd0(l.balance)} at {(l.annualRate * 100).toFixed(1)}%</span>
              <span className="muted">{usd(l.weeklyPayment)}/wk · {l.weeksLeft} wks left</span>
            </div>
          ))}
        </div>
      )}
      <BackupCard />
    </section>
  );
}
