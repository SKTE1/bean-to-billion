import { weekToDate } from "@b2b/engine";
import { useState } from "react";
import { ARCHETYPE_LABEL, CITIES, chainDef, chainPriceIndex, type CityId, type RivalChain } from "@b2b/engine";
import { useApp } from "../store";
import { Icon, IconTile } from "../ui/Icon";
import { LineChart } from "../ui/LineChart";
import { pct } from "../lib/format";
import { CityButton } from "./office/CityButton";
import { Bar, Fold, KV, plural, Section, weeks } from "./office/parts";

/** Is this colour too light for white letters? */
const pale = (hex: string) => { const n = /^#[\da-f]{6}$/i.test(hex) ? parseInt(hex.slice(1), 16) : 0; return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) > 150; };
const YOU = "var(--text)", INDIE = "color-mix(in srgb, var(--muted) 50%, var(--surface))";
const taste = (q: number) => (q >= 0.7 ? "excellent" : q >= 0.55 ? "good" : q >= 0.42 ? "average" : "basic");

/** Rivals: who sells the coffee in a city, what they are up to and what you can do. */
export function MarketDept() {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), viewCity = useApp((s) => s.viewCity);
  const [city, setCity] = useState<CityId>(viewCity && game.cities.includes(viewCity) ? viewCity : game.startCity), [who, setWho] = useState<string | null>(null), [streets, setStreets] = useState(false);
  const name = CITIES[city].name, m = game.market?.[city], total = m?.totalPerDay ?? 0, share = (n: number) => (total > 0 ? n / total : 0), here = (c: RivalChain) => c.stores.filter((s) => s.city === city);
  const chains = Object.values(game.rivalChains ?? {}).filter((c) => c.status === "active" && here(c).length > 0).sort((a, b) => (m?.chains[b.id] ?? 0) - (m?.chains[a.id] ?? 0)), gone = Object.values(game.rivalChains ?? {}).filter((c) => c.status === "defunct");
  const mine = Object.values(game.shops).filter((s) => s.city === city && s.status !== "closed"), brand = game.brand?.[city] ?? 0, wars = chains.filter((c) => c.priceCuts[city]);
  const districts = Object.values(game.districts).filter((d) => d.city === city).map((d) => ({ d, you: mine.filter((s) => s.districtId === d.id).length, rivals: chains.flatMap((c) => here(c).filter((s) => s.districtId === d.id).map(() => c)) })).sort((a, b) => b.you + b.rivals.length - a.you - a.rivals.length);
  const indies = districts.reduce((a, x) => a + x.d.competitors, 0), color = (c: RivalChain) => chainDef(c.id)?.color ?? "var(--muted)";
  const table = [{ id: "you", name: "You", v: m ? share(m.playerPerDay) : 0, color: YOU, n: mine.length }, ...chains.map((c) => ({ id: c.id, name: c.name, v: share(m?.chains[c.id] ?? 0), color: color(c), n: here(c).length }))].sort((a, b) => b.v - a.v);
  const place = table.findIndex((x) => x.id === "you") + 1, top = Math.max(0.01, ...table.map((x) => x.v), m ? share(m.independentsPerDay) : 0);
  const inCity = (c: CityId) => { const x = game.market?.[c]; return x?.totalPerDay ? `You have ${pct(x.playerPerDay / x.totalPerDay)}` : "No figures yet"; };

  return (
    <section className="stack">
      <CityButton cities={game.cities} city={city} onPick={(c) => { setCity(c); setWho(null); setStreets(false); }} line={inCity} />

      <div className="of-look t-teal">
        <div className="of-look-top"><div><small>Your share of the coffee in {name}</small><b className="of-big">{m ? pct(share(m.playerPerDay)) : "No figures yet"}</b></div>{m && mine.length > 0 && chains.length > 0 && <span className="of-rank"><b>{place}</b><small>of {table.length}</small></span>}</div>
        {m ? <><div className="sharebar of-tall" role="img" aria-label={table.map((x) => `${x.name} ${pct(x.v)}`).join(", ")}>{table.filter((x) => x.v > 0.002).map((x) => <i key={x.id} style={{ width: `${x.v * 100}%`, background: x.color }} />)}<i style={{ flex: 1, background: INDIE }} /></div>
          <p>{Math.round(total).toLocaleString("en-US")} coffees a day in the whole city.</p></> : <p>They come after your first week. {chains.length ? `${plural(chains.length, "chain is", "chains are")} already here.` : "No chains here yet."}</p>}
      </div>

      {wars.map((c) => <div key={c.id} className="wr-warn"><Icon name="swords" size={20} /><span><b>{c.name} started a price war.</b> {Math.round((1 - c.priceCuts[city]!.factor) * 100)}% off for {weeks(c.priceCuts[city]!.weeksLeft)} more. Students and families follow the discount.</span></div>)}

      <Section title="Who sells here" note={chains.length ? "Tap a chain" : undefined} i={1}>
        <div className="wr-card">
          {table.map((x) => { const c = chains.find((k) => k.id === x.id), fresh = c ? here(c).filter((s) => game.week - s.openedWeek <= 8).length : 0, on = who === x.id; return (
            <div key={x.id} className="wr-group">
              <button className="wr-row of-rival" disabled={!c} aria-expanded={c ? on : undefined} onClick={() => setWho(on ? null : x.id)}>
                <span className={`of-mark ${x.id === "you" ? "you" : ""}`} style={{ background: x.color, ...(pale(x.color) && { color: "#33241a" }) }}>{x.id === "you" ? <Icon name="star" size={18} /> : x.name.split(" ").filter((w) => /\w/.test(w)).map((w) => w[0]).join("").slice(0, 2)}</span>
                <span className="wr-mid"><b>{x.name}</b>{m && <Bar v={x.v / top} tone={x.color} />}<small>{plural(x.n, "café")}{fresh > 0 && <span className="neg">, {fresh} new</span>}</small></span>{m && <b className="wr-num">{pct(x.v)}</b>}<span className="of-sign">{c && <Icon name={on ? "minus" : "plus"} size={15} />}</span>
              </button>
              {c && on && <Chain chain={c} city={city} />}
            </div>
          ); })}
          <div className="wr-group"><div className="wr-row of-rival"><span className="of-mark" style={{ background: INDIE }}><Icon name="cup" size={18} /></span><span className="wr-mid"><b>Small cafés</b>{m && <Bar v={share(m.independentsPerDay) / top} tone={INDIE} />}<small>{indies} on their own. Chains sometimes buy them.</small></span>{m && <b className="wr-num">{pct(share(m.independentsPerDay))}</b>}<span className="of-sign" /></div></div>
        </div>
        {gone.length > 0 && <p className="of-hint">Out of business: {gone.map((c) => c.name).join(", ")}.</p>}
      </Section>

      <Section title="What you can do" i={2}>
        <div className="wr-card">
          <button className="wr-row" onClick={() => open({ kind: "agency" })}><IconTile name="key" tone="accent" /><span className="wr-mid"><b>Open another café</b><small>More cafés, more share</small></span><Icon name="next" size={17} className="chev" /></button>
          <button className="wr-row" onClick={() => open({ kind: "office", dept: "chain" })}><IconTile name="price" tone="gold" /><span className="wr-mid"><b>Change your prices</b><small>{wars.length ? "Answer the discount, or stay above it" : "Be cheaper than them, or better"}</small></span><Icon name="next" size={17} className="chev" /></button>
          <button className="wr-row" onClick={() => open({ kind: "office", dept: "marketing" })}><IconTile name="megaphone" tone="teal" /><span className="wr-mid"><b>Make your name known</b><span className="of-inline"><Bar v={brand} tone="var(--teal)" /><small>{pct(brand)} know you</small></span></span><Icon name="next" size={17} className="chev" /></button>
        </div>
        <p className="of-hint">In a new café in {name}, {pct(Math.max(0.06, brand * 0.55))} of the people around know you from the start. More cafés and marketing raise that.</p>
      </Section>

      {(m?.history.length ?? 0) > 2 && <Section title="Your share over time" i={3}><div className="wr-card of-chart"><LineChart height={120} format={(v) => `${v.toFixed(1)}%`} label={weekToDate} series={[{ name: "Your share", color: "var(--teal)", points: m!.history.map((h) => [h.week, h.share * 100] as const) }]} /></div></Section>}

      <Section title="District by district" note={mine.length > 0 && <span className="of-key"><i style={{ background: YOU }} />yours</span>} i={4}>
        <div className="wr-card">{districts.slice(0, streets ? undefined : 6).map(({ d, you, rivals }) => <div key={d.id} className="of-street"><span className="wr-mid"><b>{d.name}</b><small>{plural(d.competitors, "small café")}</small></span><span className="of-dots" role="img" aria-label={`${you} of yours, ${rivals.length} of rivals`}>{Array.from({ length: you }, (_, i) => <i key={i} className="you" />)}{rivals.map((c, i) => <i key={`r${i}`} style={{ background: color(c) }} />)}{you + rivals.length === 0 && <small className="muted">no chain yet</small>}</span></div>)}
          {districts.length > 6 && <Fold open={streets} onClick={() => setStreets(!streets)}>{streets ? "Show fewer" : `${districts.length - 6} more`}</Fold>}</div>
      </Section>
    </section>
  );
}

function Chain({ chain, city }: { chain: RivalChain; city: CityId }) {
  const game = useApp((s) => s.game)!, def = chainDef(chain.id), stores = chain.stores.filter((s) => s.city === city), price = Math.round((chainPriceIndex(chain, city) - 1) * 100), by = new Map<string, number>();
  for (const s of stores) by.set(s.districtId, (by.get(s.districtId) ?? 0) + 1);
  const near = stores.filter((s) => Object.values(game.shops).some((x) => x.districtId === s.districtId && x.status !== "closed")).length;
  return (
    <div className="of-pad">
      {def && <p className="small muted">{def.tagline}</p>}
      <KV k="Kind" v={ARCHETYPE_LABEL[chain.archetype]} /><KV k="Prices" v={price === 0 ? "same as the city" : `${Math.abs(price)}% ${price > 0 ? "above" : "below"} the city`} /><KV k="Coffee" v={taste(chain.quality)} /><KV k="Known by" v={pct(chain.brand[city] ?? 0)} />
      <p className="small muted of-where">{[...by].map(([id, n]) => `${game.districts[id]?.name ?? id}${n > 1 ? ` ×${n}` : ""}`).join(", ")}.{near > 0 && <b> {near} in your districts.</b>}</p>
    </div>
  );
}
