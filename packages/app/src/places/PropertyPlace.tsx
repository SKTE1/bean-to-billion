import { useState } from "react";
import {
  CITIES, FIT, KINDS, MODULES, PROPERTY_MIN_VALUE, TIERS, TRANSFER_TAX, buildingValue, buildings, designForecast, mortgageRate, mortgageRoom,
  potentialRentWeek, premisesPrice, propertyBlocked, propertyCo, propertyReserve, propertyValue, renovationCost, targetOccupancy, valuation,
  type Building, type BuildingKind, type BuildingTier, type CityId, type ModuleId,
} from "@b2b/engine";
import { useApp } from "../store";
import { PlaceFrame } from "../components/PlaceFrame";
import { Sparkline } from "../components/Sparkline";
import { Stepper, Toggle } from "../components/ShopCards";
import { pct, usd0, usdShort } from "../lib/format";

const CAPITAL = [1_000_000_00, 5_000_000_00, 10_000_000_00, 25_000_000_00];
const KIND_IDS = Object.keys(KINDS) as BuildingKind[];
const TIER_IDS = [1, 2, 3, 4] as BuildingTier[];
export const buildingIcon = (b: Pick<Building, "kind" | "status">) => (b.status === "land" || b.status === "building" ? "🏗️" : b.kind === "retail" ? "🔑" : KINDS[b.kind].icon);

function Found() {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const co = game.entities[game.mainCompanyId]!;
  const [capital, setCapital] = useState(CAPITAL[1]!);
  const [name, setName] = useState(`${co.name.replace(/[.\s]+$/, "")} Properties`);
  const why = propertyBlocked(game, valuation(game).equity);
  return (
    <div className="card">
      <strong>🏢 Start a property company</strong>
      <p className="tiny muted">A new company, owned by {co.name}, with its own books and mortgages. It buys land and builds apartments, offices and malls to let, buys let buildings, and can buy the buildings your cafés and restaurants are in. Opens when your company is worth {usdShort(PROPERTY_MIN_VALUE)}.</p>
      {why ? <p className="small">🔒 {why}</p> : (
        <>
          <label className="tiny muted">Name</label>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
          <span className="tiny muted">Start capital (your company has {usdShort(co.ledger.cash)})</span>
          <div className="seg small">{CAPITAL.map((c) => <button key={c} className={capital === c ? "on" : ""} disabled={co.ledger.cash < c} onClick={() => setCapital(c)}>{usdShort(c)}</button>)}</div>
          <p className="tiny muted">A plot costs $0.5M–$10M depending on the city; a building on it a few million more. Once a building is let, the bank lends up to 60% of its value.</p>
          <button className="btn primary" disabled={co.ledger.cash < capital} onClick={() => act({ type: "foundProperty", name, capital })}>Found {name} · {usdShort(capital)}</button>
        </>
      )}
    </div>
  );
}

