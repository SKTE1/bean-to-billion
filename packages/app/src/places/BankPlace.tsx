import { useState } from "react";
import {
  COVENANT_GRACE_WEEKS, CREDIT_COMMITMENT_FEE, INSOLVENCY_WEEKS, LOAN_PRODUCTS, LOAN_TERMS, RATING_TERMS, REFINANCE_FEE, annuityWeeklyPayment, borrowingCapacity, covenantLimit, creditLineMax, creditLineRate,
  equityOf, groupDebt, leverageRatio, loanOffer, loanRate, refinanceRate, totalDebt, trailing, type Entity, type GameState, type Loan, type LoanTerm,
} from "@b2b/engine";
import { useApp } from "../store";
import { AmountPicker } from "../components/AmountPicker";
import { MoveSlider } from "../components/MoveSlider";
import { PlaceFrame } from "../components/PlaceFrame";
import { usd, usd0, usdShort } from "../lib/format";
import { Icon, IconTile } from "../ui/Icon";
import { OwnBank } from "./OwnBank";
import { RatesTab } from "./RatesTab";
import { RatingTab } from "./RatingTab";

type Tab = "loans" | "credit" | "rates" | "rating";
const rateOf = (l: Loan) => l.annualRate + (l.penalty ?? 0);
const pc = (x: number, d = 1) => `${(x * 100).toFixed(d)}%`;
/** Whole dollars when small, "$4.8M" when big. */
const short = (c: number) => (Math.abs(c) < 1_000_000 ? usd0(Math.round(c)) : usdShort(Math.round(c)));
/** Interest still to come on a balance that is paid off in equal weekly parts. */
const interestLeft = (balance: number, rate: number, weeks: number) => (balance <= 0 || weeks <= 0 ? 0 : Math.max(0, annuityWeeklyPayment(balance, rate, weeks) * weeks - balance));

