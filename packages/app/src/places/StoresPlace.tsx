import { weekToDate } from "@b2b/engine";
import { BadTimes } from "./BadTimes";
import { Shelves, emptyShelves } from "./Shelves";
import { useMemo, useState } from "react";
import {
  allStores, contestedBy, depotsWeek, fullText, rivals, CHAIN_KINDS, CHAIN_KIND_IDS, CHAIN_PRICES, CHAIN_REFIT_WEEKS, CHAIN_TAX, CITIES, EXTRAS, GOOD_YEARS, MOST_AT_ONCE, OPEN_WEEKS, START_NEED, STORES_MIN_VALUE, bossBuilds, bossKitty, bossPlan, buyingPower, chainAsk, chainForecast, chainRefitCost, chainWorth, chains, groupMoney, labelFor, labels, likedGoal, myChains, openCost, openGain, ownCoffeeKg, ownMarket, planOf, PLANS, rivalTakes, roomForMore, storeMoment,
  priceCare, roomFor, storeBosses, storeCo, storesBlocked, storesValue, valuation, wiseOpen, FIND_WEEKS, JOBS, aJob, type Boss, type ChainKind, type ChainPrice, type CityId, type StoreChain,
} from "@b2b/engine";
import { useApp } from "../store";
import { PlaceFrame } from "../components/PlaceFrame";
import { ExtrasCard, GoingOn, PlanCard, RivalBar, StoreQuestion } from "./ChainExtras";
import { Convert, LabelPlace, OwnCard } from "./LabelPlace";
import { Beyond, RegionsTab } from "./RegionPlace";
import { SaleCard, SoldNote } from "../components/BidsCard";
import { Stepper, Toggle } from "../components/ShopCards";
import { pct } from "../lib/format";
import { LineChart } from "../ui/LineChart";
import type { Tone } from "../ui/Icon";
import { Alerts, Bar, Empty, Facts, Glance, Head, Item, Person, Picks, Seg, Setting, StartCompany, SureButton, Tabs, Works, goodBad, plural, usdShort, yearsBack, type Alert } from "./parts";

export const CHAIN_LOOK: Record<ChainKind, { icon: string; tone: Tone }> = { food: { icon: "cart", tone: "green" }, beauty: { icon: "flask", tone: "rose" }, home: { icon: "sofa", tone: "blue" } };
const likes = (x: number) => (x >= 0.75 ? ["Love it", "pos"] : x >= 0.58 ? ["Like it", "pos"] : x >= 0.42 ? ["It's all right", "warn-text"] : ["Not really", "neg"]) as [string, string];
const years = (cost: number, week: number) => (week > 0 ? cost / (week * 52) : Infinity);
type STab = "mine" | "regions" | "buy" | "boss";

