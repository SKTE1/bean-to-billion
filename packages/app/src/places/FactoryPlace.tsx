import { useState } from "react";
import {
  CITIES, CITY_WORKS, PRODUCTS, PRODUCT_IDS, buildBankBlocked, buildPay, calm, factoryIn, factoryOut, factoryPlan, factorySpeed, factoryWorth, groupMoney, haltText, industryBlocked, industryMoment, makesFull, orderLate, ownNeed, valuation, worldNeeds,
  type CityId, type Factory, type FactoryPlan, type ProductId,
} from "@b2b/engine";
import { useApp } from "../store";
import { ChoiceCard } from "../components/ChoiceCard";
import { PlaceFrame } from "../components/PlaceFrame";
import { FactoryArt, PRODUCT_LOOK } from "../ui/FactoryArt";
import { Icon } from "../ui/Icon";
import { PayPlan, SitePay } from "./BuildPay";
import { fitWord, pc } from "./IndustryPlace";
import { OwnLine, WaitNote } from "./OwnParts";
import { Alerts, Bar, Facts, Glance, Head, Picks, SureButton, Works, goodBad, plural, signed, usdShort } from "./parts";
import "../css/industry.css";

/** What stands and what comes next to it, nothing more: a size you can't choose yet would only look like a locked button. */
function Sizes({ product, level, busy, next }: { product: ProductId; level: number; busy?: number; next?: number }) {
  const come = busy ?? next, card = (x: number) => {
    const state = x === busy ? "site" : x <= level ? "on" : "plan", S = PRODUCTS[product].sizes[x - 1]!;
    return <div className={`${state} ${x === next ? "next" : ""}`}><FactoryArt product={product} size={x as 1 | 2 | 3} state={state} /><b>{S.name}</b>{(level > 0 || x === busy) && <small>{x === busy ? "being built" : x === level ? "you have this" : "the next step"}</small>}</div>;
  };
  return <div className={`in-sizes ${level && come ? "two" : ""}`}>{level > 0 && card(level)}{level > 0 && come && <Icon name="next" size={18} />}{come && card(come)}</div>;
}
/** The factory of one city, or the field where one can stand. The map above shows it. */
export function FactoryPlace({ city, product }: { city: CityId; product?: ProductId }) {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), f = factoryIn(game, city), C = CITIES[city], back = () => open({ kind: "industry" });
  if (f) return <Mine f={f} back={back} />;
  return <PlaceFrame title={`A factory in ${C.name}`} subtitle={CITY_WORKS[city].why} icon="factory" onBack={back}><New city={city} start={product} /></PlaceFrame>;
}
function New({ city, start }: { city: CityId; start?: ProductId }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), [p, setP] = useState<ProductId>(() => start ?? [...PRODUCT_IDS].sort((x, y) => factoryPlan(game, city, y)!.back - factoryPlan(game, city, x)!.back)[0]!), plan = factoryPlan(game, city, p)!, P = PRODUCTS[p];
  const why = industryBlocked(game, valuation(game).equity) ?? (game.cities.includes(city) ? null : `First open ${CITIES[city].name}.`);
  return (
    <section className="stack">
      <Picks<ProductId> value={p} onPick={setP} options={PRODUCT_IDS.map((x) => { const [w, t] = fitWord(CITY_WORKS[city].fit[x]); return { id: x, label: PRODUCT_LOOK[x].short, sub: w === "Not the best place" ? "Not great" : w.replace(" here", ""), subTone: t, ...PRODUCT_LOOK[x] }; })} />
      <Order city={city} p={p} plan={plan} label={`Build a ${P.one.toLowerCase()}`.replace("a steel and cement works", "steel and cement works")} why={why} onGo={(bank) => act({ type: "buildFactory", city, product: p, bank })} />
    </section>
  );
}
/** Who takes what it would make more, and why it earns or loses: the one thing a price of today does not tell. */
function Extra({ p, plan }: { p: ProductId; plan: FactoryPlan }) {
  const game = useApp((s) => s.game)!, part = plan.world > 0 ? plan.worldFor / plan.world : 1, need = game.industry?.use[p] === "all" ? 0 : ownNeed(game, p), makes = makesFull(game, p), low = part < 0.93, x = game.industry?.prices[p].x ?? 1, scarce = makes > 0 && x > 1.12, world = worldNeeds(calm(game), p);
  return (
    <div className="in-extra">
      <h4>Who takes {makes > 0 ? "the extra" : "it"}</h4>
      <div className="in-flow"><div className="in-bar" aria-hidden>{plan.mine > 0 && <i className="own" style={{ flexGrow: plan.mine }} />}{plan.world > 0 && <i className="sold" style={{ flexGrow: plan.world }} />}</div>
        <div className="in-key"><span className={plan.mine > 0 ? "" : "none"}><i className="own" />Your companies<b>{plan.mine > 0 ? usdShort(plan.mine) : "–"}</b></span><span className={plan.world > 0 ? "" : "none"}><i className="sold" />The world<b className={low ? "neg" : ""}>{plan.world > 0 ? usdShort(plan.world) : "–"}</b>{low && <small className="neg">pays {pc(Math.max(0, part))} of the price</small>}</span></div></div>
      {makes > 0 && <p className="small muted">{plan.mine >= plan.more * 0.97 ? <>They used about {usdShort(need)} a week last year, and you make {usdShort(makes)}. What you lack, they buy elsewhere.</>
        : low ? <>You make {usdShort(makes)} a week already. {need > 1_000_000_00 ? <>Your companies use {usdShort(need)} and the</> : "The"} world wants {usdShort(world)}. More than that only sells cheaper.</>
        : <>The world still wants more {PRODUCTS[p].name.toLowerCase()} than you make.</>}{scarce ? ` It is scarce now (+${pc(x - 1)}), but that passes in some months, so it does not count here.` : ""}</p>}
    </div>
  );
}
/** What the next size costs, brings and asks, with the button. */
function Order({ city, p, f, plan, label, why, onGo }: { city: CityId; p: ProductId; f?: Factory; plan: FactoryPlan; label: string; why?: string | null; onGo: (bank: boolean) => void }) {
  const game = useApp((s) => s.game)!, [wants, setBank] = useState(false), P = PRODUCTS[p], money = groupMoney(game), bank = wants && !buildBankBlocked(game, buildPay(game, city, plan.cost, plan.weeks, true).later), pay = buildPay(game, city, plan.cost, plan.weeks, bank), fit = CITY_WORKS[city].fit[p];
  return (
    <>
      <div className="card"><Sizes product={p} level={f?.level ?? 0} next={plan.to} />
        <Facts rows={[[f ? "Makes more" : "Makes", <>{usdShort(plan.more)} a week{Math.abs(fit - 1) > 0.015 && <span className={fitWord(fit)[1]}> ({fit > 1 ? "+" : "−"}{Math.round(Math.abs(fit - 1) * 100)}% here)</span>}</>], ["Costs", usdShort(plan.cost)], ["Ready in", plural(plan.weeks, "week")], [<b key="e">Earns</b>, <>{signed(plan.week)} a week{plan.week > 0 && <small className="muted"> · {(plan.back * 100).toFixed(0)}% a year</small>}</>, goodBad(plan.week)]]} />
        <Extra p={p} plan={plan} />
        <p className="small muted">All amounts are for an ordinary week. {f ? "It goes on working while they build." : `For: ${P.for[0]!.toLowerCase()}${P.for.slice(1)}. The rest goes to the world.`}</p></div>
      <OwnLine deal={plan.own} />
      <PayPlan city={city} total={plan.cost} weeks={plan.weeks} bank={bank} onBank={setBank} open="Once it runs" />
      <button className="btn primary block" disabled={!!why || money < pay.first} onClick={() => onGo(bank)}>{label}<span className="btn-sub">{why ?? (money < pay.first ? `You need ${usdShort(pay.first)} to start, you have ${usdShort(money)}` : `${usdShort(pay.first)} now, ready in ${plural(plan.weeks, "week")}`)}</span></button>
    </>
  );
}
const moodWord = (x: number): [string, string] => (x > 0.76 ? ["They like it here", "pos"] : x > 0.6 ? ["All right", ""] : x > 0.42 ? ["They grumble", "warn-text"] : ["Angry", "neg"]);
function Mine({ f, back }: { f: Factory; back: () => void }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), [grow, setGrow] = useState(false), a = game.industry!, P = PRODUCTS[f.product], C = CITIES[f.city], halt = haltText(game, f), speed = factorySpeed(game, f), plan = factoryPlan(game, f.city, f.product, f), worth = factoryWorth(game, f), q = a.ask?.id === f.id ? industryMoment(game) : null, w = f.works, [mw, mt] = moodWord(f.mood), left = Math.round((w?.weeksLeft ?? 0)), late = a.orders.some((o) => o.product === f.product && orderLate(game, o) > 0);
  return (
    <PlaceFrame title={P.one} subtitle={`${C.name}${f.level ? `, ${P.sizes[f.level - 1]!.name.toLowerCase()}` : ", being built"}`} icon="factory" onBack={back}>
      <Glance tone={PRODUCT_LOOK[f.product].tone} items={f.level ? [{ label: "Makes", value: usdShort(f.last?.made ?? 0), tone: speed < 1 ? "neg" : "", sub: speed === 0 ? "stands still" : speed < 1 ? "half speed" : "a week" }, { label: "Costs", value: usdShort(f.last?.cost ?? 0), sub: "a week" }, { label: "Full speed", value: usdShort(factoryOut(f, f.level)), sub: "a week" }] : [{ label: "Ready in", value: plural(left, "week"), sub: w?.paused ? "builders stopped" : "under construction" }, { label: "Will make", value: usdShort(factoryOut(f, 1)), sub: "a week" }]} />
      <section className="stack">
        {q && <ChoiceCard ask={q} until={q.until} who={a.boss?.name} onPick={(pick) => act({ type: "answerIndustry", pick })} />}
        <Alerts list={[halt ? { icon: "warning", tone: "neg", title: "It stands still", sub: halt } : speed === 0.5 ? { icon: "clock", tone: "gold", title: "Half speed", sub: `For ${plural(f.slow! - game.week, "more week")}` } : false, late && { icon: "box", tone: "gold", title: "An order will be late", sub: "See what you promised", go: () => open({ kind: "industry", tab: "orders" }) }]} />
        {w && <><WaitNote id={`${f.id}.${w.to}`} /><div className="card"><Sizes product={f.product} level={f.level} busy={w.to} /><Works word={f.level ? "It grows" : "Being built"} weeksLeft={left} paused={w.paused} /></div></>}
        {(w || f.costs.length > 0) && f.costs.map((_, i) => <SitePay key={i} siteId={`${f.id}.${i + 1}`} open="it runs" until="it runs" {...(i || f.costs.length > 1 ? { named: P.sizes[i]!.name } : {})} />)}
        {f.level > 0 && <div className="card"><Head icon="team" tone="blue" end={<b className={mt}>{mw}</b>}>The people</Head><Bar label="Mood" value={f.mood} word={`${Math.round(f.mood * 100)}%`} tone={mt} color={f.mood > 0.6 ? "var(--pos)" : f.mood > 0.42 ? "var(--caramel)" : "var(--neg)"} />
          <p className="small muted">{f.robots ? "Robots do the heavy work here, so nobody strikes." : f.mood < 0.72 ? "Unhappy people strike sooner." : "Happy people don't strike."}{f.plus ? ` Their ideas make ${Math.round(f.plus * 100)}% more from the same halls.` : ""}</p></div>}
        {plan && !w && f.level > 0 && (grow ? <Order city={f.city} p={f.product} f={f} plan={plan} label={`Build ${P.sizes[plan.to - 1]!.name.toLowerCase()}`} onGo={(bank) => { if (act({ type: "growFactory", id: f.id, bank })) setGrow(false); }} />
          : <div className="card"><Sizes product={f.product} level={f.level} next={plan.to} /><button className="btn primary block" onClick={() => setGrow(true)}>Make it bigger<span className="btn-sub">{usdShort(plan.cost)}, {signed(plan.week)} a week</span></button></div>)}
        {!plan && !w && <div className="card"><Sizes product={f.product} level={f.level} /><p className="small muted">It has the largest size there is.</p></div>}
        {f.level > 0 && !w && <div className="card"><Head icon="tag" tone="muted" end={<b>{usdShort(worth)}</b>}>A buyer would pay</Head><p className="small muted">What your companies still expect from it then comes from somebody else, for the full price.</p><div className="row"><SureButton yes={`Yes, sell for ${usdShort(worth)}`} onYes={() => { if (act({ type: "sellFactory", id: f.id })) back(); }}>Sell this factory</SureButton></div></div>}
      </section>
    </PlaceFrame>
  );
}