export function BankPlace() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act);
  const [tab, setTab] = useState<Tab>("loans");
  const co = game.entities[game.mainCompanyId]!, cl = co.creditLine, cash = co.ledger.cash;
  const [years, setYears] = useState<LoanTerm>(5), [wanted, setWanted] = useState<number | null>(null);
  const offer = loanOffer(co, years), amount = Math.min(offer, wanted ?? Math.round(offer / 200_000) * 100_000), rate = loanRate(game, co, years);
  const weekly = amount > 0 ? annuityWeeklyPayment(amount, rate, years * 52) : 0;
  const clMax = creditLineMax(game), clRate = creditLineRate(game, co);
  const [limitRaw, setLimit] = useState(Math.min(1_000_000, clMax)), limit = Math.min(limitRaw, clMax);
  const [cvRaw, setCv] = useState(0);
  const drawRoom = cl ? cl.limit - cl.drawn : 0, payRoom = cl ? Math.max(0, Math.min(cl.drawn, cash)) : 0, cv = Math.max(-payRoom, Math.min(drawRoom, cvRaw));
  const rating = co.credit?.rating ?? "B", cov = co.credit?.covenant.status ?? "ok";
  const danger = loanDanger(co, amount, weekly);

  const footer = tab === "loans" ? (
    <button className={`btn ${danger.length ? "danger" : "primary"}`} disabled={amount <= 0} onClick={() => { act({ type: "takeLoan", amount, years }); setWanted(null); }}>
      {amount > 0 ? <>{danger.length ? "Take the risk: b" : "B"}orrow {usd0(amount)}<span className="btn-sub">{years} year{years > 1 ? "s" : ""} · {pc(rate)} · {usd0(weekly)} a week</span></> : offer > 0 ? <>Choose an amount<span className="btn-sub">Up to {usd0(offer)}</span></> : <>No room to borrow<span className="btn-sub">{rating === "D" ? "The bank doesn't lend to companies in default" : cov === "breach" ? "Covenant broken: no new loans" : `Rated ${rating}: debt may be at most ${RATING_TERMS[rating].capacity}× your equity`}</span></>}
    </button>
  ) : tab !== "credit" ? null : !cl ? (
    <button className="btn primary" disabled={limit <= 0} onClick={() => act({ type: "openCreditLine", limit })}>
      Open a credit line of {usd0(limit)}<span className="btn-sub">{usd0(Math.round(limit * 0.01))} once (1%) · {pc(clRate)} a year on what you use</span>
    </button>
  ) : (
    <button className="btn primary" disabled={cv === 0} onClick={() => { act(cv > 0 ? { type: "drawCredit", amount: cv } : { type: "repayCredit", amount: -cv }); setCv(0); }}>
      {cv > 0 ? <>Draw {usd0(cv)}<span className="btn-sub">{usd0(((cl.drawn + cv) * clRate) / 52)} interest a week after this</span></> : cv < 0 ? <>Pay back {usd0(-cv)}<span className="btn-sub">{usd0(cl.drawn + cv)} still used after this</span></> : <>Slide to draw or pay back<span className="btn-sub">Right draws, left pays back</span></>}
    </button>
  );

  return (
    <PlaceFrame title="City Bank" subtitle={`${usd0(cash)} in your account`} icon="bank" footer={footer}>
      <Overview game={game} co={co} clRate={clRate} />
      <div className="seg bank-tabs">
        {([["loans", "Loans", co.loans.length ? `${co.loans.length} running` : "fixed term"], ["credit", "Credit line", cl ? `${usdShort(cl.limit - cl.drawn)} free` : "flexible"], ["rates", "Rates", "six banks"], ["rating", "Rating", rating + (cov !== "ok" ? " · warning" : "")]] as const).map(([id, name, sub]) => (
          <button key={id} className={tab === id ? "on" : ""} onClick={() => setTab(id)}>{name}<small>{sub}</small></button>
        ))}
      </div>

      {tab === "loans" && (
        <section className="stack">
          <div className="card">
            <strong>Borrow money</strong>
            <div className="offers">
              {LOAN_TERMS.map((t) => (
                <button key={t} className={`offer ${years === t ? "on" : ""}`} onClick={() => setYears(t)}>
                  <small>{LOAN_PRODUCTS[t].label}</small><b>{t} year{t > 1 ? "s" : ""}</b><span className="offer-amt">{pc(loanRate(game, co, t))}</span><small>up to {usdShort(loanOffer(co, t))}</small>
                </button>
              ))}
            </div>
            {offer > 0 && <>
              <AmountPicker label="You borrow" value={amount} max={offer} onChange={setWanted} />
              <div className="kv">
                <span>You pay every week</span><b>{usd0(weekly)}</b>
                <span>Interest in total</span><b>{usd0(interestLeft(amount, rate, years * 52))}</b>
                <span>You owe after this</span><b>{usd0(totalDebt(co) + amount)}</b>
              </div>
            </>}
            {danger.map((d) => <Warn key={d}>{d}</Warn>)}
            <p className="tiny muted">Your rating ({rating}) lets you owe {RATING_TERMS[rating].capacity}× your equity of {usdShort(equityOf(co))}. Longer loans are bigger and cost less per year.</p>
          </div>
          {co.loans.length > 0 && <h3>Your loans</h3>}
          {[...co.loans].sort((a, b) => rateOf(b) - rateOf(a)).map((l) => <LoanCard key={l.id} game={game} co={co} l={l} />)}
          <OwnBank />
        </section>
      )}

      {tab === "credit" && (
        <section className="stack">
          <div className="card">
            <strong>{cl ? "Draw or pay back" : "Money for a bad week"}</strong>
            <p className="small muted">Use it and pay it back whenever you like. If your account goes below zero, it steps in by itself. You pay {pc(clRate)} a year on what you use and {pc(CREDIT_COMMITMENT_FEE)} on the rest.</p>
            {cl && <>
              <div className="bank-line"><span style={{ width: `${(Math.min(cl.drawn, cl.drawn + cv) / cl.limit) * 100}%` }} />{cv !== 0 && <i className={cv > 0 ? "more" : "less"} style={{ width: `${(Math.abs(cv) / cl.limit) * 100}%` }} />}</div>
              <div className="row between small"><span>{usd0(cl.drawn + cv)} used</span><span className="muted">{usd0(cl.limit - cl.drawn - cv)} free</span></div>
              <MoveSlider left={payRoom} right={drawRoom} value={cv} onChange={setCv} name="Pay back or draw"
                leftLabel={payRoom > 0 ? `Pay back ${usd0(payRoom)}` : "Nothing to pay back"} rightLabel={drawRoom > 0 ? `Draw ${usd0(drawRoom)}` : "Fully used"} />
              <ExactSteps value={cv} min={-payRoom} max={drawRoom} onChange={setCv} />
              <div className="kv"><span>In your account after this</span><b>{usd0(cash + cv)}</b><span>Interest a week</span><b>{usd0(((cl.drawn + cv) * clRate) / 52 + ((cl.limit - cl.drawn - cv) * CREDIT_COMMITMENT_FEE) / 52)}</b></div>
              {cv > 0 && cl.drawn + cv > cl.limit * 0.9 && <Warn>Only {usd0(cl.limit - cl.drawn - cv)} is left for a bad week. After that an overdraft costs 18% a year, and {INSOLVENCY_WEEKS} weeks below zero are the end of your company.</Warn>}
              {cl.drawn > 0 && clRate > loanRate(game, co, 5) + 0.005 && <p className="tiny muted">A 5-year loan costs {pc(loanRate(game, co, 5))}: cheaper for money you need for longer.</p>}
            </>}
            {!cl && <AmountPicker label="Your limit" value={limit} min={100_000} max={clMax} onChange={setLimit} />}
          </div>
          {cl && <LimitCard key={cl.limit} game={game} co={co} />}
        </section>
      )}
      {tab === "rates" && <RatesTab game={game} />}
      {tab === "rating" && <RatingTab game={game} />}
    </PlaceFrame>
  );
}

