import { BidsCard, SoldNote } from "../components/BidsCard";
import { useState } from "react";
import {
  CITIES, FACILITIES, FACILITY_IDS, HOTELS_MIN_VALUE, HOTEL_MAX_FLOORS, HOTEL_TRANSFER_TAX, STARS, STAR_IDS, baseAdr, facilityCost, hotelCo, hotelDemand, hotelForecast,
  hotelGmsFor, hotelQuality, hotelReserve, hotelWhoDoes, hotels, hotelsBlocked, hotelsValue, recommendedHotelStaff, valuation, weeklyHotelStaffCost,
  type CityId, type FacilityId, type Hotel, type HotelPatch, type HotelStars, type LandPlot,
} from "@b2b/engine";
import { useApp } from "../store";
import { PlaceFrame } from "../components/PlaceFrame";
import { MoveMoney } from "../components/MoveSlider";
import { Sparkline } from "../components/Sparkline";
import { Stepper, Toggle } from "../components/ShopCards";
import { pct, usd0, usdShort } from "../lib/format";

const CAPITAL = [5_000_000_00, 15_000_000_00, 30_000_000_00, 60_000_000_00];
const DEMAND_COLOR = { "Very high": "pos", High: "pos", Medium: "", Low: "neg" } as const;
export const hotelIcon = (h: Pick<Hotel, "status">) => (h.status === "land" || h.status === "building" ? "🏗️" : "🏨");

function Found() {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const co = game.entities[game.mainCompanyId]!;
  const [capital, setCapital] = useState(CAPITAL[1]!);
  const [name, setName] = useState(`${co.name.replace(/[.\s]+$/, "")} Hotels`);
  const why = hotelsBlocked(game, valuation(game).equity);
  return (
    <div className="card">
      <strong>🏨 Start a hotel company</strong>
      <p className="tiny muted">A new company, owned by {co.name}, with its own books. It buys land, builds hotels from 2 to 5 stars with the facilities you choose, and runs them: room prices through the seasons, staff, marketing and a manager per hotel. Your C-suite can take that over. Opens when your company is worth {usdShort(HOTELS_MIN_VALUE)}.</p>
      {why ? <p className="small">🔒 {why}</p> : (
        <>
          <label className="tiny muted">Name</label>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
          <span className="tiny muted">Start capital (your company has {usdShort(co.ledger.cash)})</span>
          <div className="seg small">{CAPITAL.map((c) => <button key={c} className={capital === c ? "on" : ""} disabled={co.ledger.cash < c} onClick={() => setCapital(c)}>{usdShort(c)}</button>)}</div>
          <p className="tiny muted">A plot costs a few million; a 100-room hotel $8M–$40M depending on stars and city, built over one to two years.</p>
          <button className="btn primary" disabled={co.ledger.cash < capital} onClick={() => act({ type: "foundHotels", name, capital })}>Found {name} · {usdShort(capital)}</button>
        </>
      )}
    </div>
  );
}

