import { useState } from "react";
import {
  CITIES, COVENANT_GRACE_WEEKS, LOAN_PRODUCTS, LOAN_TERMS, RATE_AREAS, REFINANCE_FEE, annuityWeeklyPayment, areaOf, bankView, borrowingCapacity, covenantLimit, creditLineRate, groupDebt, groupMoney, leverageRatio,
  loanOffer, loanRate, rateLine, rateOutlook, refinanceRate, totalDebt, trailing, valuation, weekToDate, type Entity, type GameState, type Loan, type LoanTerm,
} from "@b2b/engine";
import { useApp } from "../store";
import { AmountPicker } from "../components/AmountPicker";
import { MoveSlider } from "../components/MoveSlider";
import { PlaceFrame } from "../components/PlaceFrame";
import { purse } from "../lib/group";
import { usd0, usdShort } from "../lib/format";
import { Icon, IconTile } from "../ui/Icon";
import { LineChart } from "../ui/LineChart";
import { BankDebts } from "./BankDebts";
import { OwnBank } from "./OwnBank";
import { RatesTab } from "./RatesTab";
import { RatingTab } from "./RatingTab";

type Tab = "loans" | "credit" | "debts";
const rateOf = (l: Loan) => l.annualRate + (l.penalty ?? 0);
const pc = (x: number, d = 1) => `${(x * 100).toFixed(d)}%`;
/** Whole dollars when small, "$4.8M" when big. */
const short = (c: number) => (Math.abs(c) < 100_000_000 ? usd0(Math.round(c)) : usdShort(Math.round(c)));
/** Interest still to come on a balance that is paid off in equal weekly parts. */
const interestLeft = (balance: number, rate: number, weeks: number) => (balance <= 0 || weeks <= 0 ? 0 : Math.max(0, annuityWeeklyPayment(balance, rate, weeks) * weeks - balance));

/** The bank: three loan offers a week, or the credit line. Rates abroad and your rating are one tap further. */
export function BankPlace({ tab: at }: { tab?: Tab }) {
  const game = useApp((s) => s.game)!, [tab, setTab] = useState<Tab>(at ?? "loans"), [more, setMore] = useState<"rates" | "rating" | null>(null);
  const co = game.entities[game.mainCompanyId]!, cl = co.creditLine, rating = co.credit?.rating ?? "B";
  const go = (m: typeof more) => { setMore(m); requestAnimationFrame(() => document.querySelector(".place-scroll")?.scrollTo({ top: 0 })); };
  if (more) return (
    <PlaceFrame title={more === "rates" ? "Interest rates" : "Your credit rating"} subtitle={more === "rates" ? "Six central banks" : "How the bank sees your group"} icon="bank" onBack={() => go(null)}>
      {more === "rates" ? <RatesTab game={game} /> : <RatingTab game={game} />}
    </PlaceFrame>
  );
  const worth = valuation(game).equity, owe = groupDebt(game);
  return (
    <PlaceFrame title="City Bank" subtitle={purse(game)} icon="bank">
      <div className="bank-over">
        <div><small>Your group is worth</small><b>{short(worth)}</b></div>
        <button onClick={() => setTab("debts")}><small>It owes</small><b>{short(owe)}</b></button>
      </div>
      <div className="seg bank-tabs">
        {([["loans", "Loans", "to build and buy"], ["credit", "Credit", cl ? "for a bad week" : "closed"], ["debts", "All debts", owe > 0 ? usdShort(owe) : "none"]] as const).map(([id, name, sub]) => (
          <button key={id} className={tab === id ? "on" : ""} aria-pressed={tab === id} onClick={() => setTab(id)}>{name}<small>{sub}</small></button>
        ))}
      </div>
      {tab === "loans" ? <Loans game={game} co={co} /> : tab === "credit" ? <Credit game={game} co={co} /> : <BankDebts game={game} />}
      <div className="card bank-more">
        <button onClick={() => go("rates")}><IconTile name="chart" size={38} tone="blue" /><span className="grow"><b>Interest rates</b><small>{RATE_AREAS.length} central banks and what they may do</small></span><Icon name="next" size={18} /></button>
        <button onClick={() => go("rating")}><IconTile name="shield" size={38} tone="gold" /><span className="grow"><b>Your rating: {rating}</b><small>{(co.credit?.covenant.status ?? "ok") === "ok" ? "A better one means larger and cheaper loans" : "Warning: you owe too much for what you earn"}</small></span><Icon name="next" size={18} /></button>
      </div>
    </PlaceFrame>
  );
}