/** The seat of your chains: what you have, what you can take over, and who runs it. */
export function StoresPlace({ start, city }: { start?: "regions"; city?: CityId }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), [tab, setTab] = useState<STab>(start ?? "mine");
  const e = storeCo(game), everything = myChains(game), list = everything.filter((c) => !c.label), own = labels(game), G = game.storeGroup;
  if (!e || !G) {
    const value = valuation(game).equity;
    return (
      <PlaceFrame title="Stores" subtitle="Start your own chain, or take one over" icon="cart"><SoldNote kind="stores" />
        <StartCompany icon="cart" tone="rose" headline="Think up your own store, and make it big" why={storesBlocked(game, value)} need={START_NEED.stores} suffix="Stores"
          promises={[["brush", "Your name on the front", "You choose the look, the shelves and the prices, and shoppers say what they think"], ["suit", "A Brand CEO makes it big", "One city after the other, as fast as you want"], ["cart", "Or take over a chain", "Three in every city, and you can turn them into your own"]]}
          needs={[{ label: "Worth of your company", have: value, want: STORES_MIN_VALUE, show: usdShort }]}
          hint="A first store costs about $1M to $9M. A whole chain costs $30M or more." onStart={(name) => act({ type: "foundStores", name })} />
      </PlaceFrame>
    );
  }
  const last = everything.reduce((a, c) => { const k = c.history.at(-1); return k ? { sales: a.sales + k.sales, profit: a.profit + k.profit } : a; }, { sales: 0, profit: -depotsWeek(game) }), stuck = fullText(game), go = (c: StoreChain) => open({ kind: "chain", chainId: c.id });
  const shabby = list.filter((c) => c.look < 0.5 && !c.refit).sort((a, b) => a.look - b.look)[0], loss = list.find((c) => (c.history.at(-1)?.profit ?? 0) < 0);
  const plain = roomForMore(game).filter((c) => !c.services?.length).sort((a, b) => b.stores - a.stores), pressed = list.filter((c) => rivalTakes(game, c) > 0.1).sort((a, b) => rivalTakes(game, b) - rivalTakes(game, a))[0];
  const alerts: (Alert | false)[] = [
    !!stuck && { icon: "truck", tone: "teal", title: stuck, sub: "They can grow on in the rest of the country", go: () => setTab("regions") },
    !!loss && { icon: "trend_down", tone: "neg", title: `${loss.name} loses money`, sub: CITIES[loss.city].name, go: () => go(loss) },
    list.length > 0 && !G.boss && { icon: "suit", tone: "blue", title: "Nobody runs the chains you took over", sub: "A Retail Director makes people like them more", go: () => setTab("boss") },
    !!pressed && { icon: "swords", tone: "rose", title: `${pressed.rival!.name} takes ${pct(rivalTakes(game, pressed))} of your shoppers`, sub: `${pressed.name}, ${CITIES[pressed.city].name}: something extra or happier shoppers help`, go: () => go(pressed) },
    plain.length > 0 && { icon: "spark", tone: "violet", title: plain.length === 1 ? `${plain[0]!.name} offers nothing extra yet` : `${plain.length} chains offer nothing extra yet`, sub: "Home delivery, a loyalty card: your choice", go: () => go(plain[0]!) },
    !!shabby && !bossBuilds(game) && { icon: "brush", tone: "gold", title: `${shabby.name} looks old`, sub: `New stores for ${usdShort(chainRefitCost(shabby))}`, go: () => go(shabby) },
  ];
  return (
    <PlaceFrame title={e.name} subtitle={everything.length ? `${plural(own.length + list.length, "chain")}, ${plural(everything.reduce((a, c) => a + allStores(c), 0), "store")}` : "No chains yet"} icon="cart">
      <Glance tone="rose" items={[{ label: "Worth", value: usdShort(storesValue(game)), sub: "in your group" }, { label: "Profit last week", value: usdShort(last.profit), tone: goodBad(last.profit), sub: `of ${usdShort(last.sales)} sales` }, { label: "Supplies", value: `-${(buyingPower(game) * 100).toFixed(1)}%`, sub: "for buying big" }]} />
      <BadTimes parts={[["food", "Food"], ["home", "Home"], ["beauty", "Beauty"]]} />
      <Shelves />
      <StoreQuestion />
      <Tabs value={tab} onPick={setTab} options={[["mine", "Yours", own.length + list.length], ["regions", "Regions", Object.keys(G.regions ?? {}).length || "new"], ["buy", "Take over", chains(game).filter((c) => c.since === undefined && game.cities.includes(c.city)).length], ["boss", "Director", G.boss ? G.boss.name.split(" ")[0] : "nobody"]]} />
      {tab === "mine" && <section className="stack">
        {own.map((l) => <OwnCard key={l.id} l={l} />)}
        {own.length < CHAIN_KIND_IDS.length && <div className={`card lines ${own.length ? "" : "highlight"}`}><Item icon="brush" tone="rose" title={own.length ? "Start another chain of your own" : "Start your own chain"} sub={own.length ? `You can still do ${CHAIN_KIND_IDS.filter((k) => !labelFor(game, k)).map((k) => (k === "food" ? "food" : k)).join(" and ")}` : "Think up a store, open the first one, and let a Brand CEO make it big"} onClick={() => open({ kind: "newLabel" })} /></div>}
        {own.length > 0 && list.length > 0 && <h3>Taken over</h3>}
        {list.length ? <div className="card lines">{[...list].sort((a, b) => (b.history.at(-1)?.profit ?? 0) - (a.history.at(-1)?.profit ?? 0)).map((c) => { const k = c.history.at(-1); return (
          <Item key={c.id} {...CHAIN_LOOK[c.kind]} title={c.name} onClick={() => go(c)} sub={<>{CITIES[c.city].name} · {plural(allStores(c), "store")}{(c.refit || c.opening || c.adding) && <Works word={c.refit ? "New look" : c.opening ? plural(c.opening.stores, "new store") : "Something extra"} weeksLeft={(c.refit ?? c.opening ?? c.adding)!.weeksLeft} />}</>}
            right={k ? <span className={goodBad(k.profit)}>{usdShort(k.profit)}</span> : "New"} note={k ? "a week" : "this week"} />); })}</div>
          : <div className="card lines"><Item icon="cart" tone="green" title="Or take over a chain" sub="Dear, but big at once. You can turn it into your own later" onClick={() => setTab("buy")} /></div>}
        <Alerts list={alerts} />
        <SaleCard kind="stores" />
      </section>}
      {tab === "regions" && <RegionsTab start={city} />}
      {tab === "buy" && <ToTakeOver />}
      {tab === "boss" && <section className="stack">
        <BossCard boss={G.boss} job={JOBS.stores} does={["Sets the prices for every city", "Builds your own brand", "Keeps the stores fresh and opens more where it pays"]} choices={storeBosses(game)} onHire={(id) => act({ type: "hireStoreBoss", bossId: id })} onFire={() => act({ type: "fireStoreBoss" })} />
        {G.boss && <PlanCard />}
        {G.boss && <div className="card"><Head icon="wallet" tone="gold" end={<small className="muted">{usdShort(bossKitty(game))} ready</small>}>Money to build with</Head>
          <Plan />
          <Setting title="What the stores earn" sub={G.purse === "profit" ? "Goes into new stores" : "Goes to your group"}><Seg<"y" | "n"> value={G.purse === "profit" ? "y" : "n"} onPick={(v) => act({ type: "setStorePurse", purse: v === "y" ? "profit" : "none" })} options={[["y", "Yes"], ["n", "No"]]} /></Setting>
          <small className="muted">And every week from your group</small>
          <Picks<number> cols={3} value={G.extra ?? 0} onPick={(extra) => act({ type: "setStorePurse", purse: G.purse, extra })} options={EXTRAS.map((x) => ({ id: x, label: x ? usdShort(x) : "Nothing" }))} />
          <p className="tiny muted">{bossBuilds(game) ? `${PLANS[planOf(game)].batch ? `Only stores that pay themselves back in ${PLANS[planOf(game)].years} years.` : "No new stores now: this year is for earning."} The money stays on your balance until a store is built, and nothing is borrowed.` : "You start every new look and every new store yourself."}</p></div>}
      </section>}
    </PlaceFrame>
  );
}