/** The hotel company's office: money, hotels, and land to build on. */
export function HotelsPlace() {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const open = useApp((s) => s.open);
  const city: CityId = useApp((s) => s.viewCity) ?? game.startCity;
  const e = hotelCo(game);
  if (!e) return <PlaceFrame title="Hotels" subtitle="Build and run hotels" icon="🏨"><SoldNote kind="hotels" /><Found /></PlaceFrame>;
  const co = game.entities[game.mainCompanyId]!;
  const list = hotels(game).filter((h) => h.status !== "closed");
  const last = list.reduce((a, h) => { const k = h.history.at(-1); return k ? { rev: a.rev + k.revenueNet, profit: a.profit + k.profit } : a; }, { rev: 0, profit: 0 });
  const plots = game.landPlots.filter((p) => p.city === city).map((p) => ({ p, d: hotelDemand(game, p.districtId, 3) })).sort((a, b) => b.d.score - a.d.score);
  return (
    <PlaceFrame title={e.name} subtitle={`Owned by ${co.name} · since week ${game.hotelGroup!.founded}`} icon="🏨">
      <BidsCard kind="hotels" />
      <div className="card">
        <div className="row between"><strong>💼 The company</strong><b>{usdShort(hotelsValue(game))}</b></div>
        <div className="row between small"><span className="muted">Cash</span><span className={e.ledger.cash < 0 ? "neg" : ""}>{usd0(e.ledger.cash)}</span></div>
        <div className="row between small"><span className="muted">Sales · profit last week</span><span>{usd0(last.rev)} · <span className={last.profit >= 0 ? "pos" : "neg"}>{usd0(last.profit)}</span></span></div>
        <div className="row between small"><span>Send profit to {co.name.replace(/\.$/, "")} each quarter<br /><small className="muted">Keeps {usdShort(hotelReserve(game))} in reserve</small></span><Toggle on={game.hotelGroup!.upstream !== false} onChange={(on) => act({ type: "hotelsUpstream", on })} /></div>
        {(() => { const ex = game.executives ?? {}; const roles = [ex.cfo && "CFO tops up cash", ex.cmo && "CMO sets prices & marketing", ex.chro && "CHRO hires managers"].filter(Boolean); return roles.length ? <p className="tiny muted">👔 Your C-suite runs the hotels too: {roles.join(" · ")}.</p> : <p className="tiny muted">👔 Hire a C-suite at the Office and they run the hotels as well.</p>; })()}
        <span className="tiny muted">Move money from {co.name} ({usdShort(co.ledger.cash)} cash)</span>
        <MoveMoney left={Math.max(0, e.ledger.cash)} right={Math.max(0, co.ledger.cash)} fmt={usdShort} leftVerb="Take back" rightVerb="Put in"
          leftLabel={`Take back ${usdShort(Math.max(0, e.ledger.cash))}`} rightLabel={`Put in up to ${usdShort(Math.max(0, co.ledger.cash))}`}
          after={(v) => <div className="row between small"><span className="muted">Cash after here · {co.name}</span><span>{usdShort(e.ledger.cash + v)} · {usdShort(co.ledger.cash - v)}</span></div>}
          onGo={(v) => act({ type: "fundHotels", amount: v })} />
      </div>

      <h3>Your hotels</h3>
      {list.length ? list.map((h) => {
        const k = h.history.at(-1);
        return (
          <button key={h.id} className="card plain" onClick={() => open({ kind: "hotel", hotelId: h.id })}>
            <div className="row between"><span><b>{hotelIcon(h)} {h.name}</b><br /><small className="muted">{CITIES[h.city].name} · {h.status === "land" ? `land, ${h.landM2.toLocaleString("en-US")} m² · design it` : h.status === "building" ? `${STARS[h.stars].label}, ${h.rooms} rooms · ${h.works?.weeksLeft} wk to go` : `${STARS[h.stars].label} · ${h.rooms} rooms · ${k ? pct(k.occupancy) : "—"} full`}</small></span>
              <span className="right">{k ? <><b className={k.profit >= 0 ? "pos" : "neg"}>{usd0(k.profit)}</b><br /><small className="muted">last week</small></> : null}</span></div>
          </button>
        );
      }) : <p className="small muted">No hotels yet. Buy a plot below, then design the hotel.</p>}

      <h3>Land in {CITIES[city].name}</h3>
      {plots.length ? plots.map(({ p, d }) => (
        <button key={p.id} className="card plain" onClick={() => open({ kind: "plot", plotId: p.id })}>
          <div className="row between"><span><b>{p.address}</b><br /><small className="muted">{game.districts[p.districtId]?.name} · {p.sizeM2.toLocaleString("en-US")} m² · hotel demand <span className={DEMAND_COLOR[d.label]}>{d.label.toLowerCase()}</span></small></span>
            <b>{usdShort(p.price)}</b></div>
        </button>
      )) : <p className="small muted">No land for sale here right now. New plots come up every few weeks.</p>}
    </PlaceFrame>
  );
}

/** On a plot page: buy the land for a hotel. */
export function BuyHotelLand({ plot }: { plot: LandPlot }) {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const open = useApp((s) => s.open);
  const e = hotelCo(game);
  if (!e) return null;
  const total = plot.price + Math.round(plot.price * HOTEL_TRANSFER_TAX);
  if (e.ledger.cash < total) return <button className="btn ghost" onClick={() => open({ kind: "hotels" })}>🏨 {e.name} is {usd0(total - e.ledger.cash)} short<span className="btn-sub">Move money in from your coffee company</span></button>;
  return <button className="btn blue" onClick={() => { const id = `hotel${game.nextId}`; if (act({ type: "buyHotelLand", plotId: plot.id })) open({ kind: "hotel", hotelId: id }); }}>🏨 Buy for a hotel · {usd0(total)}<span className="btn-sub">Paid by {e.name}</span></button>;
}

