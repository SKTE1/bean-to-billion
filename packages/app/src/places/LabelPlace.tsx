import { FIND_WEEKS, weekToDate } from "@b2b/engine";
import { useState } from "react";
import {
  CEO_STYLES, fullChains, CHAIN_KINDS, CHAIN_KIND_IDS, CITIES, CONVERT_WEEKS, DIMS, EXTRAS, FORMULA, KEEP_AN_EYE, LABEL_COLORS, LABEL_WEEKS, PACES, LOCAL_COST, MOST_LOCAL, askCityCost, askText, branchGain, branchIn, branches, ceoAdapts, ceoChoices, ceoChooses, ceoPlan, chainWorth, changeCost, changeCostIn, cityYears, differs, openingCostIn, storesInAYear, styleIn, convertCost, convertGain, firstStoreRange, firstStyle, fitOf, gripLoss,
  groupMoney, labelFor, labelOf, myChains, opinions, outside, roomFor, storeCost, storesOf, waveOf, type Cents, type Ceo, type CeoStyle, type ChainKind, type CityId, type Dim, type Formula, type Opinion, type Pace, type StoreChain, type StoreLabel,
} from "@b2b/engine";
import { emptyShelves } from "./Shelves";
import { useApp } from "../store";
import { Toggle } from "../components/ShopCards";
import { ChoiceCard } from "../components/ChoiceCard";
import { PlaceFrame } from "../components/PlaceFrame";
import { Icon } from "../ui/Icon";
import { Portrait } from "../ui/Portrait";
import { StoreFront } from "../ui/StoreFront";
import { LineChart } from "../ui/LineChart";
import { CHAIN_LOOK } from "./StoresPlace";
import { Alerts, Bar, Empty, Glance, Head, Item, Picks, Ring, Seg, Setting, SureButton, Tabs, Works, goodBad, plural, signed, usdShort, yearsBack } from "./parts";
import "../css/stores.css";

const DIM_ICON: Record<Dim, string> = { price: "tag", service: "person", range: "box", feel: "brush" };
const WAY_ICON: Record<CeoStyle, string> = { grower: "up", maker: "star", trader: "coins" };
const match = (fit: number) => (fit >= 0.76 ? ["Great match", "pos"] : fit >= 0.6 ? ["Good match", "pos"] : fit >= 0.42 ? ["So-so", "warn-text"] : ["Not for them", "neg"]) as [string, string];
const years = (cost: number, week: number) => (week > 0 ? cost / (week * 52) : Infinity);
const profitOf = (list: StoreChain[]) => list.reduce((a, c) => a + (c.history.at(-1)?.profit ?? 0), 0);
const formulaOf = (l: StoreLabel): Formula => ({ price: l.price, service: l.service, range: l.range, feel: l.feel });

/** One of your own chains in the list: its front, and how it does. */
export function OwnCard({ l }: { l: StoreLabel }) {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), list = branches(game, l), n = storesOf(game, l), p = profitOf(list), first = list.find((c) => c.opening);
  return (
    <button className="card st-own" onClick={() => open({ kind: "label", labelId: l.id })}>
      <StoreFront crop name={l.name} kind={l.kind} color={l.color} formula={formulaOf(l)} />
      <span className="st-own-line"><span className="grow"><b>{l.name}</b><small className="muted">{n ? `${plural(n, "store")} in ${plural(list.filter((c) => c.stores > 0).length, "city", "cities")}` : `Opens in ${plural(first?.opening?.weeksLeft ?? 1, "week")}`}</small></span>
        {l.ask ? <span className="badge">Your decision</span> : n > 0 && <span className="right"><b className={goodBad(p)}>{usdShort(p)}</b><small className="muted">a week</small></span>}<Icon name="next" size={16} className="chev" /></span>
    </button>
  );
}

// ───────────────────────── Thinking up a store ─────────────────────────

