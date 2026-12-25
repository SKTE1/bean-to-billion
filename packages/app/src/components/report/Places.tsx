import { useState } from "react";
import { CITIES, type CityId, type PlaceWeek, type WeekReport } from "@b2b/engine";
import type { Place } from "../../store";
import { Icon, IconTile, type Tone } from "../../ui/Icon";
import { brief, Fold, Section, signedShort, tone, useGoTo } from "./parts";

const KIND: Record<PlaceWeek["kind"], [icon: string, tone: Tone, one: string, many: string]> = { cafe: ["cup", "accent", "café", "cafés"], restaurant: ["dining", "rose", "restaurant", "restaurants"], hotel: ["hotel", "violet", "hotel", "hotels"], building: ["building", "blue", "building", "buildings"], monument: ["monument", "gold", "monument", "monuments"], chain: ["cart", "rose", "chain", "chains"], club: ["trophy", "blue", "club", "clubs"] };
const COMPANY: Record<string, [string, Tone, Place]> = { "☕": ["cup", "accent", { kind: "office", dept: "today" }], "🍽️": ["dining", "rose", { kind: "dining" }], "🏢": ["building", "blue", { kind: "property" }], "🏨": ["hotel", "violet", { kind: "hotels" }], "🤖": ["ai", "teal", { kind: "ai" }], "🛍️": ["cart", "rose", { kind: "stores" }], "🏟️": ["trophy", "blue", { kind: "sports" }] };

const Diff = ({ v }: { v: number | null }) => (v === null || Math.abs(v) < 100 ? <small className="muted">{v === null ? "new" : "same"}</small> : <small className={tone(v)}><Icon name={v < 0 ? "down" : "up"} size={11} /> {brief(Math.abs(v))}</small>);

/** Tap the row for its page, the arrow for its numbers. */
function PlaceRow({ p, wide }: { p: PlaceWeek; /** The numbers are open at once. */ wide?: boolean }) {
  const go = useGoTo(), [facts, setFacts] = useState(!!wide), [icon, t] = KIND[p.kind];
  return (
    <div className="wr-place">
      <div className="wr-pair">
        <button className="wr-row" onClick={() => go(p.link)}>
          <IconTile name={icon} tone={t} size={36} />
          <span className="wr-mid"><b>{p.name}{p.record && <Icon name="trophy" size={15} className="wr-cup" />}</b><small>{p.why}</small></span>
          <span className="wr-side"><b className={tone(p.profit)}>{signedShort(p.profit)}</b><Diff v={p.before === null ? null : p.profit - p.before} /></span>
        </button>
        {!wide && <button className="wr-open" aria-label={`Numbers of ${p.name}`} aria-expanded={facts} onClick={() => setFacts(!facts)}><Icon name={facts ? "minus" : "plus"} size={16} /></button>}
      </div>
      {facts && <div className="kpi-grid" style={{ gridTemplateColumns: `repeat(${p.facts.length}, 1fr)` }}>{p.facts.map((f) => <div key={f.label}><span>{f.value}</span><small>{f.label}</small></div>)}</div>}
    </div>
  );
}

/** Every company, and every place you own: one by one, or per city when there are many. */
export function Places({ places, report, i }: { places: PlaceWeek[]; report: WeekReport; i: number }) {
  const go = useGoTo(), [city, setCity] = useState<CityId | null>(null), [long, setLong] = useState(false);
  const sorted = [...places].sort((a, b) => b.profit - a.profit), many = places.length > 6, parts = report.group?.parts ?? [];
  const cities = [...new Set(places.map((p) => p.city))].map((c) => {
    const list = sorted.filter((p) => p.city === c), known = list.filter((p) => p.before !== null);
    return { c, list, profit: list.reduce((a, p) => a + p.profit, 0), diff: known.length ? known.reduce((a, p) => a + p.profit - p.before!, 0) : null };
  }).sort((a, b) => b.profit - a.profit);
  const what = (l: PlaceWeek[]) => (Object.keys(KIND) as PlaceWeek["kind"][]).map((k) => [k, l.filter((p) => p.kind === k).length] as const).filter(([, n]) => n).map(([k, n]) => `${n} ${KIND[k][n === 1 ? 2 : 3]}`).join(", ");
  const rows = (l: PlaceWeek[]) => <>{(long ? l : l.slice(0, 8)).map((p) => <PlaceRow key={p.kind + p.id} p={p} wide={places.length === 1} />)}{l.length > 8 && <Fold open={long} onClick={() => setLong(!long)}>{long ? "Show fewer" : `${l.length - 8} more`}</Fold>}</>;
  return (
    <Section title={parts.length ? "Companies and places" : places.length === 1 ? "Your café" : "Your places"} note={places.length > 1 ? what(places) : undefined} i={i}>
      {parts.length > 0 && <div className="wr-card">{parts.map((p) => {
        const [icon, t, to] = COMPANY[p.icon] ?? ["building", "muted" as Tone, { kind: "office", dept: "today" } as Place];
        return <button key={p.name} className="wr-row" onClick={() => go(to)}><IconTile name={icon} tone={t} size={36} /><span className="wr-mid"><b>{p.name}</b><small>{p.revenue > 0 ? `Sales ${brief(p.revenue)}` : "No sales yet"}</small></span><span className="wr-side"><b className={tone(p.netProfit)}>{signedShort(p.netProfit)}</b></span></button>;
      })}</div>}
      {places.length > 0 && <div className="wr-card">
        {!many || cities.length === 1 ? rows(sorted) : cities.map(({ c, list, profit, diff }) => (
          <div key={c} className="wr-group">
            <button className="wr-row" aria-expanded={city === c} onClick={() => { setLong(false); setCity(city === c ? null : c); }}>
              <span className="wr-flag">{CITIES[c].flag}</span><span className="wr-mid"><b>{CITIES[c].name}</b><small>{what(list)}</small></span><span className="wr-side"><b className={tone(profit)}>{signedShort(profit)}</b><Diff v={diff} /></span><Icon name={city === c ? "minus" : "plus"} size={16} className="muted" />
            </button>
            {city === c && rows(list)}
          </div>
        ))}
      </div>}
    </Section>
  );
}