/** On a plot page: what a hotel would earn here. */
export function HotelIdea({ plot }: { plot: LandPlot }) {
  const game = useApp((s) => s.game)!;
  if (!game.hotelGroup) return null;
  const site = { city: plot.city, districtId: plot.districtId, landM2: plot.sizeM2, landCost: plot.price + Math.round(plot.price * HOTEL_TRANSFER_TAX) };
  const ideas = ([3, 4] as HotelStars[]).map((stars) => ({ stars, f: hotelForecast(game, site, { stars, floors: 7, suitePct: stars === 4 ? 0.1 : 0, facilities: stars === 4 ? ["restaurant", "bar", "gym"] : ["restaurant", "gym"] }) }));
  return (
    <div className="card">
      <strong>🏨 As a hotel</strong>
      <p className="tiny muted">7 floors, the facilities guests expect. Demand: <b className={DEMAND_COLOR[ideas[0]!.f.demand.label]}>{ideas[0]!.f.demand.label}</b> · {ideas[0]!.f.demand.why}</p>
      {ideas.map(({ stars, f }) => (
        <div key={stars} className="row between small"><span>{STARS[stars].label}<br /><small className="muted">{f.rooms} rooms · build {usdShort(f.total)} · {pct(f.occupancy)} full</small></span>
          <span className="right"><b className={f.profitYear >= 0 ? "pos" : "neg"}>{usd0(f.profitYear)}/yr</b><br /><small className="muted">{(f.yieldPct * 100).toFixed(1)}% yield</small></span></div>
      ))}
    </div>
  );
}