export function NewLabelPlace() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), free = CHAIN_KIND_IDS.filter((k) => !labelFor(game, k)), here = useApp((s) => s.viewCity);
  const [step, setStep] = useState(0), [kind, setKind] = useState<ChainKind>(free.includes("beauty") ? "beauty" : free[0] ?? "beauty"), [city, setCity] = useState<CityId>(here && game.cities.includes(here) ? here : game.cities[0]!), [name, setName] = useState(""), [color, setColor] = useState(LABEL_COLORS[0]!), [f, setF] = useState<Formula>({ price: "fair", service: "friendly", range: "wide", feel: "warm" });
  const cost = storeCost(kind, city, f), money = groupMoney(game), range = firstStoreRange(game, kind, city, f), back = () => (step ? setStep(step - 1) : open({ kind: "stores" }));
  const pick = (dim: Dim) => <Picks value={f[dim]} onPick={(v) => setF({ ...f, [dim]: v } as Formula)} options={FORMULA[dim].options.map((o) => ({ id: o.id, label: o.label, sub: o.sub }))} />;
  const start = () => { if (!act({ type: "startLabel", kind, city, name: name.trim(), color, formula: f })) return; const l = labelFor(useApp.getState().game!, kind); open(l ? { kind: "label", labelId: l.id } : { kind: "stores" }); };
  if (!free.length) return <PlaceFrame title="Your own chain" icon="cart" onBack={() => open({ kind: "stores" })}><Empty icon="cart" title="You already have one of every kind" /></PlaceFrame>;
  return (
    <PlaceFrame title={["What will you sell?", "How does it look?", "What is it like inside?"][step]!} subtitle={`Step ${step + 1} of 3`} icon={CHAIN_LOOK[kind].icon} onBack={back} hero={<StoreFront name={name} kind={kind} color={color} formula={f} />}
      footer={step < 2 ? <button className="btn primary" disabled={step === 1 && !name.trim()} onClick={() => setStep(step + 1)}>{step === 1 && !name.trim() ? "Give it a name first" : "Next"}</button>
        : cost > money ? <button className="btn ghost" onClick={() => open({ kind: "bank" })}>You are {usdShort(cost - money)} short<span className="btn-sub">Borrow at the bank first</span></button>
        : <button className="btn primary" onClick={start}>Open the first store for {usdShort(cost)}<span className="btn-sub">In {CITIES[city].name}, {LABEL_WEEKS} weeks of building</span></button>}>
      <section className="stack"><div className="st-steps" aria-hidden>{[0, 1, 2].map((i) => <i key={i} className={i <= step ? "on" : ""} />)}</div>
        {step === 0 && <>
          <div className="card"><Picks<ChainKind> value={kind} onPick={setKind} options={CHAIN_KIND_IDS.map((k) => ({ id: k, label: k === "food" ? "Food" : k === "beauty" ? "Beauty" : "Home", ...CHAIN_LOOK[k], off: !free.includes(k) }))} /><p className="small muted">{CHAIN_KINDS[kind].text}.</p></div>
          <div className="card"><Head icon="pin" tone="blue">Where does it start?</Head><Picks<CityId> cols={game.cities.length > 2 ? 3 : 2} value={city} onPick={setCity} options={game.cities.map((c) => ({ id: c, label: CITIES[c].name, sub: usdShort(storeCost(kind, c, f)) }))} /><p className="small muted">Every city wants something else. Start where you want to learn.</p></div>
        </>}
        {step === 1 && <>
          <div className="card"><label className="field">Name<input value={name} onChange={(e) => setName(e.target.value)} maxLength={20} placeholder="What is on the front?" /></label>
            <div className="st-dots">{LABEL_COLORS.map((c) => <button key={c} className={c === color ? "on" : ""} style={{ background: c }} aria-label={`Colour ${c}`} aria-pressed={c === color} onClick={() => setColor(c)} />)}</div></div>
          <div className="card"><Head icon="brush" tone="gold">The look</Head>{pick("feel")}</div>
        </>}
        {step === 2 && <>
          {(["range", "service", "price"] as Dim[]).map((d) => <div key={d} className="card"><Head icon={DIM_ICON[d]} tone={d === "range" ? "accent" : d === "service" ? "blue" : "gold"}>{FORMULA[d].label}</Head>{pick(d)}</div>)}
          <div className="card"><Head icon="bulb" tone="gold">What you can expect</Head>
            <div className="facts"><div className="fact"><small>If people don't like it</small><b className={goodBad(range.low)}>{signed(range.low)}</b><small>a week</small></div><div className="fact"><small>If they love it</small><b className={goodBad(range.high)}>{signed(range.high)}</b><small>a week</small></div></div>
            <p className="small muted">Nobody knows yet what people in {CITIES[city].name} want. They tell you in the first weeks, and with one store it is cheap to change.</p></div>
        </>}
      </section>
    </PlaceFrame>
  );
}