/** The one who runs a company for you, or three who would like to. */
export function BossCard({ boss, job, does, choices, onHire, onFire }: { boss?: Boss | null; job: string; does: string[]; choices: Boss[]; onHire: (id: string) => void; onFire: () => void }) {
  const [look, setLook] = useState(false);
  return (
    <>
      {boss && <div className="card"><Person name={boss.name} role="suit" skill={boss.skill} sub={job} pay={boss.salaryWeek} />
        <div className="row"><button className="btn small ghost" onClick={() => setLook(!look)}>{look ? "Never mind" : "Find someone better"}</button><SureButton yes={`Yes, pay ${usdShort(boss.salaryWeek * 8)}`} onYes={onFire}>Let go</SureButton></div></div>}
      {(!boss || look) && <div className="card"><Head icon="suit" tone="blue">{boss ? "Who else wants the job" : `Hire ${aJob(job)}`}</Head>
        {!boss && <p className="small muted">{does.join(". ")}.</p>}
        {choices.map((b) => <Person key={b.id} name={b.name} role="suit" skill={b.skill} pay={b.salaryWeek} sub={`${usdShort(b.salaryWeek * FIND_WEEKS)} to find one`}><button className="btn small primary" onClick={() => { setLook(false); onHire(b.id); }}>Hire</button></Person>)}
        <p className="tiny muted">Others come by every few weeks. The more your company is worth, the better they are.</p></div>}
    </>
  );
}