const WHAT: Record<LoanTerm, string> = { 2: "For a café or a restaurant", 5: "For a few places at once", 10: "For big plans that take time" };
/** A loan pays for itself when what you buy with it is earned back within this many years: the same number every plan shows. */
const carries = (amount: number, weekly: number) => { const y = amount / weekly / 52; return `${y.toFixed(1)} years`; };

function Loans({ game, co }: { game: GameState; co: Entity }) {
  const act = useApp((s) => s.act), offers = LOAN_TERMS.map((t) => ({ t, amount: loanOffer(game, t) })), none = offers.every((o) => o.amount <= 0);
  const area = areaOf(co.hqCity), o = rateOutlook(game, area), status = co.credit?.covenant.status;
  return (
    <section className="stack">
      <div className="card bank-rate">
        <div className="row between"><strong>Base rate in {CITIES[co.hqCity].country}</strong><b>{pc(o.rate, 2)}</b></div>
        {game.banking?.week !== undefined && <LineChart height={96} room={0.015} series={[{ name: "Base rate", color: "var(--blue)", points: rateLine(game, area), step: true }]} format={(v) => pc(v, 2)} label={weekToDate} />}
      </div>
      <div className="row between bank-head"><h3>This week's offers</h3><small className="muted">the rate stays the same</small></div>
      {none ? <Warn>{co.credit?.rating === "D" ? "The bank doesn't lend to companies in default." : status === "breach" ? "You owe too much for what you earn, so there are no new loans now." : "You have borrowed all you can. Pay something back, or let your group grow."}</Warn>
        : offers.map(({ t, amount }) => {
          if (amount <= 0) return null;
          const rate = loanRate(game, co, t), weekly = annuityWeeklyPayment(amount, rate, t * 52), danger = loanDanger(game, amount, weekly)[0];
          return (
            <div key={t} className="card bank-offer">
              <div className="row between"><span><strong>{LOAN_PRODUCTS[t].label}</strong><small className="muted">{WHAT[t]}</small></span><span className="badge blue">{t} year{t > 1 ? "s" : ""}</span></div>
              <b className="bank-sum">{short(amount)}</b>
              <div className="facts">
                <div className="fact"><small>Rate</small><b>{pc(rate)}</b></div>
                <div className="fact"><small>Each week</small><b>{short(weekly)}</b></div>
                <div className="fact"><small>Interest in all</small><b>{short(interestLeft(amount, rate, t * 52))}</b></div>
              </div>
              {danger && <Warn>{danger}</Warn>}
              <p className="bank-carry"><Icon name="check" size={17} /><span>Pays for itself if you buy something that is <b>paid back within {carries(amount, weekly)}</b></span></p>
              <button className="btn primary" onClick={() => act({ type: "takeLoan", amount, years: t })}>Borrow {short(amount)}</button>
            </div>
          );
        })}
      <p className="tiny muted">New amounts every week: they grow with the value of your group. You can still borrow {short(borrowingCapacity(game))} in all.</p>
      {co.loans.length > 0 && <h3>Your loans</h3>}
      {[...co.loans].sort((a, b) => rateOf(b) - rateOf(a)).map((l) => <LoanCard key={l.id} game={game} co={co} l={l} />)}
      <OwnBank />
    </section>
  );
}