// ───────────────────────── Your chain ─────────────────────────

type LTab = "store" | "grow" | "cities";
export function LabelPlace({ labelId, city: start }: { labelId: string; city?: CityId }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), l = labelOf(game, labelId), [tab, setTab] = useState<LTab>("store"), back = () => open({ kind: "stores" });
  if (!l) return <PlaceFrame title="Stores" onBack={back}><Empty icon="cart" title="Not found" /></PlaceFrame>;
  const list = branches(game, l), n = storesOf(game, l), p = profitOf(list) - (l.ceo?.salaryWeek ?? 0), sales = list.reduce((a, c) => a + (c.history.at(-1)?.sales ?? 0), 0), cities = list.filter((c) => c.stores > 0).length;
  return (
    <PlaceFrame title={l.name} subtitle={`${CHAIN_KINDS[l.kind].label}, your own chain`} icon={CHAIN_LOOK[l.kind].icon} onBack={back} hero={<StoreFront name={l.name} kind={l.kind} color={l.color} formula={formulaOf(l)} />}>
      <Glance tone={CHAIN_LOOK[l.kind].tone} items={[{ label: "Profit last week", value: sales ? usdShort(p) : "–", tone: sales ? goodBad(p) : "", sub: sales ? `of ${usdShort(sales)} sales` : "not open yet" }, { label: "Stores", value: n, sub: n ? `in ${plural(cities, "city", "cities")}` : "being built" }, { label: "Quality", value: `${Math.round(l.grip * 100)}%`, tone: l.grip > 0.75 ? "pos" : l.grip > 0.55 ? "warn-text" : "neg", sub: l.grip > 0.75 ? "as good as the first" : l.grip > 0.55 ? "not every store is good" : "grew too fast" }]} />
      {l.ask && <ChoiceCard ask={askText(game, l, l.ask)} until={l.ask.until} who={l.ceo?.name} onPick={(pick) => act({ type: "answerLabel", labelId: l.id, pick })} />}
      <Tabs value={tab} onPick={setTab} options={[["store", "The store", heard(game, l)], ["grow", "Growing", l.ceo ? "Brand CEO" : "just you"], ["cities", "Cities", cities]]} />
      {tab === "store" && <StoreTab l={l} start={start} />}{tab === "grow" && <GrowTab l={l} />}{tab === "cities" && <CitiesTab l={l} />}
    </PlaceFrame>
  );
}
const heard = (game: Parameters<typeof opinions>[0], l: StoreLabel) => { const c = branchIn(game, l, l.home) ?? branches(game, l)[0], o = c ? opinions(game, l, c).filter((x) => x.mood) : []; return o.length ? `${o.filter((x) => x.mood === "love").length} of 4 loved` : "no word yet"; };

