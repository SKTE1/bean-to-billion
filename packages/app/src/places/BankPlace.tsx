import { useState } from "react";
import { STARTER_LOAN_MAX, annuityWeeklyPayment, loanRate, type Decision } from "@b2b/engine";
import { useApp } from "../store";
import { PlaceFrame } from "../components/PlaceFrame";
import { Stepper } from "../components/ShopCards";
import { usd, usd0 } from "../lib/format";

export function BankPlace() {
  const game = useApp((s) => s.game)!;
  const pending = useApp((s) => s.pending);
  const queue = useApp((s) => s.queue);
  const unqueue = useApp((s) => s.unqueue);
  const co = game.entities[game.mainCompanyId]!;
  const owed = co.loans.reduce((a, l) => a + l.balance, 0);
  const queuedLoans = pending.filter((d): d is Extract<Decision, { type: "takeLoan" }> => d.type === "takeLoan");
  const queuedAmount = queuedLoans.reduce((a, d) => a + d.amount, 0);
  const creditLeft = Math.max(0, STARTER_LOAN_MAX - owed - queuedAmount);
  const [amount, setAmount] = useState(Math.min(1_000_000, creditLeft));
  const [years, setYears] = useState(5);
  const rate = loanRate(game, co);
  const weekly = amount > 0 ? annuityWeeklyPayment(amount, rate, years * 52) : 0;

  return (
    <PlaceFrame title="City Bank" subtitle="Small-business banking" icon="🏦"
      footer={<button className="btn primary" disabled={amount <= 0 || amount > creditLeft} onClick={() => { queue({ type: "takeLoan", amount, years }); setAmount(0); }}>
        Request {usd0(amount)} loan<span className="btn-sub">{(rate * 100).toFixed(1)}% · {usd(weekly)}/week for {years} years</span>
      </button>}>
      <section className="stack">
        <div className="card">
          <strong>Your credit</strong>
          <div className="row between small"><span className="muted">Outstanding loans</span><span>{usd0(owed)}</span></div>
          <div className="row between small"><span className="muted">Credit limit</span><span>{usd0(STARTER_LOAN_MAX)}</span></div>
          <div className="row between small"><span className="muted">Available</span><b>{usd0(creditLeft)}</b></div>
          <p className="tiny muted">For now the bank treats you as a starter. A credit rating that grows with your profits arrives with M3.</p>
        </div>

        <div className="card">
          <strong>New loan</strong>
          <div className="row between small"><span>Amount</span>
            <Stepper value={amount} step={100_000} min={0} max={creditLeft} format={(v) => usd0(v)} onChange={setAmount} />
          </div>
          <div className="row between small"><span>Term</span>
            <Stepper value={years} step={1} min={1} max={7} format={(v) => `${v} yr`} onChange={setYears} />
          </div>
          {queuedLoans.map((d, i) => (
            <div key={i} className="row between small"><span>Queued: {usd0(d.amount)} · {d.years} yr</span>
              <button className="mini" onClick={() => unqueue((x) => x === d)}>Cancel</button></div>
          ))}
        </div>

        {co.loans.map((l) => (
          <div key={l.id} className="card">
            <div className="row between"><strong>Loan · {usd0(l.principal)}</strong><span className="tiny muted">{(l.annualRate * 100).toFixed(1)}%</span></div>
            <div className="row between small"><span className="muted">Remaining</span><span>{usd0(l.balance)}</span></div>
            <div className="row between small"><span className="muted">Payment</span><span>{usd(l.weeklyPayment)}/wk · {l.weeksLeft} wks left</span></div>
            <div className="row">
              <button className="mini" onClick={() => queue({ type: "repayLoan", loanId: l.id, amount: Math.min(l.balance, 500_000) })}>Repay {usd0(Math.min(l.balance, 500_000))}</button>
              <button className="mini dark" onClick={() => queue({ type: "repayLoan", loanId: l.id, amount: l.balance })}>Repay all</button>
            </div>
          </div>
        ))}
      </section>
    </PlaceFrame>
  );
}
