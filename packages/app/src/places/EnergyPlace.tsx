import { useMemo, useState } from "react";
import {
  BARREL, USUAL_OIL, CARES, CITIES, CITY_POWER, ENERGY_FIRMS, ENERGY_MIN_VALUE, GROUNDS, PLAIN_IMAGE, PLANTS, PLANT_IDS, START_NEED, TAP, bidsFor, blockName, campus, energyBlocked, energyBosses, energyCo, energyGuests, energyMoment, energyRank, energyValue, fieldWeek, groupMoney, imageGoal, layerCost, nextOdds, oilFix, oilNow, oilPrice, onSale, placeOf, plantIdeas, plantPlan, plantsIn, pumpingFields, runs, tapNow, tapPlan, valuation, voteOdds,
  type Block, type CityId, type EnergyState, type GameState, type OilCare, type OilTap,
} from "@b2b/engine";
import { oilWhy } from "./OilWhy";
import { OilFelt } from "./WorldFelt";
import { useApp } from "../store";
import { SaleCard, SoldNote } from "../components/BidsCard";
import { ChoiceCard } from "../components/ChoiceCard";
import { PlaceFrame } from "../components/PlaceFrame";
import { Toggle } from "../components/ShopCards";
import { EnergyMap } from "../ui/EnergyMap";
import { Icon } from "../ui/Icon";
import { LineChart } from "../ui/LineChart";
import { barrels, betWord, pct } from "./BlockPlace";
import { KIND, goodPlace, homes } from "./PlantsPlace";
import { nth } from "./SportsPlace";
import { BossCard } from "./StoresPlace";
import { Alerts, Bar, Empty, Facts, Glance, Head, Item, Picks, Setting, StartCompany, Tabs, Works, goodBad, plural, signed, usdShort, yearsBack, type Alert } from "./parts";
import "../css/energy.css";

export type EnergyTab = "oil" | "power" | "company";
export const barrel = (s: GameState) => `$${Math.round(oilPrice(s) * BARREL)}`;
/** What oil costs, next to an ordinary year. */
export function oilWord(s: GameState): [text: string, tone: string] { const x = oilPrice(s) / USUAL_OIL; return x > 1.5 ? ["Very dear", "pos"] : x > 1.12 ? ["Dear", "pos"] : x > 0.88 ? ["Usual", ""] : x > 0.65 ? ["Cheap", "warn-text"] : ["Very cheap", "neg"]; }
const imageWord = (x: number): [string, string] => (x > 0.75 ? ["Loved", "pos"] : x > 0.62 ? ["Liked", "pos"] : x > 0.48 ? ["Nobody minds", ""] : x > 0.3 ? ["Not liked", "warn-text"] : ["Hated", "neg"]);