const FACE: Record<"love" | "fine" | "no", string> = { love: "heart", fine: "smile", no: "frown" };
function StoreTab({ l, start }: { l: StoreLabel; start?: CityId }) {
  const game = useApp((s) => s.game)!, list = branches(game, l).filter((c) => c.stores > 0).sort((a, b) => b.stores - a.stores), [city, setCity] = useState<CityId>(start && list.some((c) => c.city === start) ? start : list[0]?.city ?? l.home), [dim, setDim] = useState<Dim | null>(null);
  const c = branchIn(game, l, city), says = c ? opinions(game, l, c) : [], hist = (branchIn(game, l, city)?.history ?? []), adapts = ceoAdapts(l), act = useApp((s) => s.act);
  return (
    <section className="stack">
      {l.kind === "food" && list.length > 0 && <Alerts list={[emptyShelves(game)]} />}
      {!list.length && <Alerts list={[{ icon: "crane", tone: "gold", title: "The first store is being built", sub: `It opens in ${plural(branches(game, l)[0]?.opening?.weeksLeft ?? 1, "week")}. Then shoppers start to talk.` }]} />}
      <div className="card"><Head icon="heart" tone="rose">What shoppers say</Head>
        {list.length > 1 && <div className="chips pg-chips">{list.map((x) => <button key={x.city} className={x.city === city ? "on" : ""} aria-pressed={x.city === city} onClick={() => { setCity(x.city); setDim(null); }}>{CITIES[x.city].flag} {CITIES[x.city].name}</button>)}</div>}
        {says.map((o) => <Say key={`${city}${o.dim}`} l={l} city={city} o={o} open={dim === o.dim} onOpen={() => setDim(dim === o.dim ? null : o.dim)} />)}
        {l.ceo && list.length > 0 && <Setting icon="suit" title={`${l.ceo.name.split(" ")[0]} fits every city`} sub={adapts ? "Changes what shoppers there want otherwise" : "Now you choose what is different where"}><Toggle on={adapts} onChange={(on) => { setDim(null); act({ type: "setLabel", labelId: l.id, adapt: on }); }} /></Setting>}
        <p className="tiny muted">{storesOf(game, l) > 1 ? `A city may differ in ${MOST_LOCAL} things, prices aside. Each one costs ${Math.round(LOCAL_COST * 100)}% more to run there.` : "Tap one to change it. With one store that is cheap."}</p></div>
      {c && c.stores > 0 && <div className="card"><Head icon="pin" tone="green">In {CITIES[city].name}</Head>
        <Bar label="People know it" value={c.known ?? 1} word={(c.known ?? 1) > 0.9 ? "Everybody" : (c.known ?? 1) > 0.6 ? "Many" : "A few"} tone={(c.known ?? 1) > 0.6 ? "pos" : "warn-text"} /><Bar label="Liked here" value={c.liked} word={c.liked > 0.7 ? "Love it" : c.liked > 0.55 ? "Like it" : c.liked > 0.4 ? "It's all right" : "Not really"} tone={c.liked > 0.55 ? "pos" : c.liked > 0.4 ? "warn-text" : "neg"} />
        {hist.length > 3 && <LineChart height={110} from={0} series={[{ name: "Profit", color: "var(--teal)", points: hist.map((h) => [h.week, h.profit] as const) }]} format={usdShort} label={(x) => weekToDate(Math.round(x))} />}</div>}
      <LastCard l={l} />
    </section>
  );
}

