import { useState } from "react";
import {
  CREDIT_COMMITMENT_FEE, LOAN_PRODUCTS, LOAN_TERMS, RATING_TERMS, REFINANCE_FEE, annuityWeeklyPayment, borrowingCapacity,
  creditLineMax, creditLineRate, equityOf, loanOffer, loanRate, refinanceRate, totalDebt, type LoanTerm,
} from "@b2b/engine";
import { useApp } from "../store";
import { PlaceFrame } from "../components/PlaceFrame";
import { Stepper } from "../components/ShopCards";
import { usd, usd0 } from "../lib/format";
import { RatingTab } from "./RatingTab";
import { MoveSlider } from "../components/MoveSlider";

type Tab = "loans" | "credit" | "rating";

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
  const clRate = creditLineRate(game, co);
  const rating = co.credit?.rating ?? "B";
  const cov = co.credit?.covenant.status ?? "ok";
  const cash = co.ledger.cash;
  const [lvRaw, setLv] = useState(0);
  const [cvRaw, setCv] = useState(0);
  const repayRoom = Math.max(0, Math.min(owed, cash));
  const lv = Math.max(-repayRoom, Math.min(amount, lvRaw));
  const lAmt = Math.abs(lv);
  const drawRoom = cl ? cl.limit - cl.drawn : 0;
  const payRoom = cl ? Math.max(0, Math.min(cl.drawn, cash)) : 0;
  const cv = Math.max(-payRoom, Math.min(drawRoom, cvRaw));
  const lWeekly = lv > 0 ? annuityWeeklyPayment(lv, rate, years * 52) : 0;
  const repayLoans = (total: number) => {
    let left = total;
    const ds = [...co.loans].sort((a, b) => b.annualRate - a.annualRate).flatMap((l) => { const p = Math.min(left, l.balance); left -= p; return p > 0 ? [{ type: "repayLoan" as const, loanId: l.id, amount: p }] : []; });
    if (ds.length) act(...ds);
  };

  const footer = tab === "rating" ? null : tab === "loans" ? (
    <button className="btn primary" disabled={lv === 0} onClick={() => { if (lv > 0) act({ type: "takeLoan", amount: lv, years }); else repayLoans(lAmt); setLv(0); }}>
      {lv > 0 ? <>Borrow {usd0(lv)} · {years} year{years > 1 ? "s" : ""}<span className="btn-sub">{(rate * 100).toFixed(1)}% · {usd(lWeekly)}/week</span></>
        : lv < 0 ? <>Pay back {usd0(lAmt)}<span className="btn-sub">Most expensive loan first · {usd0(owed - lAmt)} left owed</span></>
        : amount > 0 || owed > 0 ? <>Slide to borrow or pay back<span className="btn-sub">Right borrows, left pays back</span></>
        : <>No borrowing room<span className="btn-sub">{rating === "D" ? "The bank doesn't lend to companies in default" : cov === "breach" ? "Covenant broken — no new loans" : `Rated ${rating}: debt may be at most ${RATING_TERMS[rating].capacity}× your equity`}</span></>}
    </button>
  ) : !cl ? (
    <button className="btn primary" disabled={limit <= 0} onClick={() => act({ type: "openCreditLine", limit })}>
      Open {usd0(limit)} credit line<span className="btn-sub">1% arrangement fee ({usd0(Math.round(limit * 0.01))}) · {(clRate * 100).toFixed(1)}% on what you use</span>
    </button>
  ) : (
    <button className="btn primary" disabled={cv === 0} onClick={() => { act(cv > 0 ? { type: "drawCredit", amount: cv } : { type: "repayCredit", amount: -cv }); setCv(0); }}>
      {cv > 0 ? <>Draw {usd0(cv)}<span className="btn-sub">{(clRate * 100).toFixed(1)}% a year while you use it</span></> : cv < 0 ? <>Pay back {usd0(-cv)}<span className="btn-sub">{usd0(cl.drawn + cv)} still used after</span></> : <>Slide to draw or pay back<span className="btn-sub">Right draws, left pays back</span></>}
    </button>
  );

  return (
    <PlaceFrame title="City Bank" subtitle={`Cash on hand ${usd0(cash)}`} icon="🏦" footer={footer}>
      <div className="seg" style={{ marginBottom: 12 }}>
        <button className={tab === "loans" ? "on" : ""} onClick={() => setTab("loans")}>Loans<small>{owed > 0 ? `${usd0(owed)} owed` : "fixed term"}</small></button>
        <button className={tab === "credit" ? "on" : ""} onClick={() => setTab("credit")}>Credit line<small>{cl ? `${usd0(cl.limit - cl.drawn)} free` : "flexible"}</small></button>
        <button className={tab === "rating" ? "on" : ""} onClick={() => setTab("rating")}>Rating<small>{rating}{cov !== "ok" ? " · ⚠️" : ""}</small></button>
      </div>

      {tab === "loans" && (
        <section className="stack">
          <div className="card">
            <div className="row between small"><span className="muted">Owed now</span><b>{usd0(owed)}</b></div>
            <small className="muted">PAY BACK ← → BORROW ({years} yr)</small>
            <MoveSlider left={repayRoom} right={amount} value={lv} onChange={setLv}
              leftLabel={repayRoom > 0 ? `Pay back ${usd0(repayRoom)}` : "Nothing to pay back"} rightLabel={amount > 0 ? `Borrow up to ${usd0(amount)}` : "No room"} />
            <div className="row between small"><span className="muted">Owed after</span><b>{usd0(owed + lv)}</b></div>
            <div className="row between small"><span className="muted">Cash after</span><span>{usd0(cash + lv)}</span></div>
            {lv > 0 && <div className="row between small"><span className="muted">Payment</span><span>{usd(lWeekly)}/week for {years} year{years > 1 ? "s" : ""}</span></div>}
          </div>
          <div className="card">
            <strong>What the bank will lend</strong>
            <p className="tiny muted">Your credit rating ({rating}) sets how much you may borrow — {RATING_TERMS[rating].capacity}× your equity — and your rate. Longer loans are bigger and cheaper per year.</p>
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
            const newRate = refinanceRate(game, co, l);
            const fee = Math.round(l.balance * REFINANCE_FEE);
            const canRefi = cov === "ok" && newRate <= l.annualRate - 0.0025;
            return (
              <div key={l.id} className="card">
                <div className="row between"><strong>Loan · {usd0(l.principal)}</strong><span className="tiny muted">{(l.annualRate * 100).toFixed(1)}%{l.penalty ? <b className="neg"> +{(l.penalty * 100).toFixed(0)}% penalty</b> : null}</span></div>
                <div className="row between small"><span className="muted">Remaining</span><span>{usd0(l.balance)}</span></div>
                <div className="row between small"><span className="muted">Payment</span><span>{usd(l.weeklyPayment)}/wk · {l.weeksLeft} wks left</span></div>
                <div className="row">
                  <button className="mini" disabled={cash < part} onClick={() => act({ type: "repayLoan", loanId: l.id, amount: part })}>Repay {usd0(part)}</button>
                  <button className="mini dark" disabled={cash < l.balance} onClick={() => act({ type: "repayLoan", loanId: l.id, amount: l.balance })}>Repay all</button>
                  {cash < l.balance && <span className="tiny muted">need {usd0(l.balance)} cash</span>}
                </div>
                {canRefi && (
                  <button className="mini" disabled={cash < fee} onClick={() => act({ type: "refinanceLoan", loanId: l.id })}>
                    Refinance at {(newRate * 100).toFixed(1)}% · fee {usd0(fee)}
                  </button>
                )}
              </div>
            );
          })}
        </section>
      )}

      {tab === "rating" && <RatingTab game={game} />}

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
              <small className="muted">PAY BACK ← → DRAW</small>
              <MoveSlider left={payRoom} right={drawRoom} value={cv} onChange={setCv}
                leftLabel={payRoom > 0 ? `Pay back ${usd0(payRoom)}` : "Nothing used"} rightLabel={drawRoom > 0 ? `Draw up to ${usd0(drawRoom)}` : "Fully used"} />
              <div className="row between small"><span className="muted">Used after · cash after</span><span>{usd0(cl.drawn + cv)} · {usd0(cash + cv)}</span></div>
              <div className="row between small"><span className="muted">Max limit now</span><span>{usd0(clMax)}</span></div>
              {cl.limit < clMax && <button className="mini" onClick={() => act({ type: "openCreditLine", limit: clMax })}>Raise limit to {usd0(clMax)}</button>}
            </div>
          )}
          <p className="tiny muted">The rate moves with the central bank and your rating ({rating}); a better rating also raises the maximum limit.</p>
        </section>
      )}
    </PlaceFrame>
  );
}