/** The property company's office: money, mortgages, buildings, and what's for sale. */
export function PropertyPlace() {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const open = useApp((s) => s.open);
  const city: CityId = useApp((s) => s.viewCity) ?? game.startCity;
  const e = propertyCo(game);
  if (!e) return <PlaceFrame title="Property" subtitle="Land and buildings" icon="🏢"><Found /></PlaceFrame>;
  const co = game.entities[game.mainCompanyId]!;
  const list = buildings(game);
  const rent = list.reduce((a, b) => a + (b.history.at(-1)?.rent ?? 0), 0);
  const noi = list.reduce((a, b) => a + (b.history.at(-1)?.noi ?? 0), 0);
  const debt = e.loans.reduce((a, l) => a + l.balance, 0);
  const room = mortgageRoom(game);
  const forSale = (game.property!.listings ?? []).filter((l) => l.city === city);
  const plots = game.landPlots.filter((p) => p.city === city);
  return (
    <PlaceFrame title={e.name} subtitle={`Owned by ${co.name} · since week ${game.property!.founded}`} icon="🏢">
      <div className="card">
        <div className="row between"><strong>💼 The company</strong><b>{usdShort(propertyValue(game))}</b></div>
        <div className="row between small"><span className="muted">Cash</span><span className={e.ledger.cash < 0 ? "neg" : ""}>{usd0(e.ledger.cash)}</span></div>
        <div className="row between small"><span className="muted">Rent · net operating income last week</span><span>{usd0(rent)} · <span className={noi >= 0 ? "pos" : "neg"}>{usd0(noi)}</span></span></div>
        <div className="row between small"><span className="muted">Mortgages</span><span>{usd0(debt)}{e.loans.length ? ` · ${(e.loans[0]!.annualRate * 100).toFixed(1)}%` : ""}</span></div>
        <div className="row between small"><span>Send profit to {co.name.replace(/\.$/, "")} each quarter<br /><small className="muted">Keeps {usdShort(propertyReserve(game))} in reserve</small></span><Toggle on={game.property!.upstream !== false} onChange={(on) => act({ type: "propertyUpstream", on })} /></div>
        <span className="tiny muted">Move money from {co.name} ({usdShort(co.ledger.cash)} cash)</span>
        <div className="row">
          <button className="btn small" disabled={co.ledger.cash < 1_000_000_00} onClick={() => act({ type: "fundProperty", amount: 1_000_000_00 })}>+ $1M</button>
          <button className="btn small" disabled={co.ledger.cash < 5_000_000_00} onClick={() => act({ type: "fundProperty", amount: 5_000_000_00 })}>+ $5M</button>
          <button className="btn small" disabled={e.ledger.cash < 1_000_000_00} onClick={() => act({ type: "fundProperty", amount: -1_000_000_00 })}>Take back $1M</button>
        </div>
      </div>

      <div className="card">
        <strong>🏦 Mortgage</strong>
        <p className="tiny muted">The bank lends up to 60% of the value of let buildings, over {20} years at {(mortgageRate(game) * 100).toFixed(1)}%. New buildings count at cost until they've been let for half a year. Mortgages don't count toward your loan covenant.</p>
        {room > 0 ? (
          <div className="row">
            {[0.25, 0.5, 1].map((f) => { const amt = Math.floor((room * f) / 100_000_00) * 100_000_00; return amt > 0 ? <button key={f} className="btn small" onClick={() => act({ type: "takeMortgage", amount: amt })}>Borrow {usdShort(amt)}</button> : null; })}
          </div>
        ) : <p className="small muted">No room to borrow right now.</p>}
      </div>

      <h3>Your property</h3>
      {list.length ? list.map((b) => {
        const h = b.history.at(-1);
        return (
          <button key={b.id} className="card plain" onClick={() => open({ kind: "building", buildingId: b.id })}>
            <div className="row between"><span><b>{buildingIcon(b)} {b.name}</b><br /><small className="muted">{CITIES[b.city].name} · {b.status === "land" ? `land, ${b.landM2.toLocaleString("en-US")} m²` : b.status === "building" ? `building, ${b.works?.weeksLeft} wk to go` : b.status === "premises" ? "your own premises" : `${KINDS[b.kind as BuildingKind]?.label ?? "Shop unit"} · ${pct(b.occupancy)} let`}{b.forSale ? " · for sale" : ""}</small></span>
              <span className="right"><b>{usdShort(buildingValue(game, b))}</b>{h ? <><br /><small className={h.noi >= 0 ? "pos" : "neg"}>{usd0(h.noi)}/wk</small></> : null}</span></div>
          </button>
        );
      }) : <p className="small muted">Nothing yet. Buy a plot (🏗️ on the map) or a let building (🏷️).</p>}

      <h3>Buildings for sale in {CITIES[city].name}</h3>
      {forSale.length ? forSale.map((l) => (
        <button key={l.id} className="card plain" onClick={() => open({ kind: "buildingListing", listingId: l.id })}>
          <div className="row between"><span><b>{KINDS[l.kind].icon} {l.address}</b><br /><small className="muted">{game.districts[l.districtId]?.name} · {TIERS[l.tier].label} {KINDS[l.kind].label.toLowerCase()} · {l.m2.toLocaleString("en-US")} m² · {pct(l.occupancy)} let</small></span><span className="right">{usdShort(l.price)}<br /><small className="muted">{l.weeksLeft} wk left</small></span></div>
        </button>
      )) : <p className="small muted">None right now; new ones come up every few weeks.</p>}

      <h3>Land for sale in {CITIES[city].name}</h3>
      {plots.length ? plots.map((p) => (
        <button key={p.id} className="card plain" onClick={() => open({ kind: "plot", plotId: p.id })}>
          <div className="row between"><span><b>🏗️ {p.address}</b><br /><small className="muted">{game.districts[p.districtId]?.name} · {p.sizeM2.toLocaleString("en-US")} m²</small></span><span className="right">{usdShort(p.price)}<br /><small className="muted">{p.weeksLeft} wk left</small></span></div>
        </button>
      )) : <p className="small muted">No plots right now.</p>}
    </PlaceFrame>
  );
}