function Say({ l, city, o, open, onOpen }: { l: StoreLabel; city: CityId; o: Opinion; open: boolean; onOpen: () => void }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), F = FORMULA[o.dim], here = styleIn(l, city)[o.dim], now = F.options.find((x) => x.id === here)!, money = groupMoney(game), [to, setTo] = useState<string | null>(null), other = differs(l, city).includes(o.dim);
  const many = branches(game, l).filter((c) => c.stores > 0).length > 1, full = !!to && to !== l[o.dim] && !other && o.dim !== "price" && differs(l, city).filter((d) => d !== "price").length >= MOST_LOCAL;
  const cost = to ? changeCost(game, l, o.dim, to) : 0, costHere = to ? changeCostIn(game, l, city, o.dim, to) : 0, change = (x: { city?: CityId }) => { if (to && act({ type: "setFormula", labelId: l.id, dim: o.dim, to, ...x })) onOpen(); }, price = (x: number) => (x > money ? "too little money" : x ? usdShort(x) : "free");
  return (
    <>
      <button className={`st-say ${o.mood ? "" : "quiet"}`} aria-expanded={open} onClick={() => { setTo(null); onOpen(); }}>
        <span className="st-say-top"><span className={`st-face ${o.mood ?? ""}`}><Icon name={o.mood ? FACE[o.mood] : DIM_ICON[o.dim]} size={22} /></span>
          <span className="grow"><small className="muted">{F.label}: <b>{now.label}</b>{other && <span className="st-here">only here</span>}</small>{o.mood ? <><q>{o.quote}</q>{o.mood === "fine" && <small className="muted">Some would like it better: {o.rather}</small>}</> : <small className="muted">{o.inWeeks > 0 ? `You hear more in ${plural(o.inWeeks, "week")}` : "No word yet"}</small>}</span>
          <Icon name={open ? "minus" : "edit"} size={16} className="chev" /></span></button>
      {open && <div className="st-more"><Picks value={to ?? here} onPick={(v) => setTo(v === here ? null : String(v))} options={F.options.map((x) => ({ id: x.id, label: x.label, sub: x.sub }))} />
        {to && !many && <button className="btn small primary" disabled={cost > money} onClick={() => change({})}>{cost > money ? "Too little money" : cost ? `Change it for ${usdShort(cost)}` : "Change it, for free"}</button>}
        {to && many && <div className="st-where"><button className="btn small primary" disabled={costHere > money || full} onClick={() => change({ city })}>Only in {CITIES[city].name}<span className="btn-sub">{full ? `${MOST_LOCAL} things differ already` : price(costHere)}</span></button>
          <button className="btn small ghost" disabled={cost > money} onClick={() => change({})}>In all cities<span className="btn-sub">{price(cost)}</span></button></div>}</div>}
    </>
  );
}

/** What is still going on, and the way out. */
function LastCard({ l }: { l: StoreLabel }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), list = branches(game, l), worth = list.reduce((a, c) => a + chainWorth(game, c), 0), paid = list.reduce((a, c) => a + (c.paid ?? 0), 0), mods = (l.mods ?? []).filter((m) => m.until > game.week);
  return (
    <div className="card lines">{mods.map((m) => { const good = (m.sales ?? 0) + (m.margin ?? 0) - (m.costs ?? 0) > 0; return <Item key={m.what + m.until} icon={good ? "up" : "down"} tone={good ? "green" : "muted"} title={m.what} sub={`${plural(m.until - game.week, "more week")}`} right={<span className={good ? "pos" : "neg"}>{m.sales ? `${m.sales > 0 ? "+" : ""}${Math.round(m.sales * 100)}%` : m.costs ? `+${Math.round(m.costs * 100)}%` : `${m.margin! > 0 ? "+" : ""}${(m.margin! * 100).toFixed(1)}%`}</span>} note={m.sales ? "sales" : m.costs ? "costs" : "margin"} />; })}
      <Item icon="money" tone="muted" title={`Sell ${l.name}`} sub={`A buyer pays about ${usdShort(worth)}; you put in ${usdShort(paid)}`}><SureButton yes="Yes, sell all" onYes={() => { if (act({ type: "stopLabel", labelId: l.id })) open({ kind: "stores" }); }}>Sell</SureButton></Item></div>
  );
}

