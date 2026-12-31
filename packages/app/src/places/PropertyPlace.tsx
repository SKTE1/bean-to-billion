import { BadTimes } from "./BadTimes";
import { BuildingsForSale, PackageCards } from "./ForSale";
import { areaOf } from "@b2b/engine";
import { START_NEED } from "@b2b/engine";
import { OwnLine, WaitNote } from "./OwnParts";
import { useMemo, useState } from "react";
import { careOf, groupMoney, worthDoing } from "@b2b/engine";
import {
  CITIES, MONUMENTS, concessionOf, concessionValue, leftText, KINDS, LAYOUTS, LAYOUTS_FOR, MODULES, demandFor, unitsOf, layoutOf, PROPERTY_MIN_VALUE, TIERS, TRANSFER_TAX, bestDesign, buildBankBlocked, buildPay, designCost, buildingValue, buildings, designForecast, isHotelLand, mortgageRate, mortgageRoom,
  potentialRentWeek, premisesPrice, propertyBlocked, propertyCo, propertyValue, renovationCost, targetOccupancy, valuation, weekToDate,
  type Building, type LandmarkId, type BuildingKind, type Layout, type BuildingTier, type CityId, type ModuleId, HOUSE_USES, ownDeal,
} from "@b2b/engine";
import { PayPlan, SitePay, bankAlert } from "./BuildPay";
import { useApp } from "../store";
import { AmountPicker } from "../components/AmountPicker";
import { CareCard } from "../components/CareCard";
import { SaleCard, SoldNote } from "../components/BidsCard";
import { PlaceFrame } from "../components/PlaceFrame";
import { Stepper, Toggle } from "../components/ShopCards";
import { SightNote } from "../components/SightNote";
import { pct, usd0, weekly } from "../lib/format";
import { Icon, IconTile, type Tone } from "../ui/Icon";
import { LineChart } from "../ui/LineChart";
import { ForecastCard } from "./HotelPlace";
import { BuildingDrawing } from "./drawing";
import { Alerts, Bar, By, DEMAND_TONE, DemandBar, Empty, Facts, Glance, Head, Item, Picks, Setting, StartCompany, Tabs, Works, goodBad, plural, sentence, usdShort, yearsBack, type Alert } from "./parts";

const KIND_IDS = Object.keys(KINDS) as BuildingKind[], TIER_IDS = [1, 2, 3, 4] as BuildingTier[];
export const KIND_LOOK: Record<BuildingKind, { icon: string; tone: Tone }> = { residential: { icon: "homes", tone: "rose" }, office: { icon: "building", tone: "teal" }, mall: { icon: "mall", tone: "gold" } };
const MODULE_ICON: Record<ModuleId, string> = { lift: "lift", gym: "gym", parking: "car", concierge: "service", green_roof: "leaf", conference: "mic", food_court: "bowl", cinema: "film" };
const look = (b: Pick<Building, "kind" | "status">): { icon: string; tone: Tone } => (b.status === "land" ? { icon: "land", tone: "green" } : b.status === "building" ? { icon: "crane", tone: "gold" } : b.kind === "retail" ? { icon: "key", tone: "gold" } : KIND_LOOK[b.kind]);
/** What the builders are making: a gym, a better finish. */
const worksWhat = (b: Building) => { const [kind, id] = (b.works?.what ?? "").split(":"); return kind === "module" ? MODULES[id as ModuleId]?.label ?? "New rooms" : kind === "tier" ? `${TIERS[Number(id) as BuildingTier]?.label ?? "Better"} finish` : "Building"; };
const m2 = (n: number) => `${n.toLocaleString("en-US")} m²`;