/** One slider: left pays back, right draws. The limit follows the value of the group by itself. */
function Credit({ game, co }: { game: GameState; co: Entity }) {
  const act = useApp((s) => s.act), [raw, setRaw] = useState(0);
  const { limit, drawn } = co.creditLine ?? { limit: 0, drawn: 0 }, rate = creditLineRate(game, co);
  const pay = Math.max(0, Math.min(drawn, groupMoney(game))), draw = Math.max(0, limit - drawn), v = Math.max(-pay, Math.min(draw, raw)), after = drawn + v;
  const long = loanOffer(game, 10), week = (sum: number) => annuityWeeklyPayment(sum, loanRate(game, co, 10), 520), swap = Math.min(drawn, long), times = rate / loanRate(game, co, 10);
  const slide = (x: number) => { const step = Math.max(limit, drawn) > 100_000_000 ? 1_000_000 : 10_000; setRaw(x === draw || x === -pay ? x : Math.round(x / step) * step); };
  return (
    <section className="stack">
      {swap > 0 && <div className="card bank-swap">
        <strong>Make it a loan</strong>
        <div className="bank-two">
          <div className="fact"><small>Now, on credit</small><b className="neg">{short((swap * rate) / 52)} a week</b><small>only interest, it never ends</small></div>
          <Icon name="next" size={18} className="muted" />
          <div className="fact"><small>As a 10-year loan</small><b>{short(week(swap))} a week</b><small>then it is paid off</small></div>
        </div>
        <button className="btn primary" onClick={() => { act({ type: "takeLoan", amount: swap, years: 10 }, { type: "repayCredit", amount: swap }); setRaw(0); }}>Move {short(swap)} to a loan</button>
      </div>}
      <div className="card bank-credit">
        <div className="facts">
          <div className="fact"><small>Used</small><b>{short(drawn)}</b></div>
          <div className="fact"><small>Still free</small><b>{short(draw)}</b></div>
          <div className="fact"><small>Limit</small><b>{short(limit)}</b></div>
        </div>
        <div className="bank-now"><small>{v > 0 ? "You draw" : v < 0 ? "You pay back" : "Slide to draw or pay back"}</small><b>{short(Math.abs(v))}</b></div>
        <MoveSlider left={pay} right={draw} value={v} onChange={slide} name="Pay back or draw" leftLabel={pay > 0 ? `Pay back ${usdShort(pay)}` : "Nothing to pay back"} rightLabel={draw > 0 ? `Draw ${usdShort(draw)}` : "All used"} />
        <div className="kv"><span>Used after this</span><b>{short(after)}</b><span>Interest</span><b>{short((after * rate) / 52)} a week</b>{v > 0 && long >= v && <><span>As a 10-year loan</span><b>{short(week(v))} a week, and paid off</b></>}</div>
        <button className="btn primary" disabled={v === 0} onClick={() => { act(v > 0 ? { type: "drawCredit", amount: v } : { type: "repayCredit", amount: -v }); setRaw(0); }}>{v > 0 ? `Draw ${short(v)}` : v < 0 ? `Pay back ${short(-v)}` : "Move the slider"}</button>
      </div>
      <p className="bank-carry"><Icon name="shield" size={17} /><span><b>For when the bills come first.</b> {pc(rate)} a year on what you use{times >= 1.5 ? `, ${times.toFixed(1)}× the price of a loan` : ""}. Want to build or buy? Take a loan.</span></p>
      <p className="tiny muted">Nothing to pay on what you don't use. The limit follows the value of your group every week. Nothing is drawn by itself: only you can borrow.</p>
    </section>
  );
}

const Warn = ({ children }: { children: React.ReactNode }) => <div className="bank-warn"><Icon name="warning" size={20} /><span>{children}</span></div>;

