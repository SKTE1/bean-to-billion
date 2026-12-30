import { useState } from "react";
import {
  CRISES, CRISES_FROM, CRISIS_KINDS, CRISIS_PLANS, PLAN_WEEKS, SPREAD_COST, SPREAD_WEEKS, STUCK, STUCK_SPREAD, cheapNow, crisisMoment, crisisName, crisisRows, dialMood, groupMoney, guessEnd, ifItHits, planWeek, skyNow, stuckIn, valuation, weekToDate,
  type Crisis, type CrisisKind, type CrisisPlan, type Entity, type GameState,
} from "@b2b/engine";
import { useApp, type Place } from "../store";
import { ChoiceCard } from "../components/ChoiceCard";
import { EconomyFelt, OilFelt } from "./WorldFelt";
import { Toggle } from "../components/ShopCards";
import { PlaceFrame } from "../components/PlaceFrame";
import { Icon, IconTile } from "../ui/Icon";
import { LineChart } from "../ui/LineChart";
import { SkyArt } from "../ui/SkyArt";
import { Facts, Glance, Head, Item, NeedsCard, Setting, plural, usdShort } from "./parts";
import "../css/world.css";

export const pct = (x: number) => `${Math.round(Math.abs(x) * 100)}%`;
const DIAL: Record<CrisisKind, string> = { freeze: "Shoppers", oil: "Oil", banks: "Banks", ai: "AI orders", home: "Health" };
const WORD = { quiet: "Quiet", watch: "Clouds", storm: "Storm", crisis: "Now" } as const;
const GO: Record<(typeof CRISES)[CrisisKind]["ready"][number]["go"], Place | "money"> = { bank: { kind: "bank" }, air: { kind: "air", tab: "company" }, energy: { kind: "energy" }, property: { kind: "property" }, exchange: { kind: "exchange" }, aiSales: { kind: "ai" }, money: "money" };
const CHEAP = {
  hotels: { icon: "hotel", tone: "rose", name: "Hotels", many: "for sale", go: { kind: "hotels" } }, property: { icon: "building", tone: "blue", name: "Buildings", many: "for sale", go: { kind: "property" } },
  stores: { icon: "cart", tone: "green", name: "Store chains", many: "in the world", go: { kind: "stores" } }, sports: { icon: "trophy", tone: "gold", name: "Clubs", many: "in the world", go: { kind: "sports" } },
  shares: { icon: "exchange", tone: "violet", name: "Shares", many: "companies", go: { kind: "exchange" } },
} as const;

/** The weather of the world: what hangs in the air, or how you get through what fell out of it. */
export function WorldPlace() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), C = game.crises, c = C?.now, sky = skyNow(game), w = c ? c.kind : sky ? (sky.mood as "quiet" | "watch" | "storm") : "quiet", ask = crisisMoment(game);
  return (
    <PlaceFrame title={c ? CRISES[c.kind].name : "The world"} subtitle={c ? CRISES[c.kind].line : { quiet: "Nothing in the air", watch: "Clouds over there", storm: "Something is coming, or not" }[w as "quiet"]} icon="world" hero={<SkyArt w={w} label={c ? CRISES[c.kind].line : "The street, today"} />}>
      <section className="stack">
        {!C && <NeedsCard title="From when on" needs={[{ label: "Worth of your company", have: valuation(game).equity, want: CRISES_FROM, show: usdShort }]}>Small companies have their own troubles. Whoever is bigger also feels what happens to everybody.</NeedsCard>}
        {c && <Now game={game} c={c} />}
        {ask && <ChoiceCard ask={ask} until={ask.until} foot="Say nothing, and somebody does the cautious thing." onPick={(pick) => act({ type: "answerCrisis", pick })} />}
        {c && <div className="card"><Head icon="compass" tone="blue" end={c.planWeek + PLAN_WEEKS > game.week && <small className="muted">fixed for {plural(c.planWeek + PLAN_WEEKS - game.week, "week")}</small>}>How you get through</Head><Plans /></div>}
        {c && <CheapCard />}
        {C && !c && <Ahead game={game} />}
        <OilFelt game={game} />
        <EconomyFelt game={game} />
        {C && C.past.length > 0 && <div className="card lines"><Head icon="clock" tone="muted">Before</Head>{[...C.past].reverse().slice(0, 4).map((p) => <Item key={p.id} icon={CRISES[p.kind].icon} tone="muted" title={CRISES[p.kind].name} sub={`${weekToDate(p.week)}, ${plural(p.weeks, "week")}`} right={<span className="wd-lost"><b className="neg">−{usdShort(p.missed)}</b></span>} />)}</div>}
      </section>
    </PlaceFrame>
  );
}