export function BuildingListingPlace({ listingId }: { listingId: string }) {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const open = useApp((s) => s.open);
  const l = game.property?.listings.find((x) => x.id === listingId);
  const e = propertyCo(game);
  if (!l) return <PlaceFrame title="Building" onBack={() => open({ kind: "property" })}><p className="small muted">This building has been sold.</p></PlaceFrame>;
  const tax = Math.round(l.price * TRANSFER_TAX);
  const b = { kind: l.kind, tier: l.tier, modules: l.modules, city: l.city, districtId: l.districtId, m2: l.m2, rentLevel: 1, occupancy: l.occupancy, status: "let" } as Building;
  const rentYear = potentialRentWeek(game, b) * 52 * l.occupancy;
  const enough = !!e && e.ledger.cash >= l.price + tax;
  return (
    <PlaceFrame title={l.address} subtitle={`${game.districts[l.districtId]?.name} · ${TIERS[l.tier].label} ${KINDS[l.kind].label.toLowerCase()} · ${l.age} years old`} icon="🏷️" onBack={() => open({ kind: "property" })}
      footer={!e ? <button className="btn ghost" onClick={() => open({ kind: "property" })}>Found a property company first</button>
        : enough ? <button className="btn primary" onClick={() => { if (act({ type: "buyBuilding", listingId: l.id })) open({ kind: "property" }); }}>Buy · {usd0(l.price + tax)}<span className="btn-sub">Price {usdShort(l.price)} + {Math.round(TRANSFER_TAX * 100)}% transfer tax</span></button>
        : <button className="btn ghost" onClick={() => open({ kind: "property" })}>{e.name} is {usdShort(l.price + tax - e.ledger.cash)} short<span className="btn-sub">Move money in or take a mortgage</span></button>}>
      <div className="card">
        <div className="row between small"><span className="muted">Floors · lettable space</span><span>{l.floors} · {l.m2.toLocaleString("en-US")} m²</span></div>
        <div className="row between small"><span className="muted">Let now</span><span>{pct(l.occupancy)}</span></div>
        <div className="row between small"><span className="muted">Rent a year (as let now)</span><span>{usd0(rentYear)}</span></div>
        <div className="row between small"><span className="muted">Gross yield on the price</span><span>{((rentYear / l.price) * 100).toFixed(1)}%</span></div>
        <div className="row between small"><span className="muted">Options</span><span>{l.modules.length ? l.modules.map((m) => MODULES[m].icon).join(" ") : "none"}</span></div>
        <p className="tiny muted">Older buildings cost more to keep up. Running costs, tax and upkeep come off the rent.</p>
      </div>
    </PlaceFrame>
  );
}

