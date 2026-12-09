import {
  CENTRAL_BANK, CITIES, COVENANT_GRACE_WEEKS, COVENANT_MAX_LEVERAGE, PHASE_LABEL, RATE_AREA, RATINGS, RATING_TERMS, STARTUP_WEEKS,
  creditFactors, economyDemand, economyMood, gapOf, leverageRatio, sizeCap, trailing, type GameState,
} from "@b2b/engine";
import { Sparkline } from "../components/Sparkline";
import { usd0 } from "../lib/format";

const GRADE_COLOR: Record<string, string> = {
  AAA: "#1f8a5b", AA: "#1f8a5b", A: "#3c9a5f", BBB: "#7a9a3c", BB: "#c99a1c", B: "#d08a2c", CCC: "#d1453b", D: "#9b1c1c",
};

/** Credit rating, loan covenant and the economy, as the bank sees them. */
export function RatingTab({ game }: { game: GameState }) {
  const co = game.entities[game.mainCompanyId]!;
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

  const city = co.hqCity;
  const country = CITIES[city].country;
  const area = RATE_AREA[country] ?? "EUR";
  const gap = gapOf(game, city);
  const mood = economyMood(gap);
  const e = game.economy;
  const avgDemand = (economyDemand(game, city, "office") + economyDemand(game, city, "tourists") + economyDemand(game, city, "families") + economyDemand(game, city, "students")) / 4;

  return (
    <section className="stack">
      <div className="card rating-card">
        <div className="rating-big" style={{ background: GRADE_COLOR[c.rating] }}>{c.rating}</div>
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
        <div className="row between small"><span className="muted">Borrowing room</span><span>up to {terms.capacity.toFixed(2).replace(/\.?0+$/, "")}× equity</span></div>
        <div className="row between small"><span className="muted">Loan rates</span><span>{terms.spread === 0 ? "standard" : `${terms.spread < 0 ? "−" : "+"}${Math.abs(terms.spread * 100).toFixed(1)}%`}</span></div>
        <div className="row between small"><span className="muted">Credit line up to</span><span>{usd0(Math.round(1_500_000 * terms.creditLine / 100_000) * 100_000)}</span></div>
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
        <div className="row between"><strong>Loan covenant</strong><span className={`badge ${cov.status === "ok" ? "" : "warn"}`}>{cov.status === "ok" ? "OK" : cov.status === "waiver" ? "WAIVER" : "BROKEN"}</span></div>
        <p className="tiny muted">Rule: net debt (loans minus cash) at most {COVENANT_MAX_LEVERAGE}× a year of EBITDA (profit before interest, tax and depreciation). Tested every quarter, starting a year after your first loan.</p>
        <div className="row between small"><span className="muted">Right now</span><b>{lev === 0 ? "no net debt" : Number.isFinite(lev) ? `${lev.toFixed(1)}×` : "no earnings yet"}</b></div>
        <div className="row between small"><span className="muted">Next test</span><span>{testsFrom === null ? "no loans" : testsFrom > nextQuarter ? `from week ${testsFrom + 1}` : `end of week ${nextQuarter + 1}`}</span></div>
        {cov.status === "waiver" && <p className="tiny neg">Broken once: +1% on your loans. Break it again and the bank shortens your loans.</p>}
        {cov.status === "breach" && <p className="tiny neg">Broken twice: shorter loans and no new lending until you're back under {COVENANT_MAX_LEVERAGE}×. Repay debt or grow profits.</p>}
      </div>

      <div className="card">
        <div className="row between"><strong>Economy · {country}</strong><span className={`badge ${mood.tone === "bad" ? "warn" : ""}`}>{mood.label}</span></div>
        <div className="row between small"><span className="muted">World cycle</span><span>{PHASE_LABEL[e.phase]}</span></div>
        <div className="row between small"><span className="muted">{CENTRAL_BANK[area]} rate</span><span>{(e.rates[area] * 100).toFixed(2)}%</span></div>
        <div className="row between small"><span className="muted">Café demand from the economy</span><span className={avgDemand >= 1 ? "pos" : "neg"}>{avgDemand >= 1 ? "+" : "−"}{Math.abs((avgDemand - 1) * 100).toFixed(1)}%</span></div>
        {e.history.length > 2 && <Sparkline values={e.history.map((h) => h.world * 100)} height={40} />}
        <p className="tiny muted">Booms bring tourists and office spending; recessions hit them first. Central banks cut rates in bad times — a good moment to refinance.</p>
      </div>
    </section>
  );
}