function CeoCard({ l }: { l: StoreLabel }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), [look, setLook] = useState(false), b = l.ceo, way = (x: Ceo) => <span className="sp-style st-way"><Icon name={WAY_ICON[x.style]} size={15} />&nbsp;{CEO_STYLES[x.style].label}</span>, plan = b && ceoPlan(game, l), n = storesOf(game, l), p = profitOf(branches(game, l));
  return (
    <div className="card"><Head icon="suit" tone="blue">{b ? "Your Brand CEO" : "Hire a Brand CEO"}</Head>
      {b && <><div className="pg-person"><Portrait name={b.name} role="suit" size={46} /><span className="grow"><b>{b.name}</b>{way(b)}<small className="muted">{usdShort(b.salaryWeek)} a week</small></span><Ring value={b.skill * 100} size={38} /></div>
        <p className={`small ${plan!.tone === "pos" ? "pos" : plan!.tone === "warn" ? "warn-text" : "muted"}`}>{plan!.text}.</p>
        <div className="row"><button className="btn small ghost" onClick={() => setLook(!look)}>{look ? "Never mind" : "Other candidates"}</button><SureButton yes={`Yes, pay ${usdShort(b.salaryWeek * 8)}`} onYes={() => act({ type: "fireCeo", labelId: l.id })}>Let go</SureButton></div></>}
      {!b && <p className="small muted">{n < 1 ? "First your store has to open." : "You can watch three stores yourself. A Brand CEO opens the rest, where you want them and as fast as you want."}</p>}
      {(!b && n > 0 || look) && ceoChoices(game, l).map((x) => <div key={x.id} className="pg-person"><Portrait name={x.name} role="suit" size={46} /><span className="grow"><b>{x.name}</b>{way(x)}<small className="muted">{CEO_STYLES[x.style].text}</small><small className="muted">{usdShort(x.salaryWeek * FIND_WEEKS)} to find one · {usdShort(x.salaryWeek)} a week</small></span><Ring value={x.skill * 100} size={38} />
        <div className="pg-acts"><button className="btn small primary" onClick={() => { setLook(false); act({ type: "hireCeo", labelId: l.id, bossId: x.id }); }}>Hire</button></div></div>)}
      {!b && n > 0 && p < ceoChoices(game, l)[0]!.salaryWeek && <p className="small warn-text">Your stores earn {usdShort(p)} a week. A Brand CEO costs more than that for now.</p>}
    </div>
  );
}

function GrowTab({ l }: { l: StoreLabel }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), n = storesOf(game, l), set = (x: { pace?: Pace; grow?: boolean; extra?: Cents }) => act({ type: "setLabel", labelId: l.id, ...x }), year = storesInAYear(game, l), full = fullChains(game).some((c) => c.label === l.id), rich = l.kitty > storeCost(l.kind, l.home, l) * waveOf(game, l) * 1.5;
  return (
    <section className="stack">
      <CeoCard l={l} />
      {l.ceo ? <>
        <div className="card"><Head icon="up" tone="green">How fast?</Head>
          <Picks<Pace> value={l.pace} onPick={(pace) => set({ pace })} options={(Object.keys(PACES) as Pace[]).map((id) => ({ id, label: PACES[id].label, sub: `${plural(waveOf(game, l, id), "store")} at a time` }))} />
          <Bar label="Quality" value={l.grip} word={`${Math.round(l.grip * 100)}%`} tone={l.grip > 0.75 ? "pos" : l.grip > 0.55 ? "warn-text" : "neg"} />
          <p className="tiny muted">Every round of new stores costs quality, and that costs sales everywhere. It comes back slowly.</p>
          {year <= n ? <Item icon="up" tone="gold" title={full ? "Its cities are full" : "It does not grow now"} sub={full ? "Open a region outside the city, and it grows on" : !l.grow && !l.extra ? "It gets no money for new stores" : "No city where a new store pays, or too little money"} /> : <Item icon="up" tone="green" title={`About ${year > 20 ? Math.round(year / 5) * 5 : year} stores in a year`} sub={rich ? `There is money enough: ${l.ceo.style === "maker" ? "a Brand CEO who watches the quality opens fewer at a time" : "opening more at a time would cost too much quality"}` : "At this pace, with this money"} />}</div>
        <div className="card"><Head icon="wallet" tone="gold" end={<small className="muted">{usdShort(l.kitty)} ready</small>}>With what money?</Head>
          <Setting title="What the stores earn" sub={l.grow ? "Goes into new stores" : "Goes to your group"}><Seg<"y" | "n"> value={l.grow ? "y" : "n"} onPick={(v) => set({ grow: v === "y" })} options={[["y", "Yes"], ["n", "No"]]} /></Setting>
          <small className="muted">And every week from your group</small>
          <Picks<number> cols={3} value={l.extra} onPick={(extra) => set({ extra })} options={EXTRAS.map((x) => ({ id: x, label: x ? usdShort(x) : "Nothing" }))} />
          <p className="tiny muted">Only spent when a store is built, and never borrowed.</p></div>
      </> : n > 0 && <MoreStores l={l} />}
      <Bought l={l} />
    </section>
  );
}