function Designer({ b }: { b: Building }) {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const kind0 = (Object.entries(FIT[game.districts[b.districtId]!.kind]) as [BuildingKind, number][]).sort((x, y) => y[1] - x[1])[0]![0];
  const [kind, setKind] = useState<BuildingKind>(kind0);
  const [tier, setTier] = useState<BuildingTier>(2);
  const [floorsWanted, setFloors] = useState(6);
  const [mods, setMods] = useState<ModuleId[]>(["lift", "parking"]);
  const floors = Math.min(KINDS[kind].maxFloors, floorsWanted);
  const modules = mods.filter((m) => KINDS[kind].modules.includes(m));
  const needLift = kind !== "mall" && floors > 4 && !modules.includes("lift");
  const f = designForecast(game, { city: b.city, districtId: b.districtId, sizeM2: b.landM2, price: b.landCost }, { kind, tier, floors, modules });
  const e = propertyCo(game)!;
  const first = Math.round(f.total * 0.2);
  const fit = FIT[game.districts[b.districtId]!.kind];
  return (
    <div className="stack">
      <div className="block">
        <h3>What to build</h3>
        <div className="seg">{KIND_IDS.map((k) => <button key={k} className={kind === k ? "on" : ""} onClick={() => setKind(k)}>{KINDS[k].icon} {KINDS[k].label}<small>fit {Math.round(fit[k] * 100)}%</small></button>)}</div>
        <p className="tiny muted">{KINDS[kind].text}</p>
      </div>
      <div className="block">
        <h3>Level</h3>
        <div className="seg">{TIER_IDS.map((t) => <button key={t} className={tier === t ? "on" : ""} onClick={() => setTier(t)}>{TIERS[t].label}<small>rent ×{TIERS[t].rent}</small></button>)}</div>
      </div>
      <div className="row between"><h3>Floors</h3><Stepper value={floors} min={1} max={KINDS[kind].maxFloors} step={1} onChange={setFloors} /></div>
      <div className="block">
        <h3>Options</h3>
        {KINDS[kind].modules.map((m) => (
          <div key={m} className="row between small"><span>{MODULES[m].icon} {MODULES[m].label}<br /><small className="muted">rent +{Math.round(MODULES[m].rent * 100)}% · {usdShort(Math.round((MODULES[m].fixed + MODULES[m].perM2 * f.m2) * CITIES[b.city].constructionIndex) * 100)}</small></span>
            <Toggle on={modules.includes(m)} onChange={(v) => setMods(v ? [...mods, m] : mods.filter((x) => x !== m))} /></div>
        ))}
      </div>
      <div className="card">
        <div className="row between small"><span className="muted">Floor area · lettable</span><span>{f.gfa.toLocaleString("en-US")} m² · {f.m2.toLocaleString("en-US")} m²</span></div>
        <div className="row between small"><span className="muted">Building · fees & permits · options</span><span>{usdShort(f.hard)} · {usdShort(f.soft)} · {usdShort(f.modules)}</span></div>
        <div className="row between"><b>Total to build</b><b>{usd0(f.total)}</b></div>
        <div className="row between small"><span className="muted">Takes</span><span>about {f.weeks} weeks, then letting up</span></div>
        <div className="row between small"><span className="muted">Once let ({pct(f.occupancy)}): rent · costs a year</span><span>{usdShort(f.rentYear)} · {usdShort(f.costsYear)}</span></div>
        <div className="row between small"><span className="muted">Net income a year · yield on land + build</span><span className={f.noiYear >= 0 ? "pos" : "neg"}>{usdShort(f.noiYear)} · {((f.noiYear / (f.total + b.landCost)) * 100).toFixed(1)}%</span></div>
        <div className="row between small"><span className="muted">Value once let (estimate)</span><span>{usdShort(f.value)}</span></div>
      </div>
      {needLift && <p className="small neg">Buildings over 4 floors need lifts.</p>}
      <button className="btn primary" disabled={needLift || e.ledger.cash < first} onClick={() => act({ type: "develop", buildingId: b.id, kind, tier, floors, modules })}>
        Start building · {usdShort(first)} now<span className="btn-sub">The rest ({usdShort(f.total - first)}) is paid week by week; {e.name} has {usdShort(e.ledger.cash)}</span>
      </button>
    </div>
  );
}