type OTab = "mine" | "buy" | "money";
/** The property company's office: what you own, what is for sale, and money. */
export function PropertyPlace() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open);
  const city: CityId = useApp((s) => s.viewCity) ?? game.startCity, [tab, setTab] = useState<OTab>("mine"), [loan, setLoan] = useState(0);
  const e = propertyCo(game), jobs = useMemo(() => worthDoing(game, "property"), [game]);
  if (!e) {
    const value = valuation(game).equity;
    return (
      <PlaceFrame title="Property" subtitle="Land and buildings" icon="building"><SoldNote kind="property" />
        <StartCompany icon="building" tone="teal" headline="Buy land, build on it, and live from the rent" why={propertyBlocked(game, value)} need={START_NEED.property} suffix="Properties"
          promises={[["crane", "Homes, offices, malls", "You design them; the district decides what fits"], ["key", "Own your cafés' buildings", "The rent stays in the family"], ["bank", "The bank pays along", "Up to 60% of a let building as a mortgage"]]}
          needs={[{ label: "Worth of your company", have: value, want: PROPERTY_MIN_VALUE, show: usdShort }]}
          hint="A plot costs $0.5M to $10M, a building a few million more." onStart={(name) => act({ type: "foundProperty", name })} />
      </PlaceFrame>
    );
  }
  const list = buildings(game), week = (b: Building) => b.history.at(-1), rent = list.reduce((a, b) => a + (week(b)?.rent ?? 0), 0), noi = list.reduce((a, b) => a + (week(b)?.noi ?? 0), 0);
  const let_ = list.filter((b) => b.status === "let"), space = let_.reduce((a, b) => a + b.m2, 0), full = space ? let_.reduce((a, b) => a + b.occupancy * b.m2, 0) / space : 0;
  const debt = e.loans.reduce((a, l) => a + (l.site ? 0 : l.balance), 0), onNew = e.loans.reduce((a, l) => a + (l.site ? l.balance : 0), 0), room = Math.floor(mortgageRoom(game) / 100_000_00) * 100_000_00, borrow = Math.min(room, loan || Math.round(room / 200_000_00) * 100_000_00);
  const forSale = (game.property!.listings ?? []).filter((l) => !l.pack).length + game.landPlots.filter((p) => !isHotelLand(p)).length;
  const go = (b: Building) => open({ kind: "building", buildingId: b.id }), land = list.find((b) => b.status === "land"), busy = list.filter((b) => b.works && b.status === "let" && !b.works.paused).sort((a, b) => a.works!.weeksLeft - b.works!.weeksLeft), next = list.filter((b) => b.works && b.status === "building" && !b.works.paused).sort((a, b) => a.works!.weeksLeft - b.works!.weeksLeft)[0], empty = let_.filter((b) => b.occupancy < 0.75 && !b.works).sort((a, b) => a.occupancy - b.occupancy)[0];
  const stopped = list.find((b) => b.works?.paused);
  const alerts: (Alert | false)[] = [
    !!land && { icon: "land", tone: "green", title: "Land without a building", sub: `${land.name}: design it now`, go: () => go(land) },
    !!empty && { icon: "door", tone: "gold", title: `${empty.name} is ${pct(1 - empty.occupancy)} empty`, sub: "Look at the rent", go: () => go(empty) },
    bankAlert(game, "buildings", (buildingId) => open({ kind: "building", buildingId })),
    !!stopped && { icon: "warning", tone: "neg", title: `Works at ${stopped.name} have stopped`, sub: `The builders need ${usdShort(stopped.works!.perWeek)} a week`, go: () => go(stopped) },
    !careOf(game, "property").boss && jobs.length >= 3 && { icon: "hammer", tone: "green", title: `${jobs.length} upgrades pay for themselves`, sub: `Together ${usdShort(jobs.reduce((a, u) => a + u.gain, 0))} a week more. Let somebody do it`, go: () => document.getElementById("care")?.scrollIntoView({ behavior: "smooth", block: "center" }) },
    busy.length === 1 && { icon: "hammer", tone: "blue", title: `${busy[0]!.name} is being renovated`, sub: `${worksWhat(busy[0]!)}, ready in ${plural(busy[0]!.works!.weeksLeft, "week")}`, go: () => go(busy[0]!) },
    busy.length > 1 && { icon: "hammer", tone: "blue", title: `${busy.length} buildings are being renovated`, sub: `The first is ready in ${plural(busy[0]!.works!.weeksLeft, "week")}: ${busy[0]!.name}`, go: () => go(busy[0]!) },
    !!next && { icon: "crane", tone: "gold", title: `${next.name} is being built`, sub: `Ready in ${plural(next.works!.weeksLeft, "week")}`, go: () => go(next) },
  ];
  return (
    <PlaceFrame title={e.name} subtitle={`${plural(list.length, "property", "properties")}, ${m2(space)} to let`} icon="building">
      <Glance tone="teal" items={[{ label: "Worth", value: usdShort(propertyValue(game)), sub: debt ? `after ${usdShort(debt)} debt` : "no debt" }, { label: "Rent last week", value: usdShort(rent), sub: <><span className={goodBad(noi)}>{usdShort(noi)}</span> after costs</> }, { label: "Let", value: let_.length ? pct(full) : "–", sub: "of your space" }]} />
      <BadTimes parts={[["property", "Buildings"]]} />
      <Tabs value={tab} onPick={setTab} options={[["mine", "Yours", list.length], ["buy", "For sale", forSale], ["money", "Mortgage", debt ? usdShort(debt) : "none"]]} />
      {tab === "mine" && <section className="stack">
        <SaleCard kind="property" />
        <Alerts list={alerts} />
        {list.length ? <div className="card lines">{list.map((b) => { const h = week(b); return (
          <Item key={b.id} {...look(b)} title={<>{b.name}{b.forSale && <> <span className="badge gold">for sale</span></>}</>} onClick={() => go(b)}
            sub={<>{`${CITIES[b.city].name} · ${b.status === "land" ? `${m2(b.landM2)} of land` : b.status === "building" ? b.works?.paused ? "builders stopped" : `ready in ${plural(b.works?.weeksLeft ?? 0, "week")}` : b.status === "premises" ? "you are the tenant" : `${pct(b.occupancy)} let`}`}{b.works && b.status !== "building" && <Works word="Renovation" weeksLeft={b.works.weeksLeft} paused={b.works.paused} />}</>}
            right={usdShort(buildingValue(game, b))} note={h ? `${usdShort(h.noi)} a week` : undefined} noteTone={h ? goodBad(h.noi) : undefined} />); })}</div>
          : <><Empty icon="building" title="Nothing yet">Buy a plot to build on, or a building with tenants in it.</Empty><button className="btn primary" onClick={() => setTab("buy")}>See what is for sale</button></>}
        {let_.some((b) => b.kind !== "retail") && <div id="care"><CareCard of="property" /></div>}
        <OwnedSights />
      </section>}
      {tab === "buy" && <section className="stack">
        <PackageCards kind="buildings" />
        <BuildingsForSale city={city} />
      </section>}
      {tab === "money" && <section className="stack">
        <div className="card"><Head icon="bank" tone="blue">Mortgage</Head>
          <p className="small muted">A loan on your let buildings: up to 60% of their value, over 20 years, at {(mortgageRate(game) * 100).toFixed(1)}%{new Set(buildings(game).map((b) => areaOf(b.city))).size > 1 ? ", the average of the countries where they stand" : ""}. It does not count for your company's own bank limits.</p>
          {debt > 0 && <Facts rows={[["You owe", usd0(debt)], ["At", `${(e.loans.find((l) => !l.site)!.annualRate * 100).toFixed(1)}% a year`]]} />}{onNew > 0 && <Facts rows={[["Still to pay on new buildings", usd0(onNew)]]} />}
          {room > 0 ? <><AmountPicker label="You borrow" value={borrow} max={room} grain={100_000_00} onChange={setLoan} /><button className="btn" disabled={borrow <= 0} onClick={() => { act({ type: "takeMortgage", amount: borrow }); setLoan(0); }}>Borrow {usdShort(borrow)}</button></> : <p className="small">No room to borrow now. New buildings count at cost until they have been let for half a year.</p>}</div>
      </section>}
    </PlaceFrame>
  );
}

