import { useState } from "react";
import { CITIES, type CityId, type PersonWeek } from "@b2b/engine";
import { Portrait } from "../../ui/Portrait";
import { brief, Beans, Fold, Section, minus, useGoTo } from "./parts";

function Person({ p, where = true }: { p: PersonWeek; where?: boolean }) {
  const go = useGoTo();
  return (
    <button className="wr-row wr-person" onClick={() => go(p.link)}>
      <Portrait name={p.name} role={p.role} size={44} />
      <span className="wr-mid">
        <span className="wr-top"><b>{p.name}</b><Beans mark={p.mark} before={p.before} /></span>
        <small className="wr-job">{p.where && where ? `${p.title === "Café Manager" ? "" : `${p.title}, `}${p.where}` : p.title}</small>
        <small className="wr-line">{p.line}</small>
        <small className="wr-pay">Pay {brief(p.cost)}{p.brought !== null && (p.brought === 0 ? "" : <> · <b className={p.brought < 0 ? "neg" : "pos"}>{minus(/less|more sales lost|fewer/.test(p.broughtLabel ?? "") ? Math.abs(p.brought) : p.brought)}</b> {p.broughtLabel}</>)}</small>
      </span>
    </button>
  );
}

const byMark = (a: PersonWeek, b: PersonWeek) => b.mark - a.mark || (b.brought ?? 0) - (a.brought ?? 0);
const TITLES = ["", "Poor", "Weak", "Fair", "Good", "Excellent"];

/** Your top people one by one. A big team of café managers becomes a summary: the best, who needs help, and a list per city. */
export function People({ people, i }: { people: PersonWeek[]; i: number }) {
  const [all, setAll] = useState(false), [city, setCity] = useState<CityId | null>(null), [leads, setLeads] = useState(false);
  const cafe = people.filter((p) => p.title === "Café Manager"), rest = people.filter((p) => p.title !== "Café Manager");
  const head = leads ? rest : rest.slice(0, 7), big = cafe.length > 5, sorted = [...cafe].sort(byMark), best = sorted[0], weak = sorted.filter((p) => p.mark <= 2).reverse();
  const cities = [...new Set(cafe.map((p) => p.city!))].map((c) => ({ c, list: sorted.filter((p) => p.city === c) })).sort((a, b) => b.list.length - a.list.length);
  const avg = (l: PersonWeek[]) => Math.round(l.reduce((a, p) => a + p.mark, 0) / l.length);
  return (
    <Section title="Your people" note="5 beans is the best mark" i={i}>
      {rest.length > 0 && <div className="wr-card">{head.map((p) => <Person key={p.id + p.title} p={p} />)}{rest.length > 7 && <Fold open={leads} onClick={() => setLeads(!leads)}>{leads ? "Show fewer" : `${rest.length - 7} more people`}</Fold>}</div>}
      {cafe.length > 0 && !big && <div className="wr-card">{sorted.map((p) => <Person key={p.id} p={p} />)}</div>}
      {big && best && (
        <div className="wr-card">
          <h4 className="wr-sub">{cafe.length} café managers</h4>
          <div className="wr-dist" role="img" aria-label={[5, 4, 3, 2, 1].map((m) => `${cafe.filter((p) => p.mark === m).length} ${TITLES[m]}`).join(", ")}>
            {[5, 4, 3, 2, 1].map((m) => { const n = cafe.filter((p) => p.mark === m).length; return n ? <div key={m} className={`k${m}`} style={{ flexGrow: n }}><i /><b>{n}</b><small>{TITLES[m]}</small></div> : null; })}
          </div>
          <h4 className="wr-sub">Café Manager of the week</h4>
          <Person p={best} />
          {weak.length > 0 && <><h4 className="wr-sub">Could use your help</h4>{weak.slice(0, 2).map((p) => <Person key={p.id} p={p} />)}</>}
          <Fold open={all} onClick={() => setAll(!all)}>{all ? "Hide the list" : cities.length > 1 ? "All managers per city" : "All managers"}</Fold>
          {all && (cities.length === 1 ? sorted.map((p) => <Person key={p.id} p={p} />) : cities.map(({ c, list }) => (
            <div key={c} className="wr-group">
              <button className="wr-row" aria-expanded={city === c} onClick={() => setCity(city === c ? null : c)}><span className="wr-flag">{CITIES[c].flag}</span><span className="wr-mid"><b>{CITIES[c].name}</b><small>{list.length === 1 ? "1 manager" : `${list.length} managers`}</small></span><Beans mark={avg(list)} /></button>
              {city === c && list.map((p) => <Person key={p.id} p={p} />)}
            </div>
          )))}
        </div>
      )}
    </Section>
  );
}