/** Your energy company: where you drill, what makes power, and who runs it. */
export function EnergyPlace({ start }: { start?: EnergyTab }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), a = game.energy, e = energyCo(game), [tab, setTab] = useState<EnergyTab>(start ?? "oil");
  const hero = <EnergyMap game={game} {...(a ? { onBlock: (id: string) => open({ kind: "block", id }), onCity: (city: CityId) => open({ kind: "plants", city }) } : {})} />;
  if (!a || !e) return (
    <PlaceFrame title="An energy company" subtitle="Under the ground, or out in the wind" icon="bolt" hero={hero}><SoldNote kind="energy" />
      <StartCompany icon="bolt" tone="green" headline="Everything you own needs power" why={energyBlocked(game, valuation(game).equity)} need={START_NEED.energy} suffix="Energy"
        promises={[["drill", "Drill for oil", "It costs a lot, and more than half of the holes are dry. A good one pays for all the others"], ["wind", "Or build wind, sun and atoms", "Slow and sure. And your AI chips get room and cheaper power in that city"], ["heart", "People watch you", "Oil costs you guests in your cafés, restaurants and stores. Wind and sun bring some"]]}
        needs={[{ label: "Worth of your company", have: valuation(game).equity, want: ENERGY_MIN_VALUE, show: usdShort }]}
        hint="A first hole costs from $25M in the desert to $1B under the ice. A sun park costs about $340M." onStart={(name) => act({ type: "foundEnergy", name })} />
    </PlaceFrame>
  );
  const last = a.history.at(-1), rank = energyRank(a), [iw, it] = imageWord(a.image), fields = a.blocks.filter((b) => b.state !== "offer").length;
  return (
    <PlaceFrame title={e.name} subtitle={[fields ? plural(fields, "oil field") : "", a.plants.length ? plural(a.plants.length, "power plant") : ""].filter(Boolean).join(", ") || "Choose a first place"} icon="bolt" hero={hero}>
      <Glance tone="green" items={[{ label: "Profit", value: last ? signed(last.profit) : "–", tone: goodBad(last?.profit ?? 0), sub: "a week" }, { label: "Barrel of oil", value: barrel(game), tone: oilWord(game)[1], sub: oilWord(game)[0].toLowerCase() }, { label: "In the world", value: last?.sales ? nth(rank) : "–", sub: rank > 1 ? `behind ${ENERGY_FIRMS[rank - 2]!.name}` : "nobody is bigger" }]} />
      <Tabs value={tab} onPick={setTab} options={[["oil", "Oil", fields], ["power", "Power", a.plants.length], ["company", "Company", <span key="i" className={it}>{iw}</span>]]} />
      {tab === "oil" && <Oil a={a} />}
      {tab === "power" && <Power a={a} />}
      {tab === "company" && <Company a={a} />}
    </PlaceFrame>
  );
}

// ───────────────────────── Oil ─────────────────────────

