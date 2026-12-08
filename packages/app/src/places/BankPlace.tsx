import { useState } from "react";
import {
  CREDIT_COMMITMENT_FEE, CREDIT_LINE_SPREAD, BASE_RATE, CITIES, STARTER_LOAN_MAX, annuityWeeklyPayment, creditLineMax, loanRate,
} from "@b2b/engine";
import { useApp } from "../store";
import { PlaceFrame } from "../components/PlaceFrame";
import { Stepper } from "../components/ShopCards";
import { usd, usd0 } from "../lib/format";

type Tab = "loans" | "credit";

export function BankPlace() {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const [tab, setTab] = useState<Tab>("loans");
  const co = game.entities[game.mainCompanyId]!;
  const owed = co.loans.reduce((a, l) => a + l.balance, 0);
  const loanRoom = Math.max(0, STARTER_LOAN_MAX - owed);
  const [amount, setAmount] = useState(Math.min(1_000_000, loanRoom));
  const [years, setYears] = useState(5);
  const rate = loanRate(game, co);
  const weekly = amount > 0 ? annuityWeeklyPayment(amount, rate, years * 52) : 0;

  const cl = co.creditLine;
  const clMax = creditLineMax(game);
  const [limit, setLimit] = useState(cl?.limit ?? Math.min(1_000_000, clMax));
  const [move, setMove] = useState(200_000);
  const clRate = (BASE_RATE[CITIES[co.hqCity].country] ?? 0.035) + CREDIT_LINE_SPREAD;
  const cash = co.ledger.cash;

  const footer = tab === "loans" ? (
    <button className="btn primary" disabled={amount <= 0 || amount > loanRoom}
      onClick={() => act({ type: "takeLoan", amount, years }) && setAmount(Math.min(amount, Math.max(0, loanRoom - amount)))}>
      Borrow {usd0(amount)} now<span className="btn-sub">{(rate * 100).toFixed(1)}% · {usd(weekly)}/week for {years} years</span>
    </button>
  ) : !cl ? (
    <button className="btn primary" disabled={limit <= 0} onClick={() => act({ type: "openCreditLine", limit })}>
      Open {usd0(limit)} credit line<span className="btn-sub">1% arrangement fee ({usd0(Math.round(limit * 0.01))}) · {(clRate * 100).toFixed(1)}% on what you use</span>
    </button>
  ) : (
    <div className="row">
      <button className="btn ghost grow" disabled={cl.drawn <= 0 || cash <= 0} onClick={() => act({ type: "repayCredit", amount: Math.min(move, cl.drawn) })}>Pay back {usd0(Math.min(move, cl.drawn))}</button>
      <button className="btn primary grow" disabled={cl.drawn >= cl.limit} onClick={() => act({ type: "drawCredit", amount: Math.min(move, cl.limit - cl.drawn) })}>Draw {usd0(Math.min(move, cl.limit - cl.drawn))}</button>
    </div>
  );

  return (
    <PlaceFrame title="City Bank" subtitle={`Cash on hand ${usd0(cash)}`} icon="🏦" footer={footer}>
      <div className="seg" style={{ marginBottom: 12 }}>
        <button className={tab === "loans" ? "on" : ""} onClick={() => setTab("loans")}>Loans<small>{owed > 0 ? `${usd0(owed)} owed` : "fixed term"}</small></button>
        <button className={tab === "credit" ? "on" : ""} onClick={() => setTab("credit")}>Credit line<small>{cl ? `${usd0(cl.limit - cl.drawn)} free` : "flexible"}</small></button>
      </div>

      {tab === "loans" && (
        <section className="stack">
          <div className="card">
            <strong>New term loan</strong>
            <p className="tiny muted">Fixed weekly payments (interest + principal). Good for fit-outs and equipment.</p>
            <div className="row between small"><span>Amount</span>
              <Stepper value={amount} step={100_000} min={0} max={loanRoom} format={(v) => usd0(v)} onChange={setAmount} />
            </div>
            <div className="row between small"><span>Term</span>
              <Stepper value={years} step={1} min={1} max={7} format={(v) => `${v} yr`} onChange={setYears} />
            </div>
            <div className="row between small"><span className="muted">Still available</span><span>{usd0(loanRoom)} of {usd0(STARTER_LOAN_MAX)}</span></div>
          </div>

          {co.loans.length === 0 && <p className="small muted">No loans running.</p>}
          {co.loans.map((l) => {
            const part = Math.min(l.balance, 500_000);
            return (
              <div key={l.id} className="card">
                <div className="row between"><strong>Loan · {usd0(l.principal)}</strong><span className="tiny muted">{(l.annualRate * 100).toFixed(1)}%</span></div>
                <div className="row between small"><span className="muted">Remaining</span><span>{usd0(l.balance)}</span></div>
                <div className="row between small"><span className="muted">Payment</span><span>{usd(l.weeklyPayment)}/wk · {l.weeksLeft} wks left</span></div>
                <div className="row">
                  <button className="mini" disabled={cash < part} onClick={() => act({ type: "repayLoan", loanId: l.id, amount: part })}>Repay {usd0(part)}</button>
                  <button className="mini dark" disabled={cash < l.balance} onClick={() => act({ type: "repayLoan", loanId: l.id, amount: l.balance })}>Repay all</button>
                  {cash < l.balance && <span className="tiny muted">need {usd0(l.balance)} cash</span>}
                </div>
              </div>
            );
          })}
        </section>
      )}

      {tab === "credit" && (
        <section className="stack">
          <div className="card">
            <strong>Credit line (overdraft facility)</strong>
            <p className="tiny muted">Borrow and pay back whenever you like. You pay {(clRate * 100).toFixed(1)}% a year on what you use and {(CREDIT_COMMITMENT_FEE * 100).toFixed(1)}% on the unused part. If your cash goes negative, the line covers it automatically.</p>
            {!cl && (
              <div className="row between small"><span>Limit</span>
                <Stepper value={limit} step={100_000} min={100_000} max={clMax} format={(v) => usd0(v)} onChange={setLimit} />
              </div>
            )}
          </div>
          {cl && (
            <div className="card">
              <div className="row between small"><span className="muted">Limit</span><span>{usd0(cl.limit)}</span></div>
              <div className="row between small"><span className="muted">Used</span><b>{usd0(cl.drawn)}</b></div>
              <div className="row between small"><span className="muted">Available</span><span>{usd0(cl.limit - cl.drawn)}</span></div>
              <div className="meter"><span style={{ width: `${Math.round((cl.drawn / cl.limit) * 100)}%` }} /></div>
              <div className="row between small"><span>Amount to move</span>
                <Stepper value={move} step={50_000} min={50_000} max={cl.limit} format={(v) => usd0(v)} onChange={setMove} />
              </div>
              <div className="row between small"><span className="muted">Max limit now</span><span>{usd0(clMax)}</span></div>
              {cl.limit < clMax && <button className="mini" onClick={() => act({ type: "openCreditLine", limit: clMax })}>Raise limit to {usd0(clMax)}</button>}
            </div>
          )}
          <p className="tiny muted">A credit rating that grows with your profits (and bigger limits) arrives with M3.</p>
        </section>
      )}
    </PlaceFrame>
  );
}