function Now({ game, c }: { game: GameState; c: Crisis }) {
  const rows = crisisRows(game, c), now = c.line.at(-1) ?? 0, stuck = stuckIn(c), [a, b] = guessEnd(game, c), week = game.week - c.week;
  return <>
    <div className="card"><Glance tone="rose" items={[{ label: "Sales now", value: `${now < c.before.sales ? "−" : "+"}${pct(now / Math.max(1, c.before.sales) - 1)}`, tone: now < c.before.sales ? "neg" : "pos", sub: `${usdShort(now)} a week` }, stuck > 0 ? { label: "Locked in a bank", value: usdShort(stuck), tone: "neg", sub: "you get it back" } : { label: "Never came in", value: usdShort(c.missed), tone: "neg", sub: "since it started" }, { label: "Week", value: week, sub: a === b ? `ends around week ${a - c.week}` : `ends in ${Math.max(1, a - game.week)} to ${b - game.week}, they say` }]} />
      <LineChart height={128} from={0} format={(v) => usdShort(v * 100)} label={(x) => (x === 0 ? "it starts" : x < 0 ? `${-x} weeks before` : `week ${x}`)} series={[{ name: "Sales a week", color: "var(--accent)", points: c.line.map((v, i) => [i - c.start, v / 100]) }]} /></div>
    <div className="card"><Head icon="chart" tone="rose" end={<small className="muted">sales, next to before</small>}>Who feels it</Head><Hits rows={rows.slice(0, 7).map((r) => ({ e: r.e, part: r.now / r.was }))} /></div>
  </>;
}
/** Company by company: the blue part is still there. */
export function Hits({ rows }: { rows: { e: Entity; part: number }[] }) {
  return <div className="wd-hit">{rows.map(({ e, part }) => <div key={e.id} className={part > 1.005 ? "up" : ""}><span>{e.name}</span><b className={part < 0.995 ? "neg" : part > 1.005 ? "pos" : "muted"}>{Math.abs(part - 1) < 0.005 ? "the same" : `${part < 1 ? "−" : "+"}${pct(part - 1)}`}</b><i><u style={{ width: `${Math.min(100, (part > 1 ? 1 / part : part) * 100)}%` }} /></i></div>)}</div>;
}

export const SHORT: Partial<Record<NonNullable<Entity["sector"]>, string>> = { ai: "AI lab", stores: "Stores", sports: "Clubs", air: "Airline", energy: "Energy", mega: "Big works", industry: "Factories", property: "Property", hotels: "Hotels", dining: "Restaurants" };
const PLANS: CrisisPlan[] = ["hold", "save", "push"];
const LATER = (x: number) => (x ? `${x > 0 ? "+" : "−"}${pct(x)} customers the year after` : "");
/** Three ways to live through it. `worst`: the money at the worst moment, for the day it starts. */
export function Plans({ worst, onPick }: { worst?: number; onPick?: (p: CrisisPlan) => void }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), c = game.crises!.now!, wait = !onPick && c.planWeek + PLAN_WEEKS > game.week;
  return <div className="wd-plan">{PLANS.map((id) => { const P = CRISIS_PLANS[id], money = worst === undefined ? Math.round(planWeek(game, id) * Math.max(0.3, c.depth)) : Math.round(worst * P.money), on = !onPick && c.plan === id;
    return <button key={id} className={on ? "on" : ""} aria-pressed={onPick ? undefined : on} disabled={wait} onClick={() => (onPick ? onPick(id) : on ? undefined : act({ type: "crisisPlan", plan: id }))}><Icon name={P.icon} size={28} /><span><b>{P.label}</b><small>{onPick ? "" : `${P.sub}. `}{[P.now ? `${P.now > 0 ? "+" : "−"}${pct(P.now)} customers now` : "", LATER(P.after)].filter(Boolean).join(", ")}</small></span><strong className={money > 0 ? "pos" : money < 0 ? "neg" : "muted"}>{money ? `${money > 0 ? "+" : "−"}${usdShort(Math.abs(money))}` : "Free"}{money !== 0 && <small className="muted"><br />a week</small>}</strong></button>; })}</div>;
}