function ToTakeOver() {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), city: CityId = useApp((s) => s.viewCity) ?? game.startCity, [where, setWhere] = useState<"here" | "all">("all"), [kind, setKind] = useState<ChainKind | "every">("every"), money = groupMoney(game);
  const all = useMemo(() => chains(game).filter((c) => c.since === undefined && game.cities.includes(c.city)).map((c) => { const f = chainForecast(game, c); return { c, f, ask: chainAsk(game, c), back: years(f.total + f.fix, f.later) }; }).sort((a, b) => a.back - b.back), [game]);
  const list = all.filter((x) => (where === "all" || x.c.city === city) && (kind === "every" || x.c.kind === kind)), wants = list.filter((x) => x.c.eager !== undefined), rest = list.filter((x) => x.c.eager === undefined);
  const row = ({ c, f, ask, back }: (typeof all)[number]) => <Item key={c.id} {...CHAIN_LOOK[c.kind]} title={c.name} sub={`${CITIES[c.city].name} · ${usdShort(f.later)} a week`} right={<span className={ask > money ? "muted" : ""}>{usdShort(ask)}</span>} note={yearsBack(back)} noteTone={back < 6.5 ? "pos" : "muted"} onClick={() => open({ kind: "chain", chainId: c.id })} />;
  return (
    <section className="stack">
      <Picks<ChainKind | "every"> value={kind} onPick={setKind} options={[{ id: "every", label: "All", icon: "map" }, ...CHAIN_KIND_IDS.map((k) => ({ id: k, label: k === "food" ? "Food" : k === "beauty" ? "Beauty" : "Home", ...CHAIN_LOOK[k] }))]} />
      {game.cities.length > 1 && <Seg<"here" | "all"> value={where} onPick={setWhere} options={[["all", "All your cities"], ["here", CITIES[city].name]]} />}
      {kind !== "every" && <p className="small muted">{CHAIN_KINDS[kind].text}.</p>}
      {wants.length > 0 && <><h3>Owners who want to sell</h3><div className="card lines">{wants.map(row)}</div></>}
      {rest.length > 0 && <><h3>Only for a higher price</h3><div className="card lines">{rest.map(row)}</div></>}
      {!list.length && <Empty icon="cart" title="Nothing left to take over here" />}
      <p className="tiny muted">What they earn a week is after tax, once a good Retail Director has run them for a while.</p>
    </section>
  );
}

/** One chain: to take over, or yours to steer. */
/** New stores for a chain you took over: you choose how many, and see what they bring and how full the city gets. */
/** What the boss is saving for, or doing now. */
function Plan({ c }: { c?: StoreChain }) {
  const game = useApp((s) => s.game)!, p = bossPlan(game, c);
  if (!p) return null;
  return (
    <div className="st-plan">
      <p className={`small ${p.tone === "pos" ? "pos" : p.tone === "warn" ? "warn-text" : "muted"}`}>{p.text}.</p>
      {!!p.need && <><div className="st-room" role="img" aria-label={`${usdShort(p.have!)} of ${usdShort(p.need)}`}><i style={{ width: `${Math.min(1, p.have! / p.need) * 100}%` }} /></div><small className="muted">{usdShort(Math.min(p.have!, p.need))} of {usdShort(p.need)}</small></>}
    </div>
  );
}