export function BuildingListingPlace({ listingId }: { listingId: string }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open);
  const l = game.property?.listings.find((x) => x.id === listingId), e = propertyCo(game), back = () => open({ kind: "property" });
  if (!l) return <PlaceFrame title="Building" onBack={back}><Empty icon="building" title="This building has been sold" /></PlaceFrame>;
  const tax = Math.round(l.price * TRANSFER_TAX), total = l.price + tax, enough = !!e && groupMoney(game) >= total;
  const b = { kind: l.kind, tier: l.tier, modules: l.modules, city: l.city, districtId: l.districtId, lot: l.lot, m2: l.m2, rentLevel: 1, occupancy: l.occupancy, status: "let" } as Building;
  const rentYear = potentialRentWeek(game, b) * 52 * l.occupancy;
  return (
    <PlaceFrame title={l.address} subtitle={`${game.districts[l.districtId]?.name} · ${l.age} years old`} icon={KIND_LOOK[l.kind].icon} onBack={back}
      footer={l.pack ? <button className="btn primary" onClick={() => open({ kind: "package", packId: l.pack! })}>See the whole package<span className="btn-sub">This one is only sold together with the others</span></button>
        : !e ? <button className="btn ghost" onClick={back}>Start a property company first</button>
        : enough ? <button className="btn primary" onClick={() => { if (act({ type: "buyBuilding", listingId: l.id })) back(); }}>Buy it for {usd0(total)}<span className="btn-sub">With {Math.round(TRANSFER_TAX * 100)}% transfer tax, paid by {e.name}</span></button>
        : <button className="btn ghost" onClick={back}>You are {usdShort(total - groupMoney(game))} short<span className="btn-sub">Take a mortgage or a loan first</span></button>}>
      <Glance tone={KIND_LOOK[l.kind].tone} items={[{ label: "Price", value: usdShort(l.price), sub: `${usd0(Math.round(l.price / l.m2))} a m²` }, { label: "Rent a week", value: usdShort(weekly(rentYear)), sub: `${((rentYear / l.price) * 100).toFixed(1)}% of the price` }, { label: "Let", value: pct(l.occupancy), sub: `of ${m2(l.m2)}` }]} />
      <section className="stack">
        <BuildingDrawing kind={l.kind} floors={l.floors} level={l.tier} extras={l.modules}><span>{TIERS[l.tier].label} {KINDS[l.kind].label.toLowerCase()}</span><span>{plural(l.floors, "floor")}</span></BuildingDrawing>
        {l.modules.length > 0 && <div className="card lines">{l.modules.map((m) => <Item key={m} icon={MODULE_ICON[m]} tone="muted" title={MODULES[m].label} right={<span className="pos">+{Math.round(MODULES[m].rent * 100)}% rent</span>} />)}</div>}
        <SightNote spot={l} note="Part of the rent this building can ask" />
        <DemandCard districtId={l.districtId} only={l.kind} />
        <p className="tiny muted">Running costs, tax and upkeep come off the rent; an older building needs more. On the market for {l.weeksLeft} more weeks.</p>
      </section>
    </PlaceFrame>
  );
}