/** Somebody always has to sell: what is cheap now, with a red ticket on it. */
function CheapCard() {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), list = cheapNow(game);
  if (!list.length) return null;
  return <div className="card"><Head icon="tag" tone="rose" end={<small className="muted">{usdShort(groupMoney(game))} to spend</small>}>Cheap now</Head><div className="wd-cheap">{list.map((x) => { const X = CHEAP[x.id]; return <button key={x.id} onClick={() => open(X.go)}><IconTile name={X.icon} tone={X.tone} /><span><b>{X.name}</b><br /><small>{x.count} {X.many}</small></span><span className="wd-off">−{pct(x.off)}</span></button>; })}</div>
    <p className="tiny muted">Yours are worth less too for as long as it lasts. Keep them, and the price comes back.</p></div>;
}

/** While it is quiet: five things to watch, and what each of them would do to you. */
function Ahead({ game }: { game: GameState }) {
  const act = useApp((s) => s.act), open = useApp((s) => s.open), setSheet = useApp((s) => s.setSheet), C = game.crises!, [sel, pick] = useState<CrisisKind>(skyNow(game)!.kind), D = CRISES[sel], x = ifItHits(game, sel), mood = dialMood(C.dials[sel]), cash = groupMoney(game), has = { ...GO, air: game.air ? GO.air : null, energy: GO.energy, aiSales: game.ai ? GO.aiSales : null, property: game.property ? GO.property : null };
  return <>
    <div className="card"><div className="wd-dials" role="tablist">{CRISIS_KINDS.map((k) => { const m = dialMood(C.dials[k]); return <button key={k} role="tab" aria-selected={k === sel} className={k === sel ? "on" : ""} onClick={() => pick(k)}><span className={`wd-dial ${m}`} style={{ "--v": C.dials[k] } as React.CSSProperties}><Icon name={CRISES[k].icon} size={23} /></span><b>{DIAL[k]}</b><small className={m}>{WORD[m]}</small></button>; })}</div></div>
    <div className="card"><Head icon={D.icon} tone={mood === "storm" ? "rose" : mood === "watch" ? "gold" : "teal"}>What {crisisName(sel)} would do</Head>
      <div className="wd-two"><span><small>Now</small><b>{usdShort(x.now)}</b></span><Icon name="next" size={20} /><span><small>At its worst</small><b className={x.then < x.now ? "neg" : "pos"}>{usdShort(x.then)}</b></span></div><p className="small muted center">what all your companies keep in a week</p>
      <Hits rows={x.rows.slice(0, 5)} />
      <Facts rows={[["Your cash", usdShort(cash)], x.weeks !== null ? ["It lasts", plural(x.weeks, "week"), x.weeks < 40 ? "neg" : ""] : null, sel === "banks" && ["Would be locked away", usdShort(Math.round(cash * (C.spread !== undefined && game.week - C.spread >= SPREAD_WEEKS ? STUCK_SPREAD : STUCK))), "neg"]]} />
      {mood === "storm" && <p className="small muted">It can still blow over. That happens about one time in three.</p>}</div>
    <div className="card lines"><Head icon="shield" tone="green">Be ready</Head>
      {sel === "banks" && <Setting icon="safe" title="Your money in eleven banks" sub={`Locks away much less in a crash. ${usdShort(Math.round(cash * SPREAD_COST))} a week${C.spread !== undefined && game.week - C.spread < SPREAD_WEEKS ? `. Ready in ${plural(SPREAD_WEEKS - (game.week - C.spread), "week")}` : ""}`}><Toggle on={C.spread !== undefined} onChange={(on) => act({ type: "spreadCash", on })}/></Setting>}
      {D.ready.map((r) => { const go = has[r.go]; return go && <Item key={r.title} icon={r.icon} tone="green" title={r.title} sub={r.sub} onClick={() => (go === "money" ? setSheet({ kind: "money" }) : open(go))} />; })}</div>
  </>;
}