/** Who opens new stores here: the boss from the profit, or you. You can always build one yourself. */
function Growing({ c }: { c: StoreChain }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), G = game.storeGroup!, on = bossBuilds(game), [self, setSelf] = useState(false);
  if (!G.boss) return <OpenMore c={c} />;
  return (
    <>
      <div className="st-more">
        <Item icon="suit" tone="blue" title={`${G.boss.name.split(" ")[0]} opens new stores`} sub={on ? "From what your stores earn" : "Now you decide about every new store"}><Toggle on={on} onChange={(v) => act({ type: "setStorePurse", purse: v ? "profit" : "none", extra: v ? G.extra : 0 })} /></Item>
        {on && <Plan c={c} />}
        {on && !c.opening && <button className="btn small ghost" onClick={() => setSelf(!self)}>{self ? "Never mind" : "Build more yourself"}</button>}
      </div>
      {(!on || self || !!c.opening) && <OpenMore c={c} />}
    </>
  );
}

function OpenMore({ c }: { c: StoreChain }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), { best, most } = roomFor(c), left = Math.min(MOST_AT_ONCE, most - c.stores), wise = wiseOpen(game, c), [pick, setPick] = useState<number>();
  if (c.opening) return <Item icon="crane" tone="blue" title={plural(c.opening.stores, "new store")} sub={<Works word="Being built" weeksLeft={c.opening.weeksLeft} />} />;
  if (left < 1) return <Item icon="crane" tone="blue" title="Open more stores" sub="No room left in this city" />;
  const n = Math.min(left, pick ?? Math.max(1, wise)), cost = openCost(c, n), gain = openGain(game, c, n), back = years(cost, gain), poor = cost > groupMoney(game), tone = back <= GOOD_YEARS ? "pos" : back <= 7 ? "warn-text" : "neg", over = c.stores + n - best;
  return (
    <div className="st-more">
      <Item icon="crane" tone="blue" title={`Open ${plural(n, "more store", "more stores")}`} sub={<>{usdShort(cost)}, {OPEN_WEEKS} weeks</>}><button className="btn small" disabled={poor} onClick={() => act({ type: "openStores", chainId: c.id, n })}>{poor ? "Too little money" : "Build"}</button></Item>
      <div className="st-count"><span className={tone}><b>{gain > 0 ? `+${usdShort(gain)} a week` : "Brings nothing"}</b><small>{gain > 0 ? yearsBack(back) : "the city has enough"}</small></span><Stepper value={n} step={1} min={1} max={left} onChange={setPick} /></div>
      <div className="st-room" role="img" aria-label={`${c.stores} stores now, ${n} new, the city is full at ${best}`}><i style={{ width: `${(Math.min(c.stores, most) / most) * 100}%` }} /><i className={over > 0 ? "new over" : "new"} style={{ width: `${(n / most) * 100}%` }} /><u style={{ left: `${(best / most) * 100}%` }} /></div>
      <p className="tiny muted">{over > 0 ? `${CITIES[c.city].name} is full at ${plural(best, "store")}. After that they take shoppers from each other.` : over === 0 ? `Then ${CITIES[c.city].name} is full.` : `${CITIES[c.city].name} is full at ${plural(best, "store")}.`} The profit is what we expect in a year.</p>
    </div>
  );
}