/** Monuments the property company runs. */
function OwnedSights() {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), ids = Object.keys(game.monuments?.owned ?? {}) as LandmarkId[];
  if (!ids.length) return null;
  return <><h3>Monuments you run</h3><div className="card lines">{ids.map((id) => { const o = concessionOf(game, id)!, r = o.history.at(-1)?.result; return (
    <Item key={id} icon="monument" tone="gold" title={MONUMENTS[id].name} sub={`${CITIES[MONUMENTS[id].city].name} · ${leftText(o.until - game.week)}`} right={usdShort(concessionValue(o))} note={r === undefined ? undefined : `${usdShort(r)} a week`} noteTone={goodBad(r ?? 0)} onClick={() => open({ kind: "monument", id })} />); })}</div></>;
}

const bestLayout = (game: NonNullable<ReturnType<typeof useApp.getState>["game"]>, districtId: string, k: BuildingKind) => LAYOUTS_FOR[k].map((l) => ({ l, dem: demandFor(game, districtId, k, l) })).sort((a, b) => b.dem.score - a.dem.score)[0]!;
/** Demand for each kind of building in a district: homes, offices, and the crowd for a mall. */
export function DemandCard({ districtId, only }: { districtId: string; only?: BuildingKind }) {
  const game = useApp((s) => s.game)!, all = (only ? [only] : KIND_IDS).map((k) => ({ k, ...bestLayout(game, districtId, k) })), top = [...all].sort((a, b) => b.dem.score - a.dem.score)[0]!;
  return (
    <div className="card">
      <Head icon="walk" tone="blue">Who wants space in {game.districts[districtId]!.name}</Head>
      {all.map(({ k, dem }) => <DemandBar key={k} label={<><Icon name={KIND_LOOK[k].icon} size={17} />{k === "mall" ? "Shops" : k === "office" ? "Offices" : "Homes"}</>} d={dem} />)}
      <p className="tiny muted">{sentence(top.dem.why)}{only === "office" ? "" : ` Best as ${LAYOUTS[top.l].label.toLowerCase()}.`} Demand fills a building and sets its rent; more of the same in one district lowers it.</p>
    </div>
  );
}

