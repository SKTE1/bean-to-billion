import { useState } from "react";
import {
  CENTRAL_BANK, CITIES, PHASE_LABEL, RATE_AREAS, areaCities, areaCountries, areaOf, economyDemand, economyMood, gapLine, loanRate, rateLine, rateOutlook, weekToDate,
  type GameState, type RateArea,
} from "@b2b/engine";
import { usd0 } from "../lib/format";
import { Icon } from "../ui/Icon";
import { LineChart } from "../ui/LineChart";

const AREA: Record<RateArea, { name: string; flag: string }> = {
  EUR: { name: "Euro", flag: "🇪🇺" }, GBP: { name: "UK", flag: "🇬🇧" }, AED: { name: "UAE", flag: "🇦🇪" }, JPY: { name: "Japan", flag: "🇯🇵" }, AUD: { name: "Australia", flag: "🇦🇺" }, USD: { name: "USA", flag: "🇺🇸" },
};
const pc = (x: number) => `${(x * 100).toFixed(2)}%`, pts = (x: number) => `${x > 0 ? "+" : x < 0 ? "−" : "±"}${(Math.abs(x) * 100).toFixed(2)}`;
const mood = (v: number) => (v === 0 ? "normal" : `${v > 0 ? "+" : "−"}${Math.abs(v).toFixed(1)}`);

/** The six central banks: their rate over two years, the next meeting, and the economy behind it. */
export function RatesTab({ game }: { game: GameState }) {
  const co = game.entities[game.mainCompanyId]!, home = areaOf(co.hqCity);
  const [area, setArea] = useState<RateArea>(home);
  const areas = [...RATE_AREAS].sort((a, b) => Number(b === home) - Number(a === home) || areaCities(game, b).length - areaCities(game, a).length);
  const o = rateOutlook(game, area), cities = areaCities(game, area), countries = areaCountries(area), line = game.banking?.week;
  const avg = gapLine(game, countries[0]!).map(([w], i) => [w, countries.reduce((a, c) => a + (gapLine(game, c)[i]?.[1] ?? 0), 0) / countries.length] as const);
  const demand = (["office", "tourists", "families", "students"] as const).reduce((a, g) => a + (cities[0] ? economyDemand(game, cities[0], g) : 1), 0) / 4 - 1;
  const debt = (co.creditLine?.drawn ?? 0);
  return (
    <section className="stack">
      <div className="rate-areas">
        {areas.map((a) => { const x = rateOutlook(game, a); return (
          <button key={a} className={a === area ? "on" : ""} aria-pressed={a === area} onClick={() => setArea(a)}>
            <small><span aria-hidden>{AREA[a].flag}</span> {AREA[a].name}</small><b>{pc(x.rate)}</b>
            <small className="rate-next">{x.move !== 0 && <Icon name={x.move > 0 ? "up" : "down"} size={14} />}{x.move > 0 ? "may rise" : x.move < 0 ? "may fall" : "steady"}</small>
          </button>
        ); })}
      </div>
      <div className="card">
        <div className="row between"><strong>{CENTRAL_BANK[area]}</strong>{area === home && <span className="badge blue">Sets your rate</span>}</div>
        <div className="row rate-now"><b>{pc(o.rate)}</b><span className="small muted">{o.yearChange === 0 ? "the same as a year ago" : `${pts(o.yearChange)} points in a year`}</span></div>
        {line !== undefined && <LineChart height={168} room={0.015} series={[{ name: `Rate of the ${CENTRAL_BANK[area]}`, color: "var(--blue)", points: rateLine(game, area), step: true }]} format={(v) => `${(v * 100).toFixed(2)}%`} label={weekToDate} />}
      </div>
      <div className="card">
        <div className="row"><span className="rate-arrow"><Icon name={o.move > 0 ? "up" : o.move < 0 ? "down" : "clock"} size={22} /></span>
          <div className="grow"><strong>{o.move === 0 ? "Probably no change" : `A ${o.move > 0 ? "rise" : "cut"} of ${(o.step * 100).toFixed(2)} is ${o.sure === "probably" ? "possible" : o.sure}`}</strong>
            <div className="tiny muted">Next meeting: {o.inWeeks === 0 ? "at the end of this week" : o.inWeeks === 1 ? "next week" : `in ${o.inWeeks} weeks`}, then every six weeks</div></div></div>
        <p className="small">{o.why}</p>
        {area === home && <p className="small muted">{o.move > 0 ? "A loan now keeps today's rate until the end." : o.move < 0 ? "Waiting can make a new loan cheaper. A loan that runs can be refinanced." : "No reason to hurry with a loan."} A 5-year loan costs you {(loanRate(game, co, 5) * 100).toFixed(1)}%.{debt > 0 && o.move !== 0 ? ` Your credit line would cost ${usd0((debt * o.step) / 52)} a week ${o.move > 0 ? "more" : "less"}.` : ""}</p>}
      </div>
      <div className="card">
        <strong>The economy there</strong>
        <LineChart height={128} from={0} series={[{ name: "Economy", color: "var(--teal)", points: avg }]} format={mood} label={weekToDate} />
        <div className="kv">
          {countries.map((c) => { const m = economyMood(game.economy.countries[c]?.gap ?? 0); return <FragmentRow key={c} k={c} v={m.label} tone={m.tone} />; })}
          <span>World economy</span><b>{PHASE_LABEL[game.economy.phase]}</b>
          {cities.length > 0 && <><span>Guests in your cafés</span><b className={demand >= 0 ? "pos" : "neg"}>{demand >= 0 ? "+" : "−"}{Math.abs(demand * 100).toFixed(1)}%</b></>}
        </div>
        <p className="tiny muted">{cities.length ? <>Your cities here: {cities.map((c) => CITIES[c].name).join(", ")}.</> : "You have no cafés here yet."} Good times bring tourists and office workers; bad times hit those first.{area !== home && " Your loans follow the rate of your home country."}</p>
      </div>
    </section>
  );
}

const FragmentRow = ({ k, v, tone }: { k: string; v: string; tone: string }) => <><span>{k}</span><b className={tone === "good" ? "pos" : tone === "bad" ? "neg" : ""}>{v}</b></>;