export function BuildingPlace({ buildingId }: { buildingId: string }) {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const open = useApp((s) => s.open);
  const b = game.buildings?.[buildingId];
  if (!b || b.status === "sold") return <PlaceFrame title="Building" onBack={() => open({ kind: "property" })}><p className="small muted">You no longer own this.</p></PlaceFrame>;
  const d = game.districts[b.districtId];
  const h = b.history.at(-1);
  const value = buildingValue(game, b);
  const kind = b.kind === "retail" ? null : b.kind;
  const sell = b.status !== "building" && !b.works && (
    <div className="card">
      <div className="row between small"><span>For sale<br /><small className="muted">{b.forSale ? `A buyer signs in about ${b.forSale.weeksLeft} weeks, around ${usdShort(value)}.` : `Worth about ${usdShort(value)}. A buyer takes 4–10 weeks; 2% fees. Its share of the mortgage is paid off.`}</small></span>
        <Toggle on={!!b.forSale} onChange={(on) => act({ type: "sellBuilding", buildingId: b.id, on })} /></div>
    </div>
  );
  return (
    <PlaceFrame title={b.name} subtitle={`${d?.name} · ${b.status === "land" ? `${b.landM2.toLocaleString("en-US")} m² of land` : `${b.floors} floor${b.floors === 1 ? "" : "s"} · ${b.m2.toLocaleString("en-US")} m²`}`} icon={buildingIcon(b)} onBack={() => open({ kind: "property" })}>
      {b.status === "land" && <><div className="card"><div className="row between small"><span className="muted">Paid for the land</span><span>{usd0(b.landCost)}</span></div><p className="tiny muted">Land costs a little property tax while you wait. Design a building below.</p></div><Designer b={b} />{sell}</>}
      {b.status === "building" && b.works && (
        <div className="card">
          <b>🏗️ Under construction</b>
          <div className="row between small"><span className="muted">{TIERS[b.tier].label} {KINDS[b.kind as BuildingKind].label.toLowerCase()}</span><span>{b.works.weeksLeft} weeks to go</span></div>
          <div className="row between small"><span className="muted">Still to pay</span><span>{usd0(b.works.toPay)} · {usd0(b.works.perWeek)}/wk</span></div>
          <p className="tiny muted">If {propertyCo(game)?.name} can't pay a week, the builders stop until it can.</p>
        </div>
      )}
      {(b.status === "let" || b.status === "premises") && (
        <>
          <div className="card">
            <div className="row between"><strong>Last week</strong><b className={(h?.noi ?? 0) >= 0 ? "pos" : "neg"}>{usd0(h?.noi ?? 0)}</b></div>
            <div className="row between small"><span className="muted">Rent in</span><span>{usd0(h?.rent ?? 0)}</span></div>
            {b.status === "let" && <div className="row between small"><span className="muted">Let · the market would take</span><span>{pct(b.occupancy)} · {pct(targetOccupancy(game, b))}</span></div>}
            <div className="row between small"><span className="muted">Value · cost</span><span>{usdShort(value)} · {usdShort(b.landCost + b.buildCost)}</span></div>
            {b.works && <p className="tiny">🔨 Works under way: {b.works.weeksLeft} weeks to go; 30% of the space can't be let meanwhile.</p>}
            {b.history.length > 2 && <Sparkline values={b.history.map((x) => x.noi)} height={40} />}
          </div>
          {b.status === "premises" && <div className="card"><p className="small">🔑 Your own {b.tenant?.kind === "shop" ? "café" : "restaurant"} is the tenant. Its rent goes to your property company, so it stays in the group. If it closes, the unit is let to someone else.</p></div>}
          {b.status === "let" && kind && (
            <>
              <div className="card">
                <strong>💶 Rent</strong>
                <div className="row between small"><span>Managing agent (3% of rent)<br /><small className="muted">Sets rents to the market and lets empty space faster</small></span><Toggle on={b.agent} onChange={(agent) => act({ type: "setBuilding", buildingId: b.id, patch: { agent } })} /></div>
                <div className="row between small"><span>Rent level · {usd0(potentialRentWeek(game, b))}/wk fully let</span>
                  {b.agent ? <small className="muted">🔒 {Math.round(b.rentLevel * 100)}% · set by the agent</small> : <Stepper value={Math.round(b.rentLevel * 100)} min={70} max={140} step={5} format={(v) => `${v}%`} onChange={(v) => act({ type: "setBuilding", buildingId: b.id, patch: { rentLevel: v / 100 } })} />}</div>
              </div>
              {!b.works && (
                <div className="card">
                  <strong>🔨 Renovate</strong>
                  {b.tier < 4 && (() => { const t = (b.tier + 1) as BuildingTier; const c = renovationCost(game, b, { tier: t }); return (
                    <div className="row between small"><span>Upgrade to {TIERS[t].label}<br /><small className="muted">rent ×{TIERS[t].rent} · {c.weeks} weeks</small></span><button className="btn small" onClick={() => act({ type: "renovate", buildingId: b.id, tier: t })}>{usdShort(c.cost)}</button></div>); })()}
                  {KINDS[kind].modules.filter((m) => !b.modules.includes(m)).map((m) => { const c = renovationCost(game, b, { module: m }); return (
                    <div key={m} className="row between small"><span>{MODULES[m].icon} Add {MODULES[m].label.toLowerCase()}<br /><small className="muted">rent +{Math.round(MODULES[m].rent * 100)}% · {c.weeks} weeks</small></span><button className="btn small" onClick={() => act({ type: "renovate", buildingId: b.id, module: m })}>{usdShort(c.cost)}</button></div>); })}
                  <p className="tiny muted">A fifth is paid up front, the rest week by week.</p>
                </div>
              )}
            </>
          )}
          {sell}
        </>
      )}
    </PlaceFrame>
  );
}

/** On a café or restaurant page: buy the building it's in. */
export function PremisesCard({ kind, id }: { kind: "shop" | "restaurant"; id: string }) {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const open = useApp((s) => s.open);
  const e = propertyCo(game);
  if (!e) return null;
  const own = buildings(game).find((b) => b.tenant?.kind === kind && b.tenant.id === id);
  if (own) return <button className="card plain" onClick={() => open({ kind: "building", buildingId: own.id })}><span className="small">🔑 You own this building ({e.name}) · worth {usdShort(buildingValue(game, own))} ›</span></button>;
  const price = premisesPrice(game, kind, id);
  if (!price) return null;
  const tax = Math.round(price * TRANSFER_TAX);
  return (
    <div className="card">
      <div className="row between small"><span>🔑 Buy this building<br /><small className="muted">The landlord asks {usdShort(price)} + {Math.round(TRANSFER_TAX * 100)}% tax. The rent then goes to {e.name} instead of a stranger.</small></span>
        <button className="btn small" disabled={e.ledger.cash < price + tax} onClick={() => act({ type: "buyPremises", kind, id })}>{usdShort(price + tax)}</button></div>
    </div>
  );
}