/** "Luxury studios, 12 floors". */
export const designName = (d: { tier: BuildingTier; layout: Layout; floors: number }) => `${TIERS[d.tier].label} ${LAYOUTS[d.layout].label.toLowerCase()}, ${d.floors} floors`;

function Designer({ b }: { b: Building }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), e = propertyCo(game)!, best = (k: BuildingKind) => bestLayout(game, b.districtId, k);
  const kind0 = KIND_IDS.map((k) => ({ k, sc: best(k).dem.score })).sort((x, y) => y.sc - x.sc)[0]!.k;
  const [kind, setKindRaw] = useState<BuildingKind>(kind0), [layoutRaw, setLayout] = useState<Layout>(best(kind0).l), [tier, setTier] = useState<BuildingTier>(2), [floorsWanted, setFloors] = useState(6), [mods, setMods] = useState<ModuleId[]>(["lift"]);
  const setKind = (k: BuildingKind) => { setKindRaw(k); setLayout(best(k).l); };
  const layout = LAYOUTS_FOR[kind].includes(layoutRaw) ? layoutRaw : LAYOUTS_FOR[kind][0]!, lay = LAYOUTS[layout], floors = Math.min(KINDS[kind].maxFloors, floorsWanted), modules = mods.filter((m) => KINDS[kind].modules.includes(m));
  // The best design of every kind, so the choice is about what the money brings, not only about demand.
  const plans = useMemo(() => Object.fromEntries(KIND_IDS.map((k) => [k, bestDesign(game, { city: b.city, districtId: b.districtId, lot: b.lot, sizeM2: b.landM2, price: b.landCost }, k)])) as Record<BuildingKind, ReturnType<typeof bestDesign>>, [game, b]);
  const plan = KIND_IDS.map((k) => plans[k]).reduce((x, y) => (y.f.paybackYears < x.f.paybackYears ? y : x));
  const needLift = kind !== "mall" && floors > 4 && !modules.includes("lift");
  const [bankPays, setBank] = useState(false), design = { kind, tier, floors, modules, layout }, size = designCost(b.city, b.landM2, design), own = ownDeal(game, size.total, size.weeks, HOUSE_USES), bank = bankPays && !buildBankBlocked(game, buildPay(game, b.city, own.cost, own.weeks, true).later);
  const f = designForecast(game, { city: b.city, districtId: b.districtId, lot: b.lot, sizeM2: b.landM2, price: b.landCost }, design, bank), pay = buildPay(game, b.city, own.cost, own.weeks, bank);
  const first = pay.first, all = own.cost + b.landCost, index = CITIES[b.city].constructionIndex;
  return (
    <section className="stack">
      <div className="pg-sticky"><BuildingDrawing kind={kind} floors={floors} level={tier} extras={modules}><span>{plural(f.units, lay.unit)}</span><span>{usdShort(own.cost)}</span><span className={goodBad(f.profitYear)}>{usdShort(weekly(f.profitYear))} a week</span></BuildingDrawing></div>
      {f.paybackYears > plan.f.paybackYears + 0.05 && <div className="card lines"><Item icon="bulb" tone="gold" title="Best plan for this land" sub={<>{designName(plan.d)}<br />{usdShort(weekly(plan.f.profitYear))} a week, {yearsBack(plan.f.paybackYears)}</>}><button className="mini" onClick={() => { setKindRaw(plan.d.kind); setLayout(plan.d.layout); setTier(plan.d.tier); setFloors(plan.d.floors); setMods(plan.d.modules); }}>Use it</button></Item></div>}
      <h3>What to build</h3>
      <Picks value={kind} onPick={setKind} options={KIND_IDS.map((k) => { const d = best(k).dem; return { id: k, label: k === "mall" ? "Mall" : KINDS[k].label, ...KIND_LOOK[k], sub: <>{d.label.toLowerCase()} demand<br /><span className="muted">{yearsBack(plans[k].f.paybackYears)}</span></>, subTone: DEMAND_TONE[d.label] }; })} />
      <p className="small muted">{KINDS[kind].text}</p>
      <h3>For whom</h3>
      <Picks value={layout} onPick={setLayout} options={LAYOUTS_FOR[kind].map((l) => { const d = demandFor(game, b.districtId, kind, l); return { id: l, label: LAYOUTS[l].label, sub: `${d.label.toLowerCase()} demand`, subTone: DEMAND_TONE[d.label] }; })} />
      <p className="small muted">{lay.text} About {usd0(weekly(f.rentPerUnitMonth * 12))} a week per {lay.unit}.</p>
      <h3>Finish</h3>
      <Picks value={tier} onPick={setTier} options={TIER_IDS.map((t) => ({ id: t, label: TIERS[t].label, sub: <>rent ×{TIERS[t].rent}<br />cost ×{TIERS[t].cost}</> }))} />
      <div className="card"><Setting icon="building" title="Floors" sub={`${m2(f.m2)} to let, at most ${KINDS[kind].maxFloors}`}><Stepper value={floors} min={1} max={KINDS[kind].maxFloors} step={1} onChange={setFloors} /></Setting></div>
      <h3>Extras</h3>
      <div className={`pg-extras ${KINDS[kind].modules.length === 5 ? "five" : ""}`}>{KINDS[kind].modules.map((m) => { const M = MODULES[m], on = modules.includes(m); return (
        <button key={m} className={on ? "on" : ""} aria-pressed={on} onClick={() => setMods(on ? mods.filter((x) => x !== m) : [...mods, m])}>
          <IconTile name={MODULE_ICON[m]} tone={on ? "accent" : "muted"} size={36} /><b>{M.label}</b><small>{usdShort(Math.round((M.fixed + M.perM2 * f.m2) * index) * 100)}</small><small className="pos">rent +{Math.round(M.rent * 100)}%</small></button>); })}</div>
      {needLift && <div className="bank-warn"><Icon name="warning" size={18} /><span>More than 4 floors need lifts.</span></div>}
      <DemandCard districtId={b.districtId} />
      <ForecastCard profit={weekly(f.profitYear)} yieldPct={f.yieldPct} good={0.1} low={0.07} payback={f.paybackYears} curve={f.curve} note="At today's rents and economy, with a property manager and without interest. The line above follows how you pay."
        rows={[[`Rent, ${pct(f.occupancy)} let`, usd0(weekly(f.rentYear))], ["Running costs and upkeep", usd0(-weekly(f.costsYear))], ["Wear of the building", usd0(-weekly(f.depreciationYear))], ["Tax", usd0(-weekly(f.taxYear))], [<b key="p">Profit</b>, usd0(weekly(f.profitYear)), goodBad(f.profitYear)]]} />
      <div className="card"><strong>What you pay</strong><Facts rows={[["Building", usdShort(f.hard)], ["Fees and permits", usdShort(f.soft)], f.modules > 0 && ["Extras", usdShort(f.modules)], own.save > 0 && ["From your own factories", `−${usdShort(own.save)}`, "pos"], [<b key="t">To build</b>, usd0(own.cost)], ["Land, already paid", usdShort(b.landCost)], [<b key="a">All together</b>, usdShort(all)], ["Takes", `${own.weeks} weeks, then some months to let`], ["Worth once let", <>{usdShort(f.value)} <small className={goodBad(f.value - all)}>{f.value >= all ? "+" : "−"}{Math.abs(Math.round((f.value / all - 1) * 100))}%</small></>]]} /></div>
      <OwnLine deal={own} />
      <PayPlan city={b.city} total={own.cost} weeks={own.weeks} bank={bank} onBank={setBank} />
      <button className="btn primary" disabled={needLift || groupMoney(game) < first} onClick={() => act({ type: "develop", buildingId: b.id, kind, tier, floors, modules, layout, bank })}>
        Build it: {usdShort(first)} now<span className="btn-sub">{groupMoney(game) < first ? `You have only ${usdShort(groupMoney(game))}` : `Then ${usdShort(pay.perWeek)} a week from ${e.name}`}</span></button>
    </section>
  );
}