function Oil({ a }: { a: EnergyState }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), q = energyMoment(game), mine = a.blocks.filter((b) => b.state !== "offer"), offers = a.blocks.filter((b) => b.state === "offer"), go = (b: Block) => () => open({ kind: "block", id: b.id });
  const alerts: (Alert | false)[] = mine.flatMap((b): Alert[] => b.state === "look" ? [{ icon: "drill", tone: "gold", title: `${blockName(b)}: deeper, or stop?`, sub: `${pct(nextOdds(b))} chance in the next layer`, go: go(b) }] : b.state === "found" ? [{ icon: "oil", tone: "green", title: `Oil at ${blockName(b)}`, sub: `${barrels(b.size! * b.share)} barrels wait for a platform`, go: go(b) }] : b.shut !== undefined ? [{ icon: "warning", tone: "neg", title: `${blockName(b)} stands still`, sub: `${plural(b.shut - game.week, "more week")} of repairs`, go: go(b) }] : []);
  return (
    <section className="stack">
      {(onSale(game, "energy") || bidsFor(game, "energy").length > 0) && <SaleCard kind="energy" />}
      {q && <ChoiceCard ask={q} until={q.until} who={a.boss?.name} onPick={(pick) => act({ type: "answerEnergy", pick })} />}
      <Alerts list={alerts} />
      <Taps a={a} />
      {mine.length > 0 && <div className="card lines">{mine.map((b) => <Field key={b.id} b={b} onClick={go(b)} />)}</div>}
      <h3>Where you could drill</h3>
      {offers.length ? <div className="card lines">{offers.map((b) => { const [w, t] = betWord(game, b); return <Item key={b.id} icon="drill" tone="gold" title={blockName(b)} sub={`${GROUNDS[b.ground].name}, ${pct(b.odds)} chance`} right={<span className={t} style={{ fontSize: 15 }}>{w}</span>} note={`${usdShort(b.price + layerCost(b, 0))} to try`} onClick={go(b)} />; })}</div> : <Empty icon="drill" title="Nothing on offer now">A new place comes up every few weeks.</Empty>}
      <PriceCard a={a} />
      <OilFelt game={game} />
      {a.dry + a.found > 0 && <div className="card"><Head icon="receipt" tone="muted">So far</Head><Facts rows={[["Places with oil", a.found, "pos"], ["Dry places", a.dry], ["Money in dry holes", usdShort(a.lost), a.lost ? "neg" : ""], ["Leaks", a.spills, a.spills ? "neg" : "pos"]]} /></div>}
    </section>
  );
}
/** Every field at once: pump, wait, or leave it to whoever runs the company. */
function Taps({ a }: { a: EnergyState }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), all = pumpingFields(a), x = useMemo(() => tapPlan(game), [game]), now = tapNow(a), wait = all.filter((b) => b.rest).length, boss = a.boss?.name.split(" ")[0], price = Math.round(oilNow(game) * BARREL);
  if (all.length < 2) return null;
  return (
    <div className="card"><Head icon="oil" tone="gold" end={<b className={wait ? "warn-text" : "pos"}>{!wait ? "All pump" : wait === all.length ? "All wait" : `${wait} of ${all.length} wait`}</b>}>All your oil</Head>
      <Picks<OilTap> value={now ?? null} onPick={(tap) => act({ type: "setTap", tap })} options={[{ id: "open", icon: "play", tone: "green", label: "All on", sub: signed(x.open), subTone: goodBad(x.open) }, { id: "shut", icon: "pause", tone: "rose", label: "All off", sub: signed(x.shut), subTone: goodBad(x.shut) }, ...(boss ? [{ id: "boss" as const, icon: "person", tone: "blue" as const, label: boss, sub: "decides" }] : [])]} />
      {x.planes > 0 && <Facts rows={[["With all off, your planes pay", `${usdShort(x.planes)} more`, "neg"]]} />}
      <p className="tiny muted">{now === "boss" ? `Off below $${TAP.shut} a barrel, on again from $${TAP.open}. ` : ""}What your fields bring a week at ${price} a barrel, before wear. Oil you keep is sold years later: waiting only pays below about ${TAP.shut}.</p>
    </div>
  );
}
function Field({ b, onClick }: { b: Block; onClick: () => void }) {
  const game = useApp((s) => s.game)!, left = b.until - game.week;
  // Turned on or off since last week: show what it brings from now on.
  const turned = !!b.last && b.shut === undefined && !b.last.barrels !== !!b.rest, week = turned ? fieldWeek(b, oilNow(game), game.energy!.care, !!b.rest).profit : b.last?.profit ?? 0;
  const sub = b.state === "mine" ? `Ready to drill, ${pct(b.odds)} chance` : b.state === "study" ? <Works word="Being studied" weeksLeft={left} /> : b.state === "drilling" ? <Works word={`Drilling, layer ${b.layer + 1}`} weeksLeft={left} /> : b.state === "building" ? <Works word="Platform" weeksLeft={left} /> : b.state === "look" ? "Deeper, or stop?" : b.state === "found" ? <span className="pos">Oil: {barrels(b.size! * b.share)} barrels</span> : b.state === "empty" ? "Empty" : b.rest ? "Waits for a better price" : `${pct(b.left! / b.size!)} left`;
  return <Item icon={b.size ? "oil" : "drill"} tone={b.state === "pumping" ? "green" : "gold"} title={blockName(b)} sub={sub} onClick={onClick} {...(b.state === "pumping" ? { right: <span className={goodBad(week)}>{signed(week)}</span>, note: "a week" } : { note: placeOf(b).where })} />;
}
function PriceCard({ a }: { a: EnergyState }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), past = (game.oil?.past ?? []).slice(-104), [w, t] = oilWord(game), fixed = a.fixed && a.fixed.until > game.week ? a.fixed : undefined, f = oilFix(game), pumps = a.blocks.some((b) => b.state === "pumping");
  return (
    <div className="card"><Head icon="price" tone="rose" end={<b className={t}>{w}</b>}>A barrel of oil</Head>
      <div className="en-price"><strong>{barrel(game)}</strong><small className="muted">usual is about ${Math.round(BARREL * USUAL_OIL)}{game.air ? ", also for your planes" : ""}</small></div>
      {past.length > 8 && <LineChart height={112} series={[{ name: "Price of a barrel", color: "var(--rose)", points: past.map((v, i) => [i - past.length + 1, v * BARREL] as const) }]} format={(v) => `$${Math.round(v)}`} label={(x) => (x === 0 ? "now" : `${-x} weeks ago`)} from={20} />}
      {oilWhy(game) && <p className="small">{oilWhy(game)}</p>}
      {fixed ? <p className="small">You get ${Math.round(oilNow(game) * BARREL)} a barrel for {plural(fixed.until - game.week, "more week")}, whatever happens.</p>
        : pumps ? <><p className="small muted">A buyer pays the same price for a year. {f < oilPrice(game) ? "It is lower than today: they don't believe it stays this dear." : "It is higher than today: they think it gets dearer."}</p><button className="btn" onClick={() => act({ type: "fixOil" })}>Agree on ${Math.round(f * BARREL)} for a year</button></>
          : <p className="small muted">Wars, storms and good years move it. Your planes pay the same price for their fuel.</p>}
    </div>
  );
}

