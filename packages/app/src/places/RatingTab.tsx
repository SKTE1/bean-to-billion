import { weekToDate } from "@b2b/engine";
import {
  COVENANT_GRACE_WEEKS, bankView, RATINGS, RATING_TERMS, STARTUP_WEEKS, covenantLimit, creditFactors, creditLineMax, leverageRatio, sizeCap, trailing, type GameState,
} from "@b2b/engine";
import { usd0 } from "../lib/format";

const tone = (g: string) => (/^A/.test(g) || g === "BBB" ? "g-good" : g[0] === "B" ? "g-fair" : "g-bad");

/** Credit rating and loan covenant, as the bank sees them. */
export function RatingTab({ game }: { game: GameState }) {
  // The bank lends to one company and looks at all of them.
  const co = bankView(game);
  const c = co.credit;
  if (!c) return null;
  const terms = RATING_TERMS[c.rating];
  const factors = creditFactors(co);
  const t = trailing(co);
  const cap = sizeCap(co);
  const cov = c.covenant;
  const lev = leverageRatio(co);
  const testsFrom = cov.firstBorrowWeek === null ? null : cov.firstBorrowWeek + COVENANT_GRACE_WEEKS;
  const nextQuarter = Math.ceil((game.week + 1) / 13) * 13 - 1;

  return (
    <section className="stack">
      <div className="card rating-card">
        <div className={`rating-big ${tone(c.rating)}`}>{c.rating}</div>
        <div className="grow">
          <strong>{terms.label}</strong>
          <p className="tiny muted">Score {Math.round(c.score)}/100 · re-rated every 4 weeks</p>
          <div className="grade-scale">
            {RATINGS.map((g) => <span key={g} className={g === c.rating ? "on" : ""}>{g}</span>)}
          </div>
        </div>
      </div>

      <div className="card">
        <strong>What {c.rating} gets you</strong>
        <div className="row between small"><span className="muted">Borrowing room</span><span>up to {terms.capacity.toFixed(2).replace(/\.?0+$/, "")}× the standard</span></div>
        <div className="row between small"><span className="muted">Loan rates</span><span>{terms.spread === 0 ? "standard" : `${terms.spread < 0 ? "−" : "+"}${Math.abs(terms.spread * 100).toFixed(1)}%`}</span></div>
        <div className="row between small"><span className="muted">Credit line up to</span><span>{usd0(creditLineMax(game))}</span></div>
        {cap.nextAt !== null && RATINGS.indexOf(c.rating) <= RATINGS.indexOf(cap.max) && (
          <p className="tiny muted">Small companies top out at {cap.max}. Grow past {usd0(cap.nextAt * 100)} revenue a year to go higher.</p>
        )}
        {t.weeks < STARTUP_WEEKS && <p className="tiny muted">Start-up period: the bank won't rate you below B until it has {STARTUP_WEEKS} weeks of your results, unless you're overdrawn.</p>}
      </div>

      <div className="card">
        <div className="row between"><strong>The bank's scorecard</strong><span className="tiny muted">last {t.weeks} wks</span></div>
        {t.weeks < 8 && <p className="tiny muted">Not enough history yet: the bank needs 8 weeks of results.</p>}
        {factors.map((f) => (
          <div key={f.id} className="factor">
            <div className="row between small"><span>{f.label}</span><span className="tiny muted">{Math.round(f.points)}/{f.max}</span></div>
            <div className="meter" style={{ background: "var(--line)" }}><span style={{ width: `${(f.points / f.max) * 100}%` }} /></div>
            <p className="tiny muted">{f.note}</p>
          </div>
        ))}
      </div>

      <div className={`card ${cov.status !== "ok" ? "losing" : ""}`}>
        <div className="row between"><strong>Loan covenant</strong><span className={`badge ${cov.status === "ok" ? "good" : "warn"}`}>{cov.status === "ok" ? "OK" : cov.status === "waiver" ? "WAIVER" : "BROKEN"}</span></div>
        <p className="tiny muted">Rule: net debt (loans minus cash) at most {covenantLimit(co)}× a year of EBITDA (what all your companies earn before interest, tax and wear). Tested every quarter, starting a year after your first loan.</p>
        <div className="row between small"><span className="muted">Right now</span><b>{lev === 0 ? "no net debt" : Number.isFinite(lev) ? `${lev.toFixed(1)}×` : "no earnings yet"}</b></div>
        <div className="row between small"><span className="muted">Next test</span><span>{testsFrom === null ? "no loans" : testsFrom > nextQuarter ? `from ${weekToDate(testsFrom)}` : `end of ${weekToDate(nextQuarter)}`}</span></div>
        {cov.status === "waiver" && <p className="tiny neg">Broken once: +1% on your loans. Break it again and the bank shortens your loans.</p>}
        {cov.status === "breach" && <p className="tiny neg">Broken twice: shorter loans and no new lending until you're back under {covenantLimit(co)}×. Repay debt or grow profits.</p>}
      </div>
    </section>
  );
}