export function ChainPlace({ chainId }: { chainId: string }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), c = game.chains?.[chainId], e = storeCo(game), back = () => open({ kind: "stores" });
  if (!c) return <PlaceFrame title="Stores" onBack={back}><Empty icon="cart" title="Not found" /></PlaceFrame>;
  if (c.label) return <LabelPlace labelId={c.label} city={c.city} />;
  const K = CHAIN_KINDS[c.kind], look = CHAIN_LOOK[c.kind], room = roomFor(c), [word, tone] = likes(c.liked), money = groupMoney(game), f = chainForecast(game, c), sub = `${K.label} in ${CITIES[c.city].name}`;
  const bars = <><Bar label="Liked here" value={c.liked} word={word} tone={tone} /><Bar label="The stores" value={c.look} word={c.look > 0.8 ? "New" : c.look > 0.6 ? "Fine" : c.look > 0.45 ? "Tired" : "Old"} tone={c.look > 0.6 ? "pos" : c.look > 0.45 ? "warn-text" : "neg"} /><Bar label="Own brand" value={c.ownBrand / 0.5} word={pct(c.ownBrand)} /></>;
  if (c.since === undefined) {
    const short = f.total - money, away = !game.cities.includes(c.city), ask = chainAsk(game, c), bidder = contestedBy(game, c.id);
    return (
      <PlaceFrame title={c.name} subtitle={sub} icon={look.icon} onBack={back}
        footer={!e ? <button className="btn ghost" onClick={back}>Start a store company first</button> : away ? <button className="btn ghost" onClick={() => open({ kind: "agency" })}>Open a café in {CITIES[c.city].name} first</button>
          : bidder ? <button className="btn primary" onClick={() => open({ kind: "rivals" })}>Bid against {bidder.name}</button>
          : short > 0 ? <button className="btn ghost" onClick={() => open({ kind: "bank" })}>You are {usdShort(short)} short<span className="btn-sub">Borrow at the bank first</span></button>
          : <button className="btn primary" onClick={() => act({ type: "buyChain", chainId: c.id })}>Take over for {usdShort(f.total)}<span className="btn-sub">All {c.stores} stores, with {Math.round(CHAIN_TAX * 100)}% costs, paid by {e.name}</span></button>}>
        <Glance tone={look.tone} items={[{ label: "Price", value: usdShort(ask), sub: c.mogul ? <span className="neg">belongs to {rivals(game).find((m) => m.id === c.mogul)?.name ?? "a rival"}</span> : c.eager !== undefined ? <span className="pos">wants to sell</span> : "not looking to sell" }, { label: "Earns a week", value: usdShort(f.today), tone: goodBad(f.today), sub: "after tax" }, { label: "Stores", value: c.stores, sub: `room for ${room.most}` }]} />
        <section className="stack">
          <div className="card"><Head icon="chart" tone="green">What it brings</Head>
            <div className="facts">
              <div className="fact"><small>Today</small><b className={goodBad(f.today)}>{usdShort(f.today)}</b><small>a week</small></div>
              <div className="fact"><small>In good hands</small><b className={goodBad(f.later)}>{usdShort(f.later)}</b><small>a week</small></div>
              <div className="fact"><small>Then it is</small><b>{Number.isFinite(years(f.total + f.fix, f.later)) ? plural(Math.max(1, Math.round(years(f.total + f.fix, f.later))), "year") : "never"}</b><small>to earn back</small></div>
            </div>
            <p className="tiny muted">In good hands: a good Retail Director, fresh stores ({usdShort(f.fix)}) and an own brand, against the rival that every chain gets. That takes a year or more.</p></div>
          <div className="card"><Head icon="heart" tone="rose">How it is doing</Head>{bars}</div>
          <div className="card"><Facts rows={[["What you keep of $1 of sales", `${Math.round(K.gross * 100)} cents, before costs`], ["In bad times", K.economy < 0.5 ? "hardly notices" : K.economy < 1.2 ? "sells a little less" : "sells clearly less"], ["Shoppers here look at prices", priceCare(game, c) > 1.15 ? "a lot" : priceCare(game, c) > 0.75 ? "a bit" : "hardly"], c.kind === "food" && ["Your own coffee", "best shelf, for free", "pos"]]} /></div>
        </section>
      </PlaceFrame>
    );
  }
  const k = c.history.at(-1), fix = chainRefitCost(c), G = game.storeGroup!, goal = likedGoal(game, c), worth = chainWorth(game, c), auto = !!G.boss;
  return (
    <PlaceFrame title={c.name} subtitle={sub} icon={look.icon} onBack={back}>
      <Glance tone={look.tone} items={[{ label: "Profit last week", value: k ? usdShort(k.profit) : "new", tone: k ? goodBad(k.profit) : "", sub: k ? `${pct(k.profit / Math.max(1, k.sales))} of sales` : "first week to come" }, { label: "Sales", value: k ? usdShort(k.sales) : "–", sub: "last week" }, { label: "Stores", value: c.stores, sub: c.opening ? `${c.opening.stores} more in ${c.opening.weeksLeft} wk` : `room for ${room.most}` }]} />
      {storeMoment(game)?.chainId === c.id && <StoreQuestion />}
      {c.kind === "food" && <Alerts list={[emptyShelves(game)]} />}
      <section className="stack">
        <div className="card"><Head icon="heart" tone="rose">How it is doing</Head>{bars}<RivalBar c={c} /><GoingOn c={c} />
          <p className="tiny muted">{Math.abs(goal - c.liked) < 0.03 ? "This is where it stays with these choices." : goal > c.liked ? "People like it more every week." : "People like it less every week: look at prices, the own brand and how the stores look."}</p></div>
        <ExtrasCard c={c} />
        <div className="card"><Head icon="tag" tone="gold" end={auto ? <small className="muted">{G.boss!.name} decides</small> : undefined}>Prices</Head>
          <Picks<ChainPrice> value={c.price} onPick={(price) => act({ type: "setChain", chainId: c.id, price })} options={(Object.keys(CHAIN_PRICES) as ChainPrice[]).map((id) => ({ id, label: CHAIN_PRICES[id].label, sub: id === "sharp" ? "more people" : id === "dear" ? "more a sale" : "in between", off: auto }))} />
          <p className="tiny muted">{priceCare(game, c) > 1.15 ? "Shoppers here look at prices a lot." : priceCare(game, c) > 0.75 ? "Shoppers here look at prices a bit." : "Shoppers here hardly look at prices."}</p></div>
        {!auto && <div className="card"><Head icon="star" tone="violet">Your own brand</Head>
          <Seg<number> value={Math.round(c.goal * 10) / 10} onPick={(goal) => act({ type: "setChain", chainId: c.id, goal })} options={[[0, "None"], [0.2, "20%"], [0.3, "30%"], [0.5, "50%"]]} />
          <p className="tiny muted">Earns more on every sale. Above 30% people miss their usual brands.</p></div>}
        <div className="card lines">
          <Item icon="brush" tone="gold" title={c.refit ? "Getting a new look" : "Make the stores new"} sub={c.refit ? <Works word="Builders at work" weeksLeft={c.refit.weeksLeft} /> : `${usdShort(fix)}, ${CHAIN_REFIT_WEEKS} weeks`}>{!c.refit && <button className="btn small" disabled={fix > money || c.look > 0.93} onClick={() => act({ type: "refitChain", chainId: c.id })}>{c.look > 0.93 ? "Still new" : fix > money ? "Too little money" : "Do it"}</button>}</Item>
          <Growing c={c} />
          <Beyond c={c} />
          {labelFor(game, c.kind) && <Convert l={labelFor(game, c.kind)!} c={c} />}
          {c.kind === "food" && !!game.supply.roastery && <Item icon="cup" tone="accent" title="Your coffee on the best shelf" sub={game.supply.shelves?.[c.city] ? `${Math.round(ownCoffeeKg(game, c)).toLocaleString("en-US")} kg a week from your roastery: more when these stores sell more` : ownMarket(game, c.city) ? "Free for you: put it there on the Supply page" : "Not there yet: put it on the shelves on the Supply page"} onClick={() => open({ kind: "office", dept: "supply" })} />}
        </div>
        {c.history.length > 3 && <div className="card"><Head icon="up" tone="green">Profit a week</Head><LineChart height={120} from={0} series={[{ name: "Profit", color: "var(--teal)", points: c.history.map((h) => [h.week, h.profit] as const) }]} format={usdShort} label={(x) => weekToDate(Math.round(x))} /></div>}
        <div className="card lines"><Item icon="money" tone="muted" title="Sell this chain" sub={`A buyer pays about ${usdShort(worth)}; you put in ${usdShort(c.paid ?? 0)}`}><SureButton yes="Yes, sell it" onYes={() => { if (act({ type: "sellChain", chainId: c.id })) back(); }}>Sell</SureButton></Item></div>
      </section>
    </PlaceFrame>
  );
}
