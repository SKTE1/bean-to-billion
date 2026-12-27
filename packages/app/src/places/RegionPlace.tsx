import { useMemo, useState, type CSSProperties } from "react";
import {
  CHAIN_PRICES, CITIES, DEPOT_WEEKS, GOOD_YEARS, MOST_AT_ONCE, OPEN_WEEKS, bossBuilds, depotCost, depotOf, depotReady, depotWeek, fullText, groupMoney, labelOf, myChains, newOut, nextRegions, openRegions, outCost, outGain, outIn, regionLook, regionOf, regionsOf, storeCo, wiseOut,
  type CityId, type GameState, type RegionLook, type StoreChain, type StoreRegion,
} from "@b2b/engine";
import { useApp } from "../store";
import { PlaceFrame } from "../components/PlaceFrame";
import { Icon } from "../ui/Icon";
import { CHAIN_LOOK } from "./StoresPlace";
import { Bar, Empty, Facts, Glance, Head, Item, SureButton, Works, goodBad, plural, signed, usdShort, yearsBack } from "./parts";
import "../css/stores.css";

/** Where a region lies on the little map, in percent. */
const spot = (r: StoreRegion) => { const a = (r.at * Math.PI) / 180, d = 0.42 + 0.58 * r.far; return { x: 50 + Math.sin(a) * d * 34, y: 50 - Math.cos(a) * d * 28 }; };
const FIT = { good: ["The right prices", "pos"], fair: ["Prices nearly right", "warn-text"], bad: ["The wrong prices", "neg"] } as const;
/** Who opens the stores of a chain without you. */
const builderOf = (s: GameState, c: StoreChain) => { const l = labelOf(s, c.label); return l ? (l.ceo && (l.grow || l.extra > 0) ? l.ceo.name : undefined) : s.storeGroup?.boss && bossBuilds(s) ? s.storeGroup.boss.name : undefined; };
const chainPic = (s: GameState, c: StoreChain) => { const l = labelOf(s, c.label); return l ? <span className="rg-dot" style={{ background: l.color }}><Icon name={CHAIN_LOOK[c.kind].icon} size={20} /></span> : undefined; };

/** The country as a small drawing: the city in the middle, three regions around it. A ring shows how full a region is. */
export function RegionMap({ looks, city, on }: { looks: RegionLook[]; city: CityId; on?: string }) {
  const open = useApp((s) => s.open), at = looks.map((x) => ({ ...x, ...spot(x.r) })), k = (n: number, m: number) => ((n / 100) * m).toFixed(1);
  // One thick line from hub to hub draws the land.
  const land = `M${at.map((p) => `${k(p.x, 340)} ${k(p.y, 230)} L170 115`).join(" L")}`;
  return (
    <div className="rg-map">
      <svg viewBox="0 0 340 230" aria-hidden>
        <path className="rg-coast" d={land} /><path className="rg-land" d={land} />
        {at.map((p) => { const x = Number(k(p.x, 340)), y = Number(k(p.y, 230)), bend = p.x < 50 ? -12 : 12; return <path key={p.r.id} className={`rg-road ${p.depot && !p.depot.weeksLeft ? "on" : ""}`} d={`M170 115 Q${(170 + x) / 2 + bend} ${(115 + y) / 2 - 10} ${x} ${y}`} />; })}
      </svg>
      <span className="rg-city" aria-hidden>{CITIES[city].flag}</span>
      {at.map((p) => { const part = p.room ? p.stores / p.room : 0, ready = p.depot && !p.depot.weeksLeft; return (
        <button key={p.r.id} className={`rg-hub ${p.y < 50 ? "top" : ""} ${ready ? "on" : ""} ${on === p.r.id ? "here" : ""}`} style={{ left: `${p.x}%`, top: `${p.y}%`, "--part": `${Math.round(part * 100)}%` } as CSSProperties} disabled={on === p.r.id} onClick={() => open({ kind: "region", regionId: p.r.id })}>
          <i><Icon name={ready ? "truck" : p.depot ? "crane" : "plus"} size={18} /></i>
          <span><b>{p.r.name}</b><small>{ready ? plural(p.stores, "store") : p.depot ? `${plural(p.depot.weeksLeft!, "week")} to go` : usdShort(depotCost(p.r))}</small></span>
        </button>); })}
    </div>
  );
}