// ───────────────────────── Power ─────────────────────────

function Power({ a }: { a: EnergyState }) {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), cities = Object.keys(CITY_POWER) as CityId[], money = groupMoney(game), ideas = useMemo(() => plantIdeas(game).filter((p) => p.back > 0.05).slice(0, 5), [game]), own = cities.filter((c) => plantsIn(a, c).length), full = game.ai ? cities.filter((c) => { const x = campus(game, c); return x.used > 0 && x.free < 5000; }) : [];
  const go = (city: CityId) => () => open({ kind: "plants", city });
  return (
    <section className="stack">
      {full.length > 0 && <Alerts list={full.slice(0, 2).map((c) => ({ icon: "ai", tone: "teal", title: `The grid of ${CITIES[c].name} is full`, sub: "Power of your own makes room for more AI chips", go: go(c) }))} />}
      {own.length > 0 && <><h3>Your power</h3><div className="card lines">{own.map((c) => { const l = plantsIn(a, c), w = l.reduce((x, p) => x + (p.last?.profit ?? 0), 0), up = l.some((p) => runs(game, p)); return (
        <Item key={c} pic={<span className="air-ends" style={{ width: 34 }} aria-hidden><i>{CITIES[c].flag}</i></span>} title={CITIES[c].name} onClick={go(c)} sub={<span className="en-got">{PLANT_IDS.flatMap((k) => { const n = l.filter((p) => p.kind === k), s = n.filter((p) => !runs(game, p)).length; return n.length ? [<span key={k} className={s ? "soon" : ""}><Icon name={KIND[k].icon} size={14} />{n.length}{s ? <Icon name="hammer" size={12} /> : null}</span>] : []; })}</span>} {...(up ? { right: <span className={goodBad(w)}>{signed(w)}</span>, note: "a week" } : { note: "being built" })} />); })}</div></>}
      {ideas.length > 0 && <><h3>The best places for sun and wind</h3><div className="card lines">{ideas.map((p) => <Item key={p.city + p.kind} icon={KIND[p.kind].icon} tone={KIND[p.kind].tone} title={`${PLANTS[p.kind].name}, ${CITIES[p.city].name}`} sub={<>{usdShort(p.cost)}{p.cost > money && <span className="neg"> · too dear now</span>}, {plural(p.weeks, "week")}</>} right={<span className="pos">{signed(p.week)}</span>} note={yearsBack(1 / p.back)} onClick={go(p.city)} />)}</div></>}
      <h3>Every city</h3>
      <div className="card lines">{cities.map((c) => { const best = PLANT_IDS.filter((k) => k !== "atom").map((k) => ({ k, back: plantPlan(game, c, k).back })).sort((x, y) => y.back - x.back)[0]!, [w, t] = goodPlace(best.back), v = a.votes[c]; return <Item key={c} pic={<span className="air-ends" style={{ width: 34 }} aria-hidden><i>{CITIES[c].flag}</i></span>} title={CITIES[c].name} sub={<><span className={t}>{PLANTS[best.k].name}: {w.toLowerCase()}</span></>} right={v?.yes ? <span className="pos">Yes</span> : pct(voteOdds(game, c, 0))} note={v?.yes ? "to nuclear" : "for nuclear"} onClick={go(c)} />; })}</div>
    </section>
  );
}