/** Without a Brand CEO you open every store yourself. */
function MoreStores({ l }: { l: StoreLabel }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), n = storesOf(game, l), c = branchIn(game, l, l.home) ?? branches(game, l)[0]!, cost = storeCost(l.kind, c.city, l), gain = branchGain(game, l, c.city, 1), full = c.stores >= roomFor(c).most;
  return (
    <div className="card lines"><Item icon="crane" tone="gold" title={c.opening ? "A store is being built" : `Another store in ${CITIES[c.city].name}`} sub={c.opening ? <Works word="Opens" weeksLeft={c.opening.weeksLeft} /> : full ? "No room left in this city" : <>{usdShort(cost)}: <span className={years(cost, gain) <= 5 ? "pos" : years(cost, gain) <= 8 ? "warn-text" : "neg"}>{gain > 0 ? `+${usdShort(gain)} a week, ${yearsBack(years(cost, gain))}` : "does not pay like this"}</span></>}>
      {!c.opening && !full && <button className="btn small" disabled={cost > groupMoney(game)} onClick={() => act({ type: "openLabel", labelId: l.id, city: c.city, n: 1 })}>{cost > groupMoney(game) ? "Too little money" : "Build"}</button>}</Item>
      {n >= KEEP_AN_EYE && <Item icon="warning" tone="gold" title="This is as much as you can watch" sub="Without a Brand CEO, quality drops with every store more" />}</div>
  );
}

/** Rebuilding a chain is only shown when it is back within this many years. */
const WORTH_IT = 15;
/** Chains you took over can become part of your own. */
function Bought({ l }: { l: StoreLabel }) {
  const game = useApp((s) => s.game)!, all = myChains(game).filter((c) => !c.label && c.kind === l.kind), list = all.filter((c) => c.refit?.to === l.id || convertGain(game, l, c) * 52 * WORTH_IT > convertCost(l, c)), stay = all.length - list.length;
  return all.length ? <div className="card lines">{list.map((c) => <Convert key={c.id} l={l} c={c} />)}{stay > 0 && <Item icon="cart" tone="muted" title={`${plural(stay, list.length ? "other chain" : "chain")} you took over`} sub={`Best left as ${stay === 1 ? "it is" : "they are"}: ${l.name} would hardly earn more there`} />}</div> : null;
}
export function Convert({ l, c }: { l: StoreLabel; c: StoreChain }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), cost = convertCost(l, c), gain = convertGain(game, l, c), money = groupMoney(game), drop = gripLoss(game, l, c.stores), busy = c.refit?.to === l.id;
  return <Item icon="refresh" tone="violet" title={`Turn ${c.name} into ${l.name}`} sub={busy ? <Works word="Being rebuilt" weeksLeft={c.refit!.weeksLeft} /> : <>{plural(c.stores, "store")} in {CITIES[c.city].name} for {usdShort(cost)}, {CONVERT_WEEKS} weeks. <span className={goodBad(gain)}>{signed(gain)} a week after a year</span>{drop > 0.1 && <span className="warn-text">, quality −{Math.round(drop * 100)}%</span>}</>}>
    {!busy && <SureButton className="btn small" disabled={cost > money || !!c.refit || !!c.opening} yes="Yes, do it" onYes={() => act({ type: "convertChain", chainId: c.id })}>{cost > money ? "Too little money" : c.refit || c.opening ? "Builders busy" : "Rebuild"}</SureButton>}</Item>;
}