function Designer({ h }: { h: Hotel }) {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const e = hotelCo(game)!;
  const best = STAR_IDS.map((st) => ({ st, f: hotelForecast(game, h, { stars: st, floors: 6, suitePct: 0, facilities: STARS[st].expects }) })).sort((a, b) => b.f.yieldPct - a.f.yieldPct)[0]!.st;
  const [stars, setStarsRaw] = useState<HotelStars>(best);
  const [floors, setFloors] = useState(6);
  const [suites, setSuites] = useState(0);
  const [fac, setFac] = useState<FacilityId[]>([...STARS[best].expects]);
  const [name, setName] = useState(h.name);
  const setStars = (st: HotelStars) => { setStarsRaw(st); setFac([...new Set([...fac.filter((x) => FACILITIES[x].minStars <= st), ...STARS[st].expects])]); };
  const facilities = fac.filter((x) => FACILITIES[x].minStars <= stars);
  const f = hotelForecast(game, h, { stars, floors, suitePct: suites / 100, facilities });
  const dem = f.demand;
  const first = Math.round(f.total * 0.2);
  const breakEven = f.curve.findIndex((c, i) => i > 0 && c >= 0);
  const missing = STARS[stars].expects.filter((x) => !facilities.includes(x));
  return (
    <div className="stack">
      <div className="card">
        <strong>📊 Hotel demand in {game.districts[h.districtId]?.name}</strong>
        <div className="fit-row"><span className="small">Travellers · <b className={DEMAND_COLOR[dem.label]}>{dem.label}</b><br /><small className="muted">{dem.why}</small></span>
          <div className="meter"><span style={{ width: `${Math.round(Math.min(1, dem.score / 1.5) * 100)}%` }} /></div></div>
        <div className="row between small"><span className="muted">Guests: visitors · business</span><span>{pct(dem.leisure)} · {pct(dem.business)}</span></div>
        <p className="tiny muted">Visitors come with the season and want a pool, bar and spa; business guests come in the week and want meeting rooms and a gym.</p>
      </div>
      <div className="block">
        <h3>Name</h3>
        <input className="input" value={name} onChange={(ev) => setName(ev.target.value)} maxLength={40} />
      </div>
      <div className="block">
        <h3>Stars</h3>
        <div className="seg">{STAR_IDS.map((st) => <button key={st} className={stars === st ? "on" : ""} onClick={() => setStars(st)}>{STARS[st].label}<small>~{usd0(baseAdr({ ...h, stars: st }, game))}/night</small></button>)}</div>
        <p className="tiny muted">{STARS[stars].text}</p>
      </div>
      <div className="row between"><h3>Floors</h3><Stepper value={floors} min={1} max={HOTEL_MAX_FLOORS} step={1} onChange={setFloors} /></div>
      <div className="row between"><h3>Suites</h3><Stepper value={suites} min={0} max={40} step={5} format={(v) => `${v}%`} onChange={setSuites} /></div>
      <p className="tiny muted">{f.rooms} rooms{suites ? ` (${Math.round((f.rooms * suites) / 100)} suites, twice the size at ${2.2}× the price)` : ""} · {f.gfa.toLocaleString("en-US")} m² over {floors} floor{floors > 1 ? "s" : ""} · about {f.staff} staff</p>
      <div className="block">
        <h3>Facilities</h3>
        {FACILITY_IDS.map((x) => {
          const F = FACILITIES[x];
          const locked = F.minStars > stars;
          return (
            <div key={x} className="row between small"><span className={locked ? "muted" : ""}>{F.icon} {F.label}{STARS[stars].expects.includes(x) ? " · expected" : ""}<br /><small className="muted">{locked ? `${F.minStars}★ and up` : `${F.text} · ${usdShort(Math.round((F.dollars + F.perRoom * f.rooms) * CITIES[h.city].constructionIndex) * 100)}`}</small></span>
              <Toggle on={facilities.includes(x)} onChange={(v) => !locked && setFac(v ? [...fac, x] : fac.filter((y) => y !== x))} /></div>
          );
        })}
        {missing.length > 0 && <p className="tiny neg">Guests at {STARS[stars].label} expect: {missing.map((x) => FACILITIES[x].label.toLowerCase()).join(", ")}. Without it reviews suffer.</p>}
      </div>

      <div className="card">
        <div className="row between"><strong>📈 Projected profit</strong><b className={f.profitYear >= 0 ? "pos" : "neg"}>{usdShort(f.profitYear)}/yr</b></div>
        <div className="row between small"><span className="muted">Rooms ({pct(f.occupancy)} full, ~{usd0(f.adr)}/night)</span><span>{usd0(f.roomRevenueYear)}</span></div>
        <div className="row between small"><span className="muted">Restaurant, bar, spa & other</span><span>{usd0(f.extraYear)}</span></div>
        <div className="row between small"><span className="muted">Staff, rooms, upkeep, fees</span><span>{usd0(-f.costsYear)}</span></div>
        <div className="row between small"><span><b>Operating profit</b></span><b>{usd0(f.gopYear)}</b></div>
        <div className="row between small"><span className="muted">Depreciation</span><span>{usd0(-f.depreciationYear)}</span></div>
        <div className="row between small"><span className="muted">Corporate tax</span><span>{usd0(-f.taxYear)}</span></div>
        <div className="row between small"><span><b>Profit a year</b></span><b className={f.profitYear >= 0 ? "pos" : "neg"}>{usd0(f.profitYear)}</b></div>
        <div className="rp-line" />
        <div className="row between small"><span className="muted">Yield on land + build ({usdShort(f.total + h.landCost)})</span><b className={f.yieldPct >= 0.065 ? "pos" : f.yieldPct < 0.04 ? "neg" : ""}>{(f.yieldPct * 100).toFixed(1)}%</b></div>
        <div className="row between small"><span className="muted">Pays itself back in</span><span>{Number.isFinite(f.paybackYears) ? `${f.paybackYears.toFixed(0)} years` : "never"}</span></div>
        <small className="tiny muted">Cash over 12 years, from buying the land{breakEven > 0 ? ` · back above zero after about ${Math.round((breakEven + 1) / 4)} years` : ""}</small>
        <Sparkline values={f.curve} height={48} />
        <p className="tiny muted">An established year at today's demand, standard prices, the staff it needs and no loans. The first year after opening is quieter.</p>
      </div>
      <div className="card">
        <div className="row between small"><span className="muted">Building · fees & permits · facilities</span><span>{usdShort(f.hard)} · {usdShort(f.soft)} · {f.facilities ? usdShort(f.facilities) : "none"}</span></div>
        <div className="row between"><b>Total to build</b><b>{usd0(f.total)}</b></div>
        <div className="row between small"><span className="muted">Takes</span><span>about {f.weeks} weeks</span></div>
      </div>
      {f.rooms < 10 && <p className="small neg">Too small for a hotel: add floors.</p>}
      <button className="btn primary" disabled={f.rooms < 10 || e.ledger.cash < first} onClick={() => act({ type: "buildHotel", hotelId: h.id, name, stars, floors, suitePct: suites / 100, facilities })}>
        Start building · {usdShort(first)} now<span className="btn-sub">The rest ({usdShort(f.total - first)}) is paid week by week; {e.name} has {usdShort(e.ledger.cash)}</span>
      </button>
    </div>
  );
}