// ───────────────────────── The company ─────────────────────────

function Company({ a }: { a: EnergyState }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), [w, t] = imageWord(a.image), goal = imageGoal(a), guests = (energyGuests(game) - 1) * 100, dirty = a.blocks.some((b) => b.paid > 0), chips = PLANT_IDS.length && (Object.keys(CITY_POWER) as CityId[]).reduce((x, c) => x + a.plants.filter((p) => p.city === c && runs(game, p)).reduce((y, p) => y + plantPlan(game, c, p.kind).chips, 0), 0);
  return (
    <section className="stack">
      <div className="card"><Head icon="heart" tone="rose">What people think</Head>
        <Bar label="Your name" value={a.image} word={w} tone={t} color={a.image > 0.62 ? "var(--pos)" : a.image < 0.48 ? "var(--neg)" : "var(--caramel)"} />
        <Facts rows={[["Guests in your cafés, restaurants and stores", `${guests >= 0 ? "+" : "−"}${Math.abs(guests).toFixed(1)}%`, goodBad(Math.round(guests * 10))], ["Where it is going", Math.abs(goal - a.image) < 0.03 ? "It stays so" : goal > a.image ? "Up" : "Down", Math.abs(goal - a.image) < 0.03 ? "" : goal > a.image ? "pos" : "neg"]]} />
        <p className="small muted">{dirty && a.image < PLAIN_IMAGE ? "Oil hurts, and under the ice most of all. Wind and sun make up for it." : dirty ? "Your wind and sun make up for the oil." : "Every wind and sun park helps. Oil and leaks hurt, and people remember them for years."}</p></div>
      <div className="card"><Head icon="shield" tone="blue">Care on the platforms</Head>
        <Picks<OilCare> value={a.care} onPick={(care) => act({ type: "setEnergy", care })} options={(Object.keys(CARES) as OilCare[]).map((id) => ({ id, label: CARES[id].label, sub: CARES[id].cost ? `${CARES[id].cost > 0 ? "+" : "−"}$${Math.abs(CARES[id].cost)} a barrel` : "Usual", subTone: CARES[id].cost < 0 ? "pos" : "" }))} /><p className="small muted">{CARES[a.care].text}.</p></div>
      <BossCard boss={a.boss} role="Runs your energy company" does={["Fewer leaks on every platform", "Lets a good drill go on when you say nothing", "Answers when something comes up and you don't"]} choices={energyBosses(game)} onHire={(bossId) => act({ type: "hireEnergyBoss", bossId })} onFire={() => act({ type: "fireEnergyBoss" })} />
      {a.boss && <div className="card lines"><Setting icon="wind" title="Let them build wind and sun" sub={a.grow ? `In the best cities, from what the company earns. ${usdShort(a.kitty ?? 0)} ready` : "In the best cities, from what the company earns. Oil stays yours to decide"}><Toggle on={!!a.grow} onChange={(grow) => act({ type: "setEnergy", grow })} /></Setting></div>}
      <div className="card"><Head icon="link" tone="teal">What it does for the others</Head><Facts rows={[["AI chips on your own power", chips ? homes(chips) : "None yet", chips ? "pos" : ""], ["Fuel for your planes", game.air?.ownFuel ? "15% cheaper" : game.air ? (pumpingFields(a).some((f) => f.rest) ? "Your oil waits" : "Not enough oil yet") : "No planes", game.air?.ownFuel ? "pos" : ""], ["Worth in your group", usdShort(energyValue(game))], ["Best place in the world", a.top ? nth(a.top) : "–"]]} /></div>
      <SaleCard kind="energy" />
    </section>
  );
}