export function BuildingPlace({ buildingId }: { buildingId: string }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open);
  const b = game.buildings?.[buildingId], back = () => open({ kind: "property" });
  if (!b || b.status === "sold") return <PlaceFrame title="Building" onBack={back}><Empty icon="building" title="You no longer own this" /></PlaceFrame>;
  const h = b.history.at(-1), value = buildingValue(game, b), kind = b.kind === "retail" ? null : b.kind, cost = b.landCost + b.buildCost, where = `${game.districts[b.districtId]?.name}, ${CITIES[b.city].name}`;
  const drawing = kind && <BuildingDrawing kind={kind} floors={b.floors} level={b.tier} extras={b.modules}><span>{TIERS[b.tier].label} {KINDS[kind].label.toLowerCase()}</span><span>{plural(b.floors, "floor")}</span></BuildingDrawing>;
  const sell = b.status !== "building" && !b.works && <div className="card"><Setting icon="tag" title="For sale" sub={b.forSale ? `A buyer signs in about ${plural(b.forSale.weeksLeft, "week")}, near ${usdShort(value)}` : `Worth about ${usdShort(value)}. Takes 4 to 10 weeks, 2% fees; its part of the mortgage is paid off`}><Toggle on={!!b.forSale} onChange={(on) => act({ type: "sellBuilding", buildingId: b.id, on })} /></Setting></div>;
  const works = b.works, dem = kind && demandFor(game, b.districtId, kind, layoutOf(b)!, b.id);
  return (
    <PlaceFrame title={b.name} subtitle={`${m2(b.status === "land" ? b.landM2 : b.m2)} in ${where}`} icon={look(b).icon} onBack={back}>
      {b.status === "land" && <section className="stack"><SightNote spot={b} note="Part of the rent a building here can ask" /><Designer b={b} />{sell}</section>}
      {b.status === "building" && works && <>
        <Glance tone="gold" items={[{ label: "Ready in", value: plural(works.weeksLeft, "week"), sub: works.paused ? "builders stopped" : "under construction" }, { label: "Still to pay", value: usdShort(works.toPay + (works.later ?? 0)), sub: works.bank ? "mostly by the bank" : `${usdShort(works.perWeek)} a week` }]} />
        <section className="stack"><WaitNote id={b.id} /><SitePay siteId={b.id} />{drawing}{works.paused && <Alerts list={[{ icon: "warning", tone: "neg", title: "The builders have stopped", sub: `They go on as soon as your companies have ${usdShort(works.perWeek)} a week` }]} />}<p className="tiny muted">Your whole group pays the builders each week. Once it is ready it takes some months to let.</p></section></>}
      {(b.status === "let" || b.status === "premises") && <>
        <Glance tone={kind ? KIND_LOOK[kind].tone : "gold"} items={[{ label: "Left last week", value: usdShort(h?.noi ?? 0), tone: goodBad(h?.noi ?? 0), sub: `of ${usdShort(h?.rent ?? 0)} rent` }, b.status === "let" ? { label: "Let", value: pct(b.occupancy), sub: kind ? plural(unitsOf(b), LAYOUTS[layoutOf(b)!].unit) : "shop unit" } : { label: "Tenant", value: "You", sub: b.tenant?.kind === "shop" ? "your café" : "your restaurant" }, { label: "Worth", value: usdShort(value), sub: <span className={goodBad(value - cost)}>{value >= cost ? "+" : "−"}{usdShort(Math.abs(value - cost))}</span> }]} />
        <section className="stack">
          {works && <Alerts list={[{ icon: "hammer", tone: "blue", title: `Renovation: ${plural(works.weeksLeft, "week")} left`, sub: `${worksWhat(b)}. Until then 30% of the space cannot be let.` }]} />}
          {b.history.length > 2 && <div className="card"><strong>Left after costs, a week</strong><LineChart height={130} from={0} series={[{ name: "After costs", color: "var(--teal)", points: b.history.slice(-52).map((x) => [x.week, x.noi] as const) }]} format={usdShort} label={weekToDate} /></div>}
          {b.status === "premises" && <p className="small muted">Your own {b.tenant?.kind === "shop" ? "café" : "restaurant"} pays its rent to your property company, so it stays in the group. If it closes, someone else rents the space.</p>}
          {b.status === "let" && kind && <>
            <div className="card">
              <Head icon="key" tone="green" end={b.agent && <By>Agent</By>}>Rent</Head>
              <Setting title={`${usd0(potentialRentWeek(game, b))} a week when full`} sub="100% is what others here ask">{b.agent ? <b>{Math.round(b.rentLevel * 100)}%</b> : <Stepper value={Math.round(b.rentLevel * 100)} min={70} max={140} step={5} format={(v) => `${v}%`} onChange={(v) => act({ type: "setBuilding", buildingId: b.id, patch: { rentLevel: v / 100 } })} />}</Setting>
              <Bar label="Let now" value={b.occupancy} word={pct(b.occupancy)} /><Bar label="Will become" value={targetOccupancy(game, b)} word={pct(targetOccupancy(game, b))} color="var(--teal)" />{dem && <DemandBar label="Demand" d={dem} />}
              <Setting title="Managing agent" sub="Follows the market and lets faster, for 3% of the rent"><Toggle on={b.agent} onChange={(agent) => act({ type: "setBuilding", buildingId: b.id, patch: { agent } })} /></Setting>
            </div>
            {drawing}
            {!works && (b.tier < 4 || KINDS[kind].modules.some((m) => !b.modules.includes(m))) && <><h3>Make it better</h3><div className="card lines">
              {b.tier < 4 && (() => { const t = (b.tier + 1) as BuildingTier, c = renovationCost(game, b, { tier: t }); return <Item icon="hammer" tone="accent" title={`${TIERS[t].label} finish`} sub={<><span className="pos">rent +{Math.round((TIERS[t].rent / TIERS[b.tier].rent - 1) * 100)}%</span>, {c.weeks} weeks</>}><button className="mini" onClick={() => act({ type: "renovate", buildingId: b.id, tier: t })}>{usdShort(c.cost)}</button></Item>; })()}
              {KINDS[kind].modules.filter((m) => !b.modules.includes(m)).map((m) => { const c = renovationCost(game, b, { module: m }); return <Item key={m} icon={MODULE_ICON[m]} tone="muted" title={MODULES[m].label} sub={<><span className="pos">rent +{Math.round(MODULES[m].rent * 100)}%</span>, {c.weeks} weeks</>}><button className="mini" onClick={() => act({ type: "renovate", buildingId: b.id, module: m })}>{usdShort(c.cost)}</button></Item>; })}
            </div><p className="tiny muted">You pay a fifth now and the rest week by week.</p></>}
          </>}
          <SitePay siteId={b.id} />
          <SightNote spot={b} note="Part of the rent this building can ask" />
          {sell}
        </section></>}
    </PlaceFrame>
  );
}

/** On a café or restaurant page: buy the building it is in. */
export function PremisesCard({ kind, id }: { kind: "shop" | "restaurant"; id: string }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), e = propertyCo(game);
  if (!e) return null;
  const own = buildings(game).find((b) => b.tenant?.kind === kind && b.tenant.id === id);
  if (own) return <div className="card lines"><Item icon="key" tone="gold" title="You own this building" sub={e.name} right={usdShort(buildingValue(game, own))} onClick={() => open({ kind: "building", buildingId: own.id })} /></div>;
  const price = premisesPrice(game, kind, id);
  if (!price) return null;
  const total = price + Math.round(price * TRANSFER_TAX), short = groupMoney(game) < total;
  return (
    <div className="card">
      <Item icon="key" tone="gold" title="Buy this building" sub={`The rent then goes to ${e.name}, not to a stranger`} right={usdShort(total)} note={`with ${Math.round(TRANSFER_TAX * 100)}% tax`} />
      <button className="btn small" disabled={short} onClick={() => act({ type: "buyPremises", kind, id })}>{short ? `You have only ${usdShort(groupMoney(game))}` : `Buy it for ${usdShort(total)}`}</button>
    </div>
  );
}
