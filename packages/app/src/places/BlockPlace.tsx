import { useState } from "react";
import {
  BARREL, GROUNDS, OIL_PACES, TAP, blockName, blockWorth, cleanCost, drillWorth, energyCo, expected, fieldPlan, groupMoney, layerCost, layerWeeks, nextOdds, oilNow, placeOf, sizeRange, studyCost,
  type Block, type GameState, type OilPace,
} from "@b2b/engine";
import { useApp } from "../store";
import { PlaceFrame } from "../components/PlaceFrame";
import { Toggle } from "../components/ShopCards";
import { EnergyMap } from "../ui/EnergyMap";
import { DrillArt, type DrillView } from "../ui/DrillArt";
import { LineChart } from "../ui/LineChart";
import { Bar, Empty, Facts, Glance, Head, Item, Picks, Setting, SureButton, Works, goodBad, plural, signed, usdShort } from "./parts";
import "../css/energy.css";

/** Millions of barrels, in words of one breath. */
export const barrels = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1)}B` : `${m >= 10 ? Math.round(m) : m.toFixed(1)}M`);
export const pct = (x: number) => `${Math.round(x * 100)}%`;
/** Ten small boxes: how many of ten holes like this one have oil. */
export const Odds = ({ x }: { x: number }) => { const n = Math.max(1, Math.round(x * 10)); return <div className="en-odds" role="img" aria-label={`${pct(x)} chance`}>{Array.from({ length: 10 }, (_, i) => <i key={i} className={i < n ? "on" : ""} />)}</div>; };
/** What the picture of a place shows now. */
export const drillView = (b: Block): DrillView => ({ ground: b.ground, layer: b.layer, going: b.state === "drilling", ...(b.size ? { oil: (b.left ?? b.size) / b.size } : {}), rig: b.state === "offer" || b.state === "mine" || b.state === "study" ? "none" : b.state === "building" ? "works" : b.state === "pumping" ? "pump" : b.state === "empty" ? "rust" : "drill" });
/** A drill that is worth it, a bet, or money down the hole. */
export function betWord(s: GameState, b: Block): [text: string, tone: string] {
  const at = (t: GameState) => drillWorth(t, b) / Math.max(1, layerCost(b, b.layer)), x = at(s);
  return x > 0.5 ? ["A good bet", "pos"] : x > 0 ? ["A fair bet", "warn-text"] : at({ ...s, oil: { price: 1.2, past: [] } }) > 0 ? ["Not at this price", "warn-text"] : ["A bad bet", "neg"];
}

/** One place: the right to drill, the hole, and the field when there is oil. */
export function BlockPlace({ id }: { id: string }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), a = game.energy, b = a?.blocks.find((x) => x.id === id), back = () => open({ kind: "energy", tab: "oil" });
  if (!a || !b || !energyCo(game)) return <PlaceFrame title="Oil" icon="oil" hero={<EnergyMap game={game} />} onBack={() => open({ kind: "energy" })}><Empty icon="drill" title="This place is not yours any more">It was dry, empty or sold.</Empty><button className="btn block" onClick={back}>Your other places</button></PlaceFrame>;
  const p = placeOf(b), g = GROUNDS[b.ground], money = groupMoney(game), name = blockName(b), [lo, hi] = sizeRange(b);
  return (
    <PlaceFrame title={name} subtitle={`${g.name}, ${p.where}${b.share < 1 ? ". Half is yours" : ""}`} icon={b.size ? "oil" : "drill"} onBack={back} hero={<DrillArt {...drillView(b)} />}>
      {(b.state === "offer" || b.state === "mine" || b.state === "study") && <Glance tone="gold" items={[{ label: "Chance of oil", value: pct(b.odds), sub: b.study ? `after a ${b.study} study` : "the experts say" }, { label: "If there is oil", value: hi >= 1000 ? `${(lo / 1000).toFixed(1)}–${(hi / 1000).toFixed(1)}` : `${Math.round(lo)}–${Math.round(hi)}`, sub: hi >= 1000 ? "billion barrels" : "million barrels" }, { label: b.state === "offer" ? "The right to drill" : "You paid", value: usdShort(b.state === "offer" ? b.price : b.spent), sub: b.state === "offer" ? `${plural(b.until - game.week, "week")} left` : "so far" }]} />}
      {b.state === "offer" && <section className="stack"><div className="card"><Head icon="drill" tone="gold">Out of ten places like this</Head><Odds x={b.odds} /><p className="small muted">{Math.max(1, Math.round(b.odds * 10))} have oil in one of three layers. The others are dry, all the way down. {g.text}.</p></div>
        <Costs b={b} /><button className="btn primary block" disabled={b.price > money} onClick={() => act({ type: "buyBlock", id })}>Buy the right to drill, {usdShort(b.price)}{b.price > money && <span className="btn-sub">You have {usdShort(money)}</span>}</button></section>}
      {b.state === "mine" && <Ready b={b} />}
      {b.state === "study" && <Busy word="The earth is being measured" b={b} text="Trucks drive in straight lines and listen to the ground. Then you know the chance better." />}
      {b.state === "drilling" && <Busy word={`Drilling to ${g.layers[b.layer]!.toLocaleString("en-US")} metres`} b={b} text="Day and night. When the drill is there you hear it at once." />}
      {b.state === "look" && <Deeper b={b} />}
      {b.state === "found" && <Build b={b} />}
      {b.state === "building" && <><Glance tone="gold" items={[{ label: "Oil", value: barrels(b.size! * b.share), sub: "barrels for you" }, { label: "It costs", value: usdShort(b.paid), sub: `${OIL_PACES[b.pace!].label.toLowerCase()} platform` }, { label: "First oil in", value: b.until - game.week, sub: "weeks" }]} /><Busy word="The platform is being built" b={b} text="You pump at the price of the day it is ready, not of today." /><Sell b={b} /></>}
      {b.state === "pumping" && <Pumping b={b} />}
      {b.state === "empty" && <section className="stack"><Glance tone="gold" items={[{ label: "It brought", value: signed(b.total ?? 0), tone: goodBad(b.total ?? 0), sub: "in all" }, { label: "The platform cost", value: usdShort(b.paid) }]} />
        <div className="card"><Head icon="warning" tone="gold" end={<small className="muted">{plural(b.until - game.week, "week")}</small>}>Nothing left but steel</Head><p className="small">Say nothing, and it is cleaned up.</p>
          <button className="btn primary block" disabled={cleanCost(b) > money} onClick={() => act({ type: "cleanField", id })}>Clean it up, {usdShort(cleanCost(b))}<span className="btn-sub">People like you a little more</span></button>
          <SureButton className="btn block" yes="Yes, leave it to rust" onYes={() => act({ type: "cleanField", id, leave: true })}>Leave it there</SureButton><p className="tiny muted">A judge finds it more than half of the time, and that costs twice as much. People don't forget it.</p></div></section>}
    </PlaceFrame>
  );
}
const Busy = ({ word, b, text }: { word: string; b: Block; text: string }) => { const game = useApp((s) => s.game)!; return <section className="stack"><div className="card"><Works word={word} weeksLeft={Math.max(1, b.until - game.week)} /><p className="small muted">{text}</p></div></section>; };

function Costs({ b }: { b: Block }) {
  const game = useApp((s) => s.game)!, f = fieldPlan(game, { ...b, share: b.share }, expected(b, 0));
  return <div className="card"><Head icon="money" tone="green">What it takes</Head><Facts rows={[["The first layer", `${usdShort(layerCost(b, 0))}, ${plural(layerWeeks(b, 0), "week")}`], ["Each layer deeper", `${usdShort(layerCost(b, 1))} to ${usdShort(layerCost(b, 2))}`], ["A platform on a usual find", usdShort(f.cost)], ["That brings about", `${usdShort(f.week)} a week`, "pos"], ["For about", plural(Math.round(f.years), "year")], ["Kept by the country", pct(GROUNDS[b.ground].state)]]} /></div>;
}
/** Everything you may do before the first hole. */
function Ready({ b }: { b: Block }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), [half, setHalf] = useState(false), money = groupMoney(game), share = half ? 0.5 : 1, cost = layerCost(b, 0, share), [word, tone] = betWord(game, b), study = studyCost(b);
  return (
    <section className="stack">
      <div className="card"><Head icon="drill" tone="gold" end={<b className={tone}>{word}</b>}>Out of ten places like this</Head><Odds x={b.odds} />
        {b.study ? <p className="small">The study looks <b className={b.study === "good" ? "pos" : "neg"}>{b.study}</b>. It is right four times out of five when there is oil.</p>
          : <button className="btn block" disabled={study > money} onClick={() => act({ type: "studyBlock", id: b.id })}>Study the ground first, {usdShort(study)}<span className="btn-sub">3 weeks, and you know the chance better</span></button>}
      </div>
      <Costs b={{ ...b, share }} />
      <div className="card lines"><Setting icon="handshake" title="A partner for half" sub="They pay half of everything, and get half of the oil"><Toggle on={half} onChange={setHalf} /></Setting></div>
      <button className="btn primary block" disabled={cost > money} onClick={() => act({ type: "drill", id: b.id, ...(half ? { partner: true } : {}) })}>Start to drill, {usdShort(cost)}<span className="btn-sub">{pct(nextOdds(b))} chance in the first layer, {plural(layerWeeks(b, 0), "week")}</span></button>
      <SureButton className="btn ghost block" yes={`Yes, ${usdShort(b.spent)} is gone`} onYes={() => act({ type: "stopDrill", id: b.id })}>Give this place back</SureButton>
    </section>
  );
}
/** The drill found nothing: go on, or stop? */
export function DeeperChoice({ b, onPick }: { b: Block; onPick?: () => void }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), cost = layerCost(b, b.layer), money = groupMoney(game), odds = nextOdds(b);
  return <div className="en-two"><button className="btn primary" disabled={cost > money} onClick={() => { act({ type: "drill", id: b.id }); onPick?.(); }}>Deeper, {usdShort(cost)}<span className="btn-sub">{pct(odds)} chance, {plural(layerWeeks(b, b.layer), "week")}</span></button><SureButton className="btn" yes="Yes, stop" onYes={() => { act({ type: "stopDrill", id: b.id }); onPick?.(); }}>Stop here<span className="btn-sub">{usdShort(b.spent)} is gone</span></SureButton></div>;
}
function Deeper({ b }: { b: Block }) {
  const game = useApp((s) => s.game)!, [word, tone] = betWord(game, b);
  return (
    <section className="stack">
      <Glance tone="gold" items={[{ label: "The next layer", value: pct(nextOdds(b)), sub: "chance of oil" }, { label: "Further down", value: pct(b.odds), sub: "in all" }, { label: "In the hole", value: usdShort(b.spent), sub: "so far" }]} />
      <div className="card"><Head icon="drill" tone="gold" end={<small className="muted">{plural(b.until - game.week, "week")} to choose</small>}>Nothing yet at {GROUNDS[b.ground].layers[b.layer - 1]!.toLocaleString("en-US")} metres</Head>
        <p>{b.mud === "good" ? "But the mud smells of oil." : "Only stone, and the stone looks dry."} <b className={tone}>{word}.</b></p>
        <p className="small muted">What lies deeper is larger: about {barrels(expected(b, b.layer) * b.share)} barrels.</p><DeeperChoice b={b} /></div>
    </section>
  );
}
function Build({ b }: { b: Block }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), [pace, setPace] = useState<OilPace>("normal"), plans = (Object.keys(OIL_PACES) as OilPace[]).map((id) => ({ id, ...fieldPlan(game, b, b.size!, id) })), p = plans.find((x) => x.id === pace)!, money = groupMoney(game), now = fieldPlan(game, b, b.size!, pace, oilNow(game)), low = fieldPlan(game, b, b.size!, pace, 0.75);
  return (
    <section className="stack">
      <Glance tone="gold" items={[{ label: "Oil!", value: barrels(b.size! * b.share), tone: "pos", sub: "barrels for you" }, { label: "It cost", value: usdShort(b.spent), sub: "to find it" }, { label: "A barrel is", value: `$${Math.round(oilNow(game) * BARREL)}`, sub: "today" }]} />
      <div className="card"><Head icon="crane" tone="gold">How big do you build?</Head>
        <Picks<OilPace> value={pace} onPick={setPace} options={plans.map((x) => ({ id: x.id, label: OIL_PACES[x.id].label, sub: `${plural(Math.round(x.years), "year")} of oil` }))} />
        <Facts rows={[["It costs", usdShort(p.cost)], ["At the price of today", `${signed(now.week)} a week`, goodBad(now.week)], ["When oil gets cheap", `${signed(low.week)} a week`, goodBad(low.week)], ["All the oil brings, about", usdShort(p.total)], ["So you make, about", signed(p.total - p.cost), goodBad(p.total - p.cost)], ["Ready in", plural(p.weeks, "week")], ["Paid back", p.back ? `after ${(p.back / 52).toFixed(1).replace(".0", "")} years` : "never", p.back ? undefined : "neg"]]} />
        <button className="btn primary block" disabled={p.cost > money} onClick={() => act({ type: "buildField", id: b.id, pace })}>Build it, {usdShort(p.cost)}{p.cost > money && <span className="btn-sub">You have {usdShort(money)}</span>}</button>
        <p className="tiny muted">A large one empties the field sooner: more a week, and you need the price of oil to be good in those years.</p></div>
      <Sell b={b} />
    </section>
  );
}
function Sell({ b }: { b: Block }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), w = blockWorth(game, b);
  return w > 0 ? <div className="card lines">{b.state === "found" && b.share === 1 && <Item icon="handshake" tone="muted" title="Sell half of it" sub="A partner also pays half of what you build"><SureButton yes={`Yes, for ${usdShort(w / 2)}`} onYes={() => act({ type: "shareFind", id: b.id })}>{usdShort(w / 2)}</SureButton></Item>}<Item icon="tag" tone="muted" title={b.state === "found" ? "Sell the find" : "Sell it"} sub="Another oil company takes it over"><SureButton yes={`Yes, for ${usdShort(w)}`} onYes={() => act({ type: "sellBlock", id: b.id })}>{usdShort(w)}</SureButton></Item></div> : null;
}
function Pumping({ b }: { b: Block }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), h = b.history ?? [], left = b.left! / b.size!, day = (b.last?.barrels ?? 0) / 7, shut = b.shut !== undefined && b.shut > game.week;
  return (
    <section className="stack">
      <Glance tone="gold" items={[{ label: "Profit", value: signed(b.last?.profit ?? 0), tone: goodBad(b.last?.profit ?? 0), sub: "a week, before wear" }, { label: "Comes up", value: b.rest || shut ? "Nothing" : `${Math.round(day / 1000)}K`, sub: "barrels a day" }, { label: "So far", value: signed(b.total ?? 0), tone: goodBad(b.total ?? 0), sub: `it cost ${usdShort(b.paid)}` }]} />
      {shut && <div className="card"><Works word="Repairs" weeksLeft={b.shut! - game.week} /></div>}
      <div className="card"><Head icon="oil" tone="gold">What is left</Head><Bar label={`${barrels(b.left! * b.share)} barrels`} value={left} word={pct(left)} tone={left > 0.4 ? "pos" : left > 0.18 ? "warn-text" : "neg"} color="#5b4a3a" /><p className="tiny muted">Below half, less comes up every week.</p>
        {h.length > 6 && <LineChart height={110} series={[{ name: "Profit a week", color: "var(--gold, #b0812c)", points: h.map((x) => [x.week, x.profit / 100] as const) }]} format={(v) => usdShort(v * 100)} label={(x) => (x >= game.week - 1 ? "last week" : `${game.week - x} weeks ago`)} from={0} />}</div>
      <div className="card lines"><Setting icon="pause" title="Wait for a better price" sub={b.rest ? "The oil stays in the ground. The platform costs a little" : `You sell it years later: only pays below about $${TAP.shut} a barrel`}><Toggle on={!!b.rest} onChange={(rest) => act({ type: "restField", id: b.id, rest })} /></Setting></div>
      <Sell b={b} />
    </section>
  );
}