/** What makes a new loan dangerous, in numbers. */
function loanDanger(game: GameState, amount: number, weekly: number): string[] {
  if (amount <= 0) return [];
  // Your whole group pays it back, so the whole group counts. What stands against a building has its own limit.
  const co = bankView(game), out: string[] = [], t = trailing(co), limit = covenantLimit(co), net = Math.max(0, totalDebt(co) - co.loans.reduce((a, l) => a + (l.secured ? l.balance : 0), 0) + amount - Math.max(0, co.ledger.cash));
  const earn = t.ebitda / 52, pay = weekly + co.loans.reduce((a, l) => a + l.weeklyPayment, 0);
  if (t.weeks >= 8 && earn <= 0) out.push(`You lose ${short(-earn)} a week before interest. This loan adds ${short(weekly)} to that, until what you buy earns it.`);
  else if (t.weeks >= 8 && pay > earn * 0.8) out.push(`Heavy until what you buy earns: you would pay the bank ${short(pay)} of the ${short(earn)} you earn a week now.`);
  if (t.weeks >= 8 && t.ebitda > 0 && net / t.ebitda > limit * 0.85) out.push(`Once you spend it you owe ${(net / t.ebitda).toFixed(1)}× your yearly earnings. Above ${limit}× the bank adds 1% to your loans, and the second time it shortens them. It checks from ${COVENANT_GRACE_WEEKS} weeks after your first loan.`);
  return out;
}

function LoanCard({ game, co, l }: { game: GameState; co: Entity; l: Loan }) {
  const act = useApp((s) => s.act), cash = Math.max(0, groupMoney(game)), max = Math.min(l.balance, cash);
  const [early, setEarly] = useState(false), [raw, setRaw] = useState<number | null>(null);
  const pay = Math.min(max, raw ?? (max === l.balance ? max : Math.round(max / 200_000) * 100_000)), left = l.balance - pay;
  const next = left > 0 ? annuityWeeklyPayment(left, rateOf(l), l.weeksLeft) : 0, saved = interestLeft(l.balance, rateOf(l), l.weeksLeft) - interestLeft(left, rateOf(l), l.weeksLeft);
  const today = refinanceRate(game, co, l), fee = Math.round(l.balance * REFINANCE_FEE), cheaper = (co.credit?.covenant.status ?? "ok") === "ok" && today <= l.annualRate - 0.0025;
  const gain = interestLeft(l.balance, rateOf(l), l.weeksLeft) - interestLeft(l.balance, today, l.weeksLeft) - fee, lev = leverageRatio(bankView(game));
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
          {cheaper && <button className="mini" disabled={cash < fee} onClick={() => act({ type: "refinanceLoan", loanId: l.id })}>Refinance at {pc(today)}</button>}</div>
      ) : <>
        <div className="divider" />
        <AmountPicker label="You pay back now" value={pay} max={max} onChange={setRaw} />
        <div className="kv"><span>Interest you save</span><b className="pos">{usd0(saved)}</b><span>New payment</span><b>{next ? `${usd0(next)} a week` : "none, loan closed"}</b><span>Your cash after this</span><b>{usd0(cash - pay)}</b></div>
        <p className="tiny muted">No fee. {max < l.balance ? `To close the loan you need ${usd0(l.balance)}.` : "The end date stays the same if you pay a part."}</p>
        <div className="row"><button className="btn small grow" onClick={() => setEarly(false)}>Not now</button><button className="btn small primary grow" disabled={pay <= 0} onClick={() => { act({ type: "repayLoan", loanId: l.id, amount: pay }); setEarly(false); setRaw(null); }}>{pay >= l.balance ? "Close the loan" : `Pay ${usdShort(pay)}`}</button></div>
      </>}
      {cheaper && !early && <p className="tiny muted">Today's rate is lower. Refinancing costs {usd0(fee)} (1%) and {gain > 0 ? <>saves about {usd0(gain)} after that fee.</> : <b className="neg">costs more than it saves: {usd0(-gain)}.</b>}</p>}
    </div>
  );
}