/** One part of a style in a few words. */
const says = (d: Dim, id: string) => { const x = FORMULA[d].options.find((o) => o.id === id)!.label.toLowerCase(); return d === "price" ? `${x} prices` : d === "feel" ? `a ${x} look` : x; };
function CitiesTab({ l }: { l: StoreLabel }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), money = groupMoney(game), chooses = ceoChooses(l);
  const rows = game.cities.map((city) => { const c = branchIn(game, l, city), known = !!l.ceo || l.asked?.includes(city) || (c?.opened !== undefined && game.week - c.opened >= 4); return { city, c, known, back: cityYears(game, l, city), fit: fitOf(game, l.kind, city, firstStyle(game, l, city)) }; }).sort((a, b) => (b.c?.stores ?? 0) - (a.c?.stores ?? 0) || Number(!!b.c) - Number(!!a.c) || Number(b.known) - Number(a.known) || (a.known && b.known ? a.back - b.back : 0));
  return (
    <section className="stack">
      {l.ceo && <div className="card lines"><Item icon="suit" tone="blue" title={`${l.ceo.name.split(" ")[0]} chooses the cities`} sub={chooses ? "Every city where a store pays itself back in 5 years" : "Now only the cities you switch on"}><Toggle on={chooses} onChange={(free) => act({ type: "setLabel", labelId: l.id, free })} /></Item></div>}
      <div className="card lines">{rows.map(({ city, c, known, fit, back }) => { const [word, tone] = match(fit), k = c?.history.at(-1), on = l.cities.includes(city), room = c ? roomFor(c).most : 0, other = differs(l, city), cost = openingCostIn(game, l, city); return (
        <Item key={city} pic={<span className="st-flag" aria-hidden>{CITIES[city].flag}</span>} title={CITIES[city].name}
          sub={<>{c && c.stores > 0 ? <>{c.stores} of {room} stores{outside(c) > 0 && `, ${outside(c)} outside`} · </> : null}{known ? <span className={tone}>{word}</span> : <span>Will it fit?</span>}
            {c && other.length > 0 && <small className="st-diff">Different here: {other.map((d) => says(d, styleIn(l, city)[d])).join(", ")}</small>}
            {!c && known && <small className={`st-diff ${back <= 5 ? "pos" : "warn-text"}`}>{back > 20 ? "Would not pay itself back" : `A store is ${yearsBack(back)}`}</small>}
            {c?.opening && <Works word={c.stores ? `${c.opening.stores} more` : "Opens"} weeksLeft={c.opening.weeksLeft} />}</>}
          {...(k ? { right: <span className={goodBad(k.profit)}>{usdShort(k.profit)}</span>, note: "a week" } : {})}>
          {!known && !c && <button className="btn small ghost" disabled={askCityCost(city) > money} onClick={() => act({ type: "askCity", labelId: l.id, city })}>Ask for {usdShort(askCityCost(city))}</button>}
          {l.ceo ? !chooses && <Toggle on={on} onChange={() => act({ type: "setLabel", labelId: l.id, city })} />
            : !c && known && <button className="btn small" disabled={cost > money} onClick={() => act({ type: "openLabel", labelId: l.id, city, n: 1 })}>Open for {usdShort(cost)}</button>}</Item>); })}</div>
      <div className="card lines"><Item icon="truck" tone="teal" title="The rest of the country" sub="With a depot your stores grow on outside the city" onClick={() => open({ kind: "stores", tab: "regions" })} /></div>
      <p className="tiny muted">The first store in a new city costs double: a warehouse comes with it.{l.ceo ? "" : " Asking shoppers tells you if your store fits a city before you build there."}</p>
    </section>
  );
}
