import { useState } from "react";
import {
  CREDIT_COMMITMENT_FEE, CREDIT_LINE_SPREAD, BASE_RATE, CITIES, LOAN_PRODUCTS, LOAN_TERMS, annuityWeeklyPayment, borrowingCapacity,
  creditLineMax, equityOf, loanOffer, loanRate, totalDebt, type LoanTerm,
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
  const [years, setYears] = useState<LoanTerm>(5);
  const amount = loanOffer(co, years);
  const rate = loanRate(game, co, years);
  const weekly = amount > 0 ? annuityWeeklyPayment(amount, rate, years * 52) : 0;
  const equity = equityOf(co);
  const debt = totalDebt(co);

  const cl = co.creditLine;
  const clMax = creditLineMax(game);
  const [limit, setLimit] = useState(cl?.limit ?? Math.min(1_000_000, clMax));
  const [move, setMove] = useState(200_000);
  const clRate = (BASE_RATE[CITIES[co.hqCity].country] ?? 0.035) + CREDIT_LINE_SPREAD;
  const cash = co.ledger.cash;

  const footer = tab === "loans" ? (
    <button className="btn primary" disabled={amount <= 0} onClick={() => act({ type: "takeLoan", amount, years })}>
      {amount > 0 ? <>Take {usd0(amount)} · {years} year{years > 1 ? "s" : ""}<span className="btn-sub">{(rate * 100).toFixed(1)}% · {usd(weekly)}/week</span></> : <>No borrowing room<span className="btn-sub">Debt may be at most half of your assets</span></>}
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
            <strong>What the bank will lend</strong>
            <p className="tiny muted">Borrowed money may be at most half of everything the company owns. Longer loans are bigger and cheaper per year.</p>
            <div className="row between small"><span className="muted">Company equity</span><span>{usd0(equity)}</span></div>
            <div className="row between small"><span className="muted">Current debt</span><span>{usd0(debt)}</span></div>
            <div className="row between small"><span className="muted">Room to borrow</span><b>{usd0(borrowingCapacity(co))}</b></div>
          </div>
          <div className="offers">
            {LOAN_TERMS.map((t) => {
              const offer = loanOffer(co, t);
              const r = loanRate(game, co, t);
              return (
                <button key={t} className={`offer ${years === t ? "on" : ""}`} onClick={() => setYears(t)}>
                  <small>{LOAN_PRODUCTS[t].label}</small>
                  <b>{t} yr</b>
                  <span className="offer-amt">{usd0(offer)}</span>
                  <small>{(r * 100).toFixed(1)}% · {offer > 0 ? `${usd(annuityWeeklyPayment(offer, r, t * 52))}/wk` : "—"}</small>
                </button>
              );
            })}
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