export function HotelPlace({ hotelId }: { hotelId: string }) {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const open = useApp((s) => s.open);
  const h = game.hotels?.[hotelId];
  const back = () => open({ kind: "hotels" });
  if (!h || h.status === "closed") return <PlaceFrame title="Hotel" onBack={back}><p className="small muted">This hotel has closed.</p></PlaceFrame>;
  const sub = `${game.districts[h.districtId]?.name} · ${CITIES[h.city].name}`;
  if (h.status === "land") return <PlaceFrame title={h.address} subtitle={`${sub} · ${h.landM2.toLocaleString("en-US")} m² of land`} icon="🏗️" onBack={back}><Designer h={h} /></PlaceFrame>;
  const set = (patch: HotelPatch) => act({ type: "setHotel", hotelId: h.id, patch });
  const k = h.history.at(-1);
  const occ = k?.occupancy ?? 0.6;
  const need = recommendedHotelStaff(h, occ);
  const q = hotelQuality(game, h, occ);
  const gms = hotelGmsFor(game, h.city);
  const who = (d: "staff" | "prices" | "marketing") => hotelWhoDoes(game, h, d);
  const BY = { you: "", manager: h.gm ? `Run by ${h.gm.name} (manager)` : "", cmo: `Run by ${game.executives?.cmo?.name} (CMO)`, chro: "" };
  const dem = hotelDemand(game, h.districtId, h.stars, game.week, h.id);
  const year = h.history.slice(-52);
  return (
    <PlaceFrame title={h.name} subtitle={`${STARS[h.stars].label} · ${h.rooms} rooms · ${sub}`} icon={hotelIcon(h)} onBack={back}>
      {h.works && <div className="card"><b>🏗️ {h.status === "building" ? "Under construction" : `Works: ${h.works.what}`}</b><p className="small">Ready in {h.works.weeksLeft} week{h.works.weeksLeft === 1 ? "" : "s"}.{h.works.toPay ? ` Still to pay: ${usd0(h.works.toPay)} (${usd0(h.works.perWeek)} a week).` : ""}</p>{h.status === "building" && <p className="tiny muted">Hire a manager now so the hotel is run from day one.</p>}</div>}
      {k && (
        <div className="card">
          <div className="row between"><strong>Last week</strong><b className={k.profit >= 0 ? "pos" : "neg"}>{usd0(k.profit)}</b></div>
          <div className="row between small"><span className="muted">Rooms full · price a night</span><span>{pct(k.occupancy)} · {usd0(k.adr)}{k.lostRooms > 20 ? <small className="neg"> · {k.lostRooms} nights turned away</small> : null}</span></div>
          <div className="row between small"><span className="muted">Rooms · restaurant & other</span><span>{usd0(k.roomRevenue)} · {usd0(k.extraRevenue)}</span></div>
          <div className="row between small"><span className="muted">Guests on business</span><span>{pct(k.business)}</span></div>
          <div className="row between small"><span className="muted">Reviews · guest satisfaction</span><span>⭐ {h.rating.toFixed(2)} · {Math.round(q * 100)}/100</span></div>
          <div className="row between small"><span className="muted">Known to travellers</span><span>{pct(h.awareness)}</span></div>
          {year.length > 2 && <><small className="tiny muted">Profit per week · last {year.length} weeks</small><Sparkline values={year.map((x) => x.profit)} height={40} /></>}
        </div>
      )}
      <div className="card">
        <div className="row between small"><span>📊 Demand now · <b className={DEMAND_COLOR[dem.label]}>{dem.label}</b></span><span className="tiny muted">{pct(dem.leisure)} visitors</span></div>
        <small className="tiny muted">{dem.why}</small>
      </div>

      <div className="card">
        <strong>🧑‍💼 Hotel manager</strong>
        {h.gm ? (
          <div className="row between small"><span>{h.gm.star ? "⭐ " : ""}{h.gm.name}<br /><small className="muted">skill {Math.round(h.gm.skill * 100)} · {usd0(h.gm.salaryWeek)}/wk{h.gm.weeks ? ` · ${h.gm.weeks} wk here` : ""}</small></span>
            <button className="btn small ghost" onClick={() => act({ type: "hireHotelGm", hotelId: h.id, candidateId: null })}>Let go</button></div>
        ) : <p className="small">No manager: you set staff, prices and marketing yourself.</p>}
        <p className="tiny muted">A manager sets the staff to what the hotel needs each week{game.executives?.cmo ? "" : ", moves prices with how full it is and runs marketing"}, and lifts reviews.{game.executives?.chro ? ` ${game.executives.chro.name} (CHRO) hires a manager for every hotel.` : ""}</p>
        {!h.gm && gms.map((c) => (
          <div key={c.id} className="row between small">
            <span>{c.star ? "⭐ " : ""}{c.name}<br /><small className="muted">skill {Math.round(c.skill * 100)}{c.star ? " · proven star" : ""}</small></span>
            <button className="btn small" onClick={() => act({ type: "hireHotelGm", hotelId: h.id, candidateId: c.id! })}>Hire · {usd0(c.salaryWeek)}/wk</button>
          </div>
        ))}
        {!h.gm && !gms.length && <p className="tiny muted">Nobody is looking right now; new candidates come every 6 weeks.</p>}
      </div>

      <div className="card">
        <strong>💲 Room prices</strong>
        {who("prices") === "you" ? (
          <>
            <div className="row between small"><span>Price level<br /><small className="muted">{usd0(Math.round(baseAdr(h, game) * h.priceLevel * (1 + h.suitePct * 1.2)))} a night on average</small></span>
              <Stepper value={Math.round(h.priceLevel * 100)} min={60} max={180} step={5} format={(v) => `${v}%`} onChange={(v) => set({ priceLevel: v / 100 })} /></div>
            <div className="row between small"><span>Season pricing<br /><small className="muted">Up to +25% in high season, −20% in low season</small></span><Toggle on={h.seasonal} onChange={(seasonal) => set({ seasonal })} /></div>
          </>
        ) : <p className="tiny muted">🔒 {BY[who("prices")]} · now {Math.round(h.priceLevel * 100)}%{h.seasonal ? " with season pricing" : ""}.</p>}
      </div>

      <div className="card">
        <strong>👥 Staff & marketing</strong>
        {who("staff") === "you"
          ? <div className="row between small"><span>Staff <small className="muted">(needs about {need})</small></span><Stepper value={h.staff} min={1} max={2000} step={h.rooms > 150 ? 5 : 1} onChange={(staff) => set({ staff })} /></div>
          : <p className="tiny muted">🔒 {BY[who("staff")]} · {h.staff} staff (needs about {need}).</p>}
        <div className="row between small"><span className="muted">Staff cost</span><span>{usd0(weeklyHotelStaffCost(h))}/wk</span></div>
        {who("marketing") === "you"
          ? <div className="row between small"><span>Marketing a week</span><Stepper value={h.marketingPerWeek} min={0} max={2_000_000} step={10_000} format={(v) => usd0(v)} onChange={(marketingPerWeek) => set({ marketingPerWeek })} /></div>
          : <p className="tiny muted">🔒 {BY[who("marketing")]} · {usd0(h.marketingPerWeek)} a week.</p>}
      </div>

      {h.status === "open" && (
        <div className="card">
          <strong>✨ Facilities</strong>
          {FACILITY_IDS.map((x) => {
            const F = FACILITIES[x];
            const have = h.facilities.includes(x);
            const locked = F.minStars > h.stars;
            const cost = facilityCost(h, x);
            return (
              <div key={x} className="row between small"><span className={locked ? "muted" : ""}>{F.icon} {F.label}{STARS[h.stars].expects.includes(x) && !have ? <b className="neg"> · expected</b> : ""}<br /><small className="muted">{locked ? `${F.minStars}★ and up` : F.text}</small></span>
                {have ? <span className="pos">✓</span> : !locked && <button className="btn small" disabled={!!h.works || (hotelCo(game)?.ledger.cash ?? 0) < cost} onClick={() => act({ type: "addFacility", hotelId: h.id, facility: x })}>Add · {usdShort(cost)}</button>}</div>
            );
          })}
          <p className="tiny muted">New facilities take 8 weeks to build. One project at a time.</p>
        </div>
      )}
    </PlaceFrame>
  );
}