const Warn = ({ children }: { children: React.ReactNode }) => <div className="bank-warn"><Icon name="warning" size={20} /><span>{children}</span></div>;

/** What makes a new loan dangerous, in numbers. */
function loanDanger(co: Entity, amount: number, weekly: number): string[] {
  if (amount <= 0) return [];
  const out: string[] = [], t = trailing(co), limit = covenantLimit(co), net = Math.max(0, totalDebt(co) + amount - Math.max(0, co.ledger.cash));
  const earn = t.ebitda / 52, pay = weekly + co.loans.reduce((a, l) => a + l.weeklyPayment, 0);
  if (t.weeks >= 8 && earn <= 0) out.push(`Your company loses ${usd0(-earn)} a week before interest. This loan adds ${usd0(weekly)} to that.`);
  else if (t.weeks >= 8 && pay > earn * 0.8) out.push(`You earn about ${usd0(earn)} a week before interest and would pay ${usd0(pay)} to the bank.`);
  if (t.weeks >= 8 && t.ebitda > 0 && net / t.ebitda > limit * 0.85) out.push(`Once you spend it you owe ${(net / t.ebitda).toFixed(1)}× your yearly earnings. Above ${limit}× the bank adds 1% to your loans, and the second time it shortens them. It checks from ${COVENANT_GRACE_WEEKS} weeks after your first loan.`);
  return out;
}

/** What do I owe, what may I borrow, what does it cost a week. */
function Overview({ game, co, clRate }: { game: GameState; co: Entity; clRate: number }) {
  const cl = co.creditLine, debt = totalDebt(co), others = groupDebt(game) - debt;
  const interest = co.loans.reduce((a, l) => a + (l.balance * rateOf(l)) / 52, 0) + (cl ? (cl.drawn * clRate) / 52 + ((cl.limit - cl.drawn) * cl.commitmentFee) / 52 : 0);
  const week = co.loans.reduce((a, l) => a + l.weeklyPayment, 0) + (cl ? (cl.drawn * clRate) / 52 + ((cl.limit - cl.drawn) * cl.commitmentFee) / 52 : 0);
  return (
    <div className="bank-over">
      <div><small>You owe</small><b>{usdShort(debt)}</b><small>{debt === 0 ? "nothing" : !co.loans.length ? "on the credit line" : cl?.drawn ? "loans and line" : "in loans"}</small></div>
      <div><small>You may borrow</small><b>{usdShort(borrowingCapacity(co))}</b><small>more</small></div>
      <div><small>It costs a week</small><b>{short(week)}</b><small>{interest > 0 ? `${short(interest)} interest` : "no interest"}</small></div>
      {others > 0 && <p className="tiny muted">Your other companies owe {usdShort(others)} in mortgages and loans of their own.</p>}
    </div>
  );
}