/** The rest of the country, for chains whose city is full. */
export function RegionsTab({ start }: { start?: CityId }) {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), next = useMemo(() => nextRegions(game), [game]), mine = myChains(game).filter((c) => c.stores > 0), money = groupMoney(game), [all, setAll] = useState(false);
  const cities = [...new Set(mine.map((c) => c.city))].sort((a, b) => CITIES[a].name.localeCompare(CITIES[b].name)), [picked, setCity] = useState<CityId | undefined>(start), city = picked && cities.includes(picked) ? picked : next[0]?.r.city ?? cities[0];
  const looks = useMemo(() => (city ? regionsOf(city).map((r) => regionLook(game, r)) : []), [game, city]), open_ = useMemo(() => Object.keys(game.storeGroup?.regions ?? {}).map((id) => regionLook(game, regionOf(id)!)), [game]), full = fullText(game);
  if (!city) return <section className="stack"><Empty icon="truck" title="First a chain">Once you have stores in a city, they can grow on in the rest of the country.</Empty></section>;
  const go = (r: StoreRegion) => open({ kind: "region", regionId: r.id }), few = all ? next : next.slice(0, 5);
  return (
    <section className="stack">
      <div className="card">
        {cities.length > 1 && <div className="chips pg-chips">{cities.map((x) => <button key={x} className={x === city ? "on" : ""} aria-pressed={x === city} onClick={() => setCity(x)}>{CITIES[x].flag} {CITIES[x].name}</button>)}</div>}
        <RegionMap looks={looks} city={city} />
        <p className="small muted">{full && `${full}. `}With a depot they grow on outside the city.</p>
      </div>
      {open_.length > 0 && <><h3>Your depots</h3><div className="card lines">{open_.map((x) => { const net = x.now - depotWeek(x.r); return (
        <Item key={x.r.id} icon="truck" tone="teal" title={x.r.name} onClick={() => go(x.r)} sub={x.depot!.weeksLeft ? <Works word="Being built" weeksLeft={x.depot!.weeksLeft} /> : `${x.stores} of ${plural(x.room, "store")}`} {...(x.depot!.weeksLeft ? {} : { right: <span className={goodBad(net)}>{signed(net)}</span>, note: "a week" })} />); })}</div></>}
      {next.length > 0 && <><h3>{open_.length ? "Where to next" : "Where it pays best"}</h3><div className="card lines">
        {few.map((x) => <Item key={x.r.id} icon="pin" tone="blue" title={x.r.name} onClick={() => go(x.r)} sub={`${CITIES[x.r.city].flag} Room for ${plural(x.room, "store")}`} right={<span className={depotCost(x.r) > money ? "muted" : ""}>{usdShort(depotCost(x.r))}</span>} note={yearsBack(x.years)} noteTone={x.years <= GOOD_YEARS ? "pos" : "muted"} />)}
        {next.length > 5 && <button className="wr-fold" aria-expanded={all} onClick={() => setAll(!all)}><span>{all ? "Show fewer" : `${next.length - 5} more regions`}</span><Icon name={all ? "minus" : "plus"} size={17} /></button>}
      </div><p className="tiny muted">The price is for the depot. The years count the depot and all stores that pay there.</p></>}
    </section>
  );
}

/** One region: what it is like, what it costs, and what your chains can do there. */
export function RegionPlace({ regionId }: { regionId: string }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), r = regionOf(regionId), e = storeCo(game), back = () => open({ kind: "stores", tab: "regions", ...(r ? { city: r.city } : {}) });
  const looks = useMemo(() => (r ? regionsOf(r.city).map((x) => regionLook(game, x)) : []), [game, r]), x = looks.find((k) => k.r.id === regionId);
  if (!r || !x) return <PlaceFrame title="Stores" onBack={back}><Empty icon="truck" title="Not found" /></PlaceFrame>;
  const cost = depotCost(r), week = depotWeek(r), money = groupMoney(game), city = CITIES[r.city].name, ready = depotReady(game, r.id), net = x.now - week, helpers = [...new Set(x.chains.map(({ c }) => builderOf(game, c)).filter((n) => !!n))] as string[];
  const footer = depotOf(game, r.id) ? undefined : !x.chains.length ? <button className="btn ghost" onClick={() => open({ kind: "stores" })}>You have no stores in {city} yet</button>
    : cost > money ? <button className="btn ghost" onClick={() => open({ kind: "bank" })}>You are {usdShort(cost - money)} short<span className="btn-sub">The depot costs {usdShort(cost)}</span></button>
    : <button className="btn primary" onClick={() => act({ type: "openRegion", regionId: r.id })}>Build a depot for {usdShort(cost)}<span className="btn-sub">Ready in {DEPOT_WEEKS} weeks</span></button>;
  return (
    <PlaceFrame title={r.name} subtitle={`The country around ${city}`} icon="truck" onBack={back} footer={footer}>
      <Glance tone="teal" items={ready ? [{ label: "Stores", value: x.stores, sub: `room for ${x.room}` }, { label: "Earns now", value: signed(net), tone: goodBad(net), sub: "a week" }, x.stores < x.room && x.later > net ? { label: "Can become", value: signed(x.later), tone: goodBad(x.later), sub: "a week" } : { label: "The depot", value: `-${usdShort(week)}`, sub: "a week, paid already" }]
        : [{ label: "Can become", value: signed(x.later), tone: goodBad(x.later), sub: "a week" }, { label: "Paid back", value: x.years < 50 ? plural(Math.max(1, Math.round(x.years)), "year") : "never", tone: x.years <= GOOD_YEARS ? "pos" : "warn-text", sub: "with all stores" }, { label: "Room for", value: x.room, sub: "stores" }]} />
      <section className="stack">
        <div className="card"><RegionMap looks={looks} city={r.city} on={r.id} />{x.depot?.weeksLeft && <Works word="The depot is being built" weeksLeft={x.depot.weeksLeft} />}</div>
        <div className="card lines">
          {x.chains.map(({ c, have, room, fit, now, later }) => { const busy = c.outNew?.find((k) => k.region === r.id), [word, tone] = FIT[fit]; return (
            <div key={c.id} className="rg-chain">
              <Item {...CHAIN_LOOK[c.kind]} pic={chainPic(game, c)} title={c.name} onClick={() => open({ kind: "chain", chainId: c.id })} sub={<span className={tone}>{word}</span>} right={<span className={goodBad(have ? now : later)}>{signed(have ? now : later)}</span>} note={have ? "a week" : "a week, when full"} />
              {ready && <OutStores c={c} r={r} have={have} room={room} building={busy?.stores ?? 0} />}
              {busy && <Works word={plural(busy.stores, "new store")} weeksLeft={busy.weeksLeft} />}
            </div>); })}
          {!x.chains.length && <Item icon="cart" tone="muted" title={`No stores in ${city} yet`} sub="A region belongs to the chains of its city" />}
        </div>
        {helpers.length > 0 && <p className="small muted">{new Intl.ListFormat("en").format(helpers.map((n) => n.split(" ")[0]!))} {helpers.length > 1 ? "open" : "opens"} stores here {ready ? "" : "once the depot is ready, "}from what the stores earn. You can always build them yourself.</p>}
        <div className="card"><Head icon="person" tone="gold">What it is like</Head>
          <Bar label="Stores that are there" value={r.locals} word={r.locals > 0.54 ? "Strong" : r.locals > 0.34 ? "Fair" : "Weak"} tone={r.locals > 0.54 ? "neg" : r.locals > 0.34 ? "warn-text" : "pos"} />
          <Facts rows={[["Prices people like", CHAIN_PRICES[r.price].label], ["They spend", `${Math.round(Math.abs(r.spend - 1) * 100)}% ${r.spend >= 1 ? "more" : "less"} than in ${city}`], ["A store costs", `${Math.round(Math.abs(r.cost - 1) * 100)}% ${r.cost >= 1 ? "more" : "less"} than in ${city}`], ["The depot costs", `${usdShort(week)} a week`], !depotOf(game, r.id) && ["All stores that pay", usdShort(x.build)]]} />
        </div>
        {ready && x.stores === 0 && !x.chains.some((k) => newOut(k.c, r.id)) && e && <div className="card lines"><Item icon="truck" tone="muted" title="Close the depot" sub="You get nothing back for it"><SureButton yes="Yes, close it" onYes={() => act({ type: "closeRegion", regionId: r.id })}>Close</SureButton></Item></div>}
      </section>
    </PlaceFrame>
  );
}

/** How far a chain is in a region, and the button to go further. */
function OutStores({ c, r, have, room, building }: { c: StoreChain; r: StoreRegion; have: number; room: number; building: number }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), wise = building ? 0 : wiseOut(game, c, r), n = Math.min(MOST_AT_ONCE, wise), cost = outCost(game, c, r, n), poor = cost > groupMoney(game);
  return (
    <div className="rg-out">
      <div className="st-room" role="img" aria-label={`${have} of ${room} stores`}><i style={{ width: `${(have / room) * 100}%` }} />{building > 0 && <i className="new" style={{ width: `${(building / room) * 100}%` }} />}</div>
      <small className="muted">{have} of {plural(room, "store")}</small>
      {n > 0 && !c.refit && <button className="btn small" disabled={poor} onClick={() => act({ type: "openOut", chainId: c.id, regionId: r.id, n })}>{poor ? "Too little money" : `${plural(n, "store")} for ${usdShort(cost)}`}<span className="btn-sub">{signed(outGain(game, c, r, n))} a week, {OPEN_WEEKS} weeks</span></button>}
    </div>
  );
}

/** On the page of a chain: its stores outside the city, or the way there. */
export function Beyond({ c }: { c: StoreChain }) {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), there = regionsOf(c.city).filter((r) => outIn(c, r.id) || newOut(c, r.id)), can = openRegions(game, c), city = CITIES[c.city].name, n = there.reduce((a, r) => a + outIn(c, r.id), 0);
  return <Item icon="truck" tone="teal" title={n ? `${plural(n, "store")} outside ${city}` : `Outside ${city}`} onClick={() => open({ kind: "stores", tab: "regions", city: c.city })}
    sub={there.length ? there.map((r) => (outIn(c, r.id) ? `${r.name} ${outIn(c, r.id)}` : `${r.name}: ${newOut(c, r.id)} being built`)).join(", ") : can.length ? `Room in ${can.map((r) => r.name).join(" and ")}` : "Build a depot in a region, and it grows on there"} />;
}