function LoanCard({ game, co, l }: { game: GameState; co: Entity; l: Loan }) {
  const act = useApp((s) => s.act), cash = Math.max(0, co.ledger.cash), max = Math.min(l.balance, cash);
  const [early, setEarly] = useState(false), [raw, setRaw] = useState<number | null>(null);
  const pay = Math.min(max, raw ?? (max === l.balance ? max : Math.round(max / 200_000) * 100_000)), left = l.balance - pay;
  const next = left > 0 ? annuityWeeklyPayment(left, rateOf(l), l.weeksLeft) : 0, saved = interestLeft(l.balance, rateOf(l), l.weeksLeft) - interestLeft(left, rateOf(l), l.weeksLeft);
  const today = refinanceRate(game, co, l), fee = Math.round(l.balance * REFINANCE_FEE), cheaper = (co.credit?.covenant.status ?? "ok") === "ok" && today <= l.annualRate - 0.0025;
  const gain = interestLeft(l.balance, rateOf(l), l.weeksLeft) - interestLeft(l.balance, today, l.weeksLeft) - fee, lev = leverageRatio(co);
  return (
    <div className="card">
      <div className="row"><IconTile name="money" size={38} tone="blue" />
        <div className="grow"><strong>{usd0(l.balance)} left</strong><div className="tiny muted">of {usd0(l.principal)} · {l.weeksLeft > 104 ? `${(l.weeksLeft / 52).toFixed(1)} years` : `${l.weeksLeft} weeks`} to go</div></div>
        <div className="right"><b>{pc(l.annualRate)}</b><div className="tiny muted">{usd0(l.weeklyPayment)} a week</div></div>
      </div>
      <div className="meter thin"><span style={{ width: `${(1 - l.balance / l.principal) * 100}%` }} /></div>
      {!!l.penalty && <Warn>{pc(l.penalty, 0)} extra because your covenant is broken: you owe {Number.isFinite(lev) ? `${lev.toFixed(1)}×` : "more than"} your yearly earnings, the limit is {covenantLimit(co)}×.</Warn>}
      {!!l.bankCut && <p className="tiny pos">{pc(l.bankCut)} cheaper at your own bank</p>}
      {!early ? (
        <div className="row bank-acts"><button className="mini" disabled={cash <= 0} onClick={() => setEarly(true)}>Pay back early</button>
          {cheaper && <button className="mini" disabled={co.ledger.cash < fee} onClick={() => act({ type: "refinanceLoan", loanId: l.id })}>Refinance at {pc(today)}</button>}</div>
      ) : <>
        <div className="divider" />
        <AmountPicker label="You pay back now" value={pay} max={max} onChange={setRaw} />
        <div className="kv"><span>Interest you save</span><b className="pos">{usd0(saved)}</b><span>New payment</span><b>{next ? `${usd0(next)} a week` : "none, loan closed"}</b><span>In your account after this</span><b>{usd0(co.ledger.cash - pay)}</b></div>
        <p className="tiny muted">No fee. {max < l.balance ? `To close the loan you need ${usd0(l.balance)}.` : "The end date stays the same if you pay a part."}</p>
        <div className="row"><button className="btn small grow" onClick={() => setEarly(false)}>Not now</button><button className="btn small primary grow" disabled={pay <= 0} onClick={() => { act({ type: "repayLoan", loanId: l.id, amount: pay }); setEarly(false); setRaw(null); }}>{pay >= l.balance ? "Close the loan" : `Pay ${usdShort(pay)}`}</button></div>
      </>}
      {cheaper && !early && <p className="tiny muted">Today's rate is lower. Refinancing costs {usd0(fee)} (1%) and {gain > 0 ? <>saves about {usd0(gain)} after that fee.</> : <b className="neg">costs more than it saves: {usd0(-gain)}.</b>}</p>}
    </div>
  );
}

/** − and + for the two-way slider. */
function ExactSteps({ value, min, max, onChange }: { value: number; min: number; max: number; onChange: (v: number) => void }) {
  const clamp = (v: number) => Math.max(min, Math.min(max, v));
  return <div className="amount-quick">{[-1_000_000, -100_000, 100_000, 1_000_000].map((d) => <button key={d} disabled={clamp(value + d) === value} onClick={() => onChange(clamp(value + d))}>{d < 0 ? "−" : "+"}${Math.abs(d) / 100_000}k</button>)}</div>;
}

function LimitCard({ game, co }: { game: GameState; co: Entity }) {
  const act = useApp((s) => s.act), cl = co.creditLine!, most = Math.max(creditLineMax(game), cl.limit), least = Math.max(100_000, Math.ceil(cl.drawn / 100_000) * 100_000);
  const [v, setV] = useState(cl.limit), fee = Math.round(Math.max(0, v - cl.limit) * 0.01);
  return (
    <div className="card">
      <strong>Your limit</strong>
      <AmountPicker label="Limit" value={v} min={least} max={most} onChange={setV} quick={false} />
      <button className="btn small" disabled={v === cl.limit} onClick={() => act({ type: "openCreditLine", limit: v })}>{v > cl.limit ? `Raise it · ${usd(fee)} once` : v < cl.limit ? "Lower it · free" : `Now ${usd0(cl.limit)}`}</button>
      <p className="tiny muted">The bank goes up to {usd0(creditLineMax(game))} for a company rated {co.credit?.rating ?? "B"}. A better rating raises that and lowers the rate.</p>
    </div>
  );
}
