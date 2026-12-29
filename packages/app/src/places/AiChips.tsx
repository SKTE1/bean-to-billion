import { useEffect, useRef, useState, type ReactNode } from "react";
import { hqCity } from "@b2b/engine";
import {
  MOST_RENTED, CHIPS, CHIP_AIMS, CHIP_LOAN_YEARS, CHIP_MARGIN, CHIP_PART, CITIES, DC_SIZES, GPU_RENT_WEEK, NEARBY, NEARBY_LEAST, NEARBY_PART, POWER, REGION, REGIONS, RUNS, SUBLET_WEEK, DESIGN_IDEAS, DESIGN_WEEKS,
  appChips, awayQuote, bestModel, buildBankBlocked, buildPay, campus, campuses, chiefRents, chipBudget, chipChoice, chipCount, chipDesignCost, chipIn, chipNeed, chipSales, chipShop, chipsOn, datacenterUse, datacenterWeeks, dealGpus, designAhead, designBlocked, designNow, gridFull, groupMoney, hallCost, hallDeal, idleChips, kindMark, nearby, newHallPrice, nextKind, oldHalls, ownChip, ownGpus, parkName, parkPlan, servingGpus, siteDebts, siteLoan, spareHalls, sparePay, sublets, subletChips, swapQuote, totalGpus, trainingGpus, weekToDate, workOf,
  type Campus, type ChipAim, type ChipKind, type CityId, type Decision,
} from "@b2b/engine";
import { OwnLine, WaitNote } from "./OwnParts";
import { useApp } from "../store";
import { Stepper, Toggle } from "../components/ShopCards";
import { usd0 } from "../lib/format";
import { Icon, IconTile } from "../ui/Icon";
import { PayPlan, SitePay } from "./BuildPay";
import { By, Facts, Head, Item, Picks, Seg, Setting, plural, usdShort } from "./parts";

const n = (x: number) => x.toLocaleString("en-US"), x1 = (v: number) => (Math.round(v * 10) / 10).toString();
const short = (x: number) => (x >= 1e6 ? `${x1(x / 1e6)}M` : x >= 10_000 ? `${Math.round(x / 1000)}k` : n(x));
const Dot = ({ kind }: { kind: ChipKind }) => <i className="ch-dot" style={{ background: kind.color }} />;
/** What power costs, in one to three coins of colour and a word. */
const power = (city: CityId) => { const p = POWER[city].price; return p <= 0.8 ? { word: "Cheap power", tone: "pos" } : p >= 1.12 ? { word: "Dear power", tone: "neg" } : { word: "Normal power", tone: "muted" }; };

/** The chips of the lab: what they do, which kinds there are, and one campus for every city. */
export function Chips({ toPeople }: { toPeople: () => void }) {
  const game = useApp((s) => s.game)!, [page, setPage] = useState<CityId | "design" | null>(null), [all, setAll] = useState(false), at = useRef(0), box = () => document.querySelector(".place-scroll");
  const open = (p: CityId | "design") => { at.current = box()?.scrollTop ?? 0; setPage(p); requestAnimationFrame(() => box()?.scrollTo({ top: 0 })); };
  const back = () => { setPage(null); requestAnimationFrame(() => box()?.scrollTo({ top: at.current })); };
  if (page === "design") return <Design back={back} />;
  if (page) return <CampusPage key={page} city={page} back={back} />;
  const list = campuses(game), free = game.cities.filter((c) => !list.some((x) => x.city === c)).sort((x, y) => Number(near(REGION[y])) - Number(near(REGION[x])) || POWER[x].price - POWER[y].price);
  function near(r: (typeof REGIONS)[number]) { return !nearby(game.ai!, true).includes(r); }
  return (
    <section className="stack">
      <AtWork toPeople={toPeople} />
      <Shop toDesign={() => open("design")} />
      {list.length > 0 && <div className="card"><Head icon="server" tone="blue">Your datacenters</Head>
        <div className="ch-list">{list.map((c) => <button key={c.city} onClick={() => open(c.city)}><CampusLine c={c} /></button>)}</div></div>}
      {free.length > 0 && <div className="card"><Head icon="crane" tone="gold">{list.length ? "A new city" : "Your first datacenter"}</Head>
        <Nearby />
        <div className="ch-list">{(all ? free : free.slice(0, 4)).map((c) => <button key={c} onClick={() => open(c)}><span className="ch-top"><b>{CITIES[c].name}</b><small className={power(c).tone}><Icon name="bolt" size={13} />{power(c).word}</small><Icon name="next" size={16} className="chev" /></span><small className="muted">Room for {short(POWER[c].room)} chips{near(REGION[c]) && <span className="pos"> · {Math.round(NEARBY * 100)}% more customers</span>}</small></button>)}</div>
        {free.length > 4 && <button className="wr-fold" aria-expanded={all} onClick={() => setAll(!all)}><span>{all ? "Show fewer" : `${free.length - 4} more`}</span><Icon name={all ? "minus" : "plus"} size={17} /></button>}</div>}
    </section>
  );
}

/** What the chips do now, and who divides them. */
function AtWork({ toPeople }: { toPeople: () => void }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), a = game.ai!, sc = a.scientist, rents = chiefRents(a), first = sc?.name.split(" ")[0], out = subletChips(game), idle = idleChips(game) - out, tg = trainingGpus(a);
  const parts = ([["Customers", servingGpus(a) - idle - out, "var(--green)"], ["Training", tg, "var(--violet)"], ["Your app", appChips(a), "var(--rose)"], ["Contracts", dealGpus(a) - appChips(a), "var(--gold)"], ["Rented out", out, "var(--blue)"], ["Nothing to do", idle, "#a79c93"]] as [string, number, string][]).filter((p) => p[1] >= 100), sum = Math.max(1, parts.reduce((x, p) => x + p[1], 0)), all = totalGpus(a), real = (x: number) => chipCount(a, x), spare = out + idle;
  return (
    <div className="card"><Head icon="chip" tone="violet" end={rents && sc ? <By>{sc.name}</By> : undefined}>{idle ? `${short(real(all - idle))} of ${short(real(all))}` : short(real(all))} chips at work</Head>
      <div className="sharebar">{parts.map(([t, v, c]) => <i key={t} style={{ width: `${(v / sum) * 100}%`, background: c }} />)}</div>
      <div className="share-legend small">{parts.map(([t, v, c]) => <span key={t}><i style={{ background: c }} />{t} {short(real(v))}</span>)}</div>
      {spare > all / 2 && bestModel(game) && <p className="small muted">You need {short(real(all - spare))} of them now. The rest only brings a little rent, so building more makes no sense yet.</p>}
      {rents ? a.gpusRented > 0 && <Facts rows={[["Rented", `${n(a.gpusRented)} for ${usdShort(a.gpusRented * GPU_RENT_WEEK)} a week`], !!a.lastChips && ["Last change", `${a.lastChips.to > a.lastChips.from ? "+" : "−"}${n(Math.abs(a.lastChips.to - a.lastChips.from))}, ${weekToDate(a.lastChips.week)}`], ["May spend", `${usdShort(chipBudget(game, a))} a week, ${Math.round(CHIP_PART * 100)}% of the sales`]]} /> : <>
        <ChipAdvice />
        <Setting title="Rented chips" sub={`${usd0(GPU_RENT_WEEK)} each, ${usdShort(a.gpusRented * GPU_RENT_WEEK)} a week together`}><Stepper value={a.gpusRented} min={0} max={100_000} step={a.gpusRented >= 5000 ? 1000 : 500} format={n} onChange={(gpusRented) => act({ type: "setAi", patch: { gpusRented } })} /></Setting>
        <Setting title="Used for training" sub="While a model trains; the rest serves customers"><Stepper value={Math.round(a.trainShare * 100)} min={0} max={100} step={10} format={(v) => `${v}%`} onChange={(v) => act({ type: "setAi", patch: { trainShare: v / 100 } })} /></Setting></>}
      {sc ? <Setting icon="crown" title={`${first} runs the chips`} sub={rents ? "Rents what is missing. Switch off to do it yourself" : "Rents and divides them for you"}><Toggle on={rents} onChange={(chiefChips) => act({ type: "setAi", patch: { chiefChips } })} /></Setting>
        : <button className="btn small ghost" onClick={toPeople}>Let a Chief Scientist do this</button>}
      {ownGpus(a) > 0 && <Setting icon="handshake" title="Rent out what stands idle" sub={out ? `${short(real(out))} chips bring ${usdShort(sparePay(out, SUBLET_WEEK))} a week, until you need them` : `Up to ${usd0((SUBLET_WEEK * all) / Math.max(1, real(all)))} a chip a week, until you need them`}><Toggle on={sublets(a)} onChange={(sublet) => act({ type: "setAi", patch: { sublet } })} /></Setting>}
    </div>
  );
}
/** Do you need more chips? One answer, with the button that does it. */
function ChipAdvice() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), a = game.ai!, c = chipNeed(game), m = bestModel(game);
  const rent = (more: number) => act({ type: "setAi", patch: { gpusRented: a.gpusRented + more, ...(a.training ? { trainShare: c.training / Math.max(1, c.have + more - c.contracts) } : {}) } });
  const faster = a.training ? Math.ceil((a.training.gpuWeeks - a.training.done) / Math.max(1, c.have - c.contracts)) : 0;
  if (c.advice === "train") return <Item icon="flask" tone="gold" title={`${n(chipCount(a, c.chips))} chips do nothing yet`} sub={`Without a model there are no customers. Train with all of them: ready in ${plural(faster, "week")}`}><button className="mini" onClick={() => act({ type: "setAi", patch: { trainShare: 1 } })}>Do it</button></Item>;
  if (c.advice === "more") return <Item icon="door" tone="gold" title="Customers are waiting" sub={`${n(c.chips)} more chips bring ${usdShort(c.gain)} a week, after rent`}><button className="mini" onClick={() => rent(c.chips)}>Rent</button></Item>;
  if (c.advice === "less") return <Item icon="server" tone="muted" title={`${n(c.chips)} chips have nothing to do`} sub={`Giving them back saves ${usdShort(c.gain)} a week`}><button className="mini" onClick={() => rent(-c.chips)}>Give back</button></Item>;
  return <Item icon="check" tone="green" title={m ? "You have enough chips" : a.training ? "All chips are training" : "First train a model"} sub={m ? "No customer has to wait" : a.training ? "More chips only make it go faster" : "Then customers come, and chips earn money"} />;
}

/** The kinds of chips as a row that lights up over the years, and the chip you design yourself. */
function Shop({ toDesign }: { toDesign: () => void }) {
  const game = useApp((s) => s.game)!, a = game.ai!, shop = chipShop(game), next = nextKind(game), own = ownChip(a), busy = designNow(a), no = designBlocked(game), now = CHIPS[shop.gen]!;
  return (
    <div className="card"><Head icon="box" tone="gold">Chips you can buy</Head>
      <div className="ch-row">{CHIPS.map((k, i) => <div key={k.name} className={i === shop.gen ? "on" : i > shop.gen ? "off" : ""}><Chip kind={k} locked={i > shop.gen} /><b>{k.name}</b><small>{i ? `${k.speed}×` : "first"}</small></div>)}</div>
      <p className="small">{shop.gen ? <>One <b>{now.name}</b> chip does the work of {now.speed} Copper chips, for the same power.</> : <>Everybody starts with <b>Copper</b>. Faster kinds follow every few years.</>}{next && (next.sure ? <> <b>{next.kind.name}</b> comes in {plural(next.weeks, "week")}: {x1(next.kind.speed / now.speed)} times as fast again.</> : <> Nobody knows yet when {next.kind.name} comes.</>)}</p>
      {own || busy || ownGpus(a) >= 10_000 ? <Item pic={own ? <Chip kind={own} /> : <IconTile name="flask" tone="violet" />} title={busy ? `${busy.name}, your own chip` : own ? own.name : "A chip of your own"}
        sub={busy ? `Being designed: ${plural(busy.works?.weeksLeft ?? 0, "week")} to go` : own ? `${own.speed}× Copper · others buy ${usdShort(chipSales(game))} a week` : no && ownGpus(a) < 40_000 ? no : "A quarter cheaper, and you can sell it"} onClick={toDesign} /> : null}
    </div>
  );
}
const Chip = ({ kind, locked }: { kind: ChipKind; locked?: boolean }) => <span className="ch-chip" style={{ "--chip": kind.color } as React.CSSProperties}>{locked && <Icon name="lock" size={15} />}</span>;

/** Parts of the world where your chips stand. */
function Nearby() {
  const game = useApp((s) => s.game)!, a = game.ai!, here = nearby(a), soon = nearby(a, true);
  return <><p className="small muted">Customers like an answer from nearby. Every new part of the world brings {Math.round(NEARBY * 100)}% more of them.</p>
    <div className="ch-near">{REGIONS.map((r) => <span key={r} className={here.includes(r) ? "on" : ""}><Icon name={here.includes(r) ? "check" : soon.includes(r) ? "hammer" : "plus"} size={13} />{r}</span>)}</div></>;
}

/** How full the power grid of a city is, in the colours of the chips that stand there. */
function GridBar({ c }: { c: Campus }) {
  const a = useApp((s) => s.game)!.ai!, kinds = new Map<ChipKind, number>(), full = Math.max(c.room, c.used);
  for (const d of c.halls) { const k = chipIn(a, d); kinds.set(k, (kinds.get(k) ?? 0) + d.gpus * k.slot); }
  return <span className="ch-grid" role="img" aria-label={`${n(c.used)} of ${n(c.room)} places in use`}>{[...kinds].sort((x, y) => x[0].speed - y[0].speed).map(([k, v]) => <i key={k.name} style={{ width: `${(v / full) * 100}%`, background: k.color }} />)}</span>;
}
function CampusLine({ c }: { c: Campus }) {
  const a = useApp((s) => s.game)!.ai!, busy = [...c.halls, ...(c.park ? [c.park] : [])].filter((d) => d.works), left = Math.min(...busy.map((d) => d.works!.weeksLeft)), kinds = [...new Set(c.halls.map((d) => chipIn(a, d)))];
  return <>
    <span className="ch-top"><b>{CITIES[c.city].name}{c.park?.status === "online" && <Icon name={POWER[c.city].own === "sun" ? "sun" : "leaf"} size={15} className="warn-text" />}</b><em>{short(c.chips)} chips</em><Icon name="next" size={16} className="chev" /></span>
    <GridBar c={c} />
    <span className="ch-sub"><small className="muted">{kinds.map((k) => <span key={k.name}><Dot kind={k} />{k.name}</span>)}</small>{busy.length ? <small className="pg-works"><Icon name="hammer" size={13} />{plural(left, "week")}</small> : <small className={c.free < 2000 ? "neg" : "muted"}>{c.free < 2000 ? "Power grid full" : `Room for ${short(c.free)}`}</small>}</span>
  </>;
}

type Plan = "swap" | "hall" | "park" | "away";
/** One city: what stands there, and the four things you can do. */
function CampusPage({ city, back }: { city: CityId; back: () => void }) {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), a = game.ai!, c = campus(game, city), mine = chipsOn(game, city), old = oldHalls(game, city).length + (ownChip(a) ? oldHalls(game, city, true).length : 0), can: Record<Plan, boolean> = { swap: old > 0, hall: c.free >= DC_SIZES[0], park: c.halls.length > 0 && !c.park, away: spareHalls(game, city).length > 0 };
  const least = Math.ceil(Math.max(NEARBY_LEAST, a.datacenters.reduce((x, d) => x + workOf(a, d), 0) * NEARBY_PART) / chipChoice(game, !!ownChip(a)).speed / 1000) * 1000;
  const [plan, setPlan] = useState<Plan | null>(null), shown = plan && can[plan] ? plan : c.halls.length ? null : "hall", sites = [...c.halls, ...(c.park ? [c.park] : [])].filter((d) => d.works), owed = [...c.halls, ...(c.park ? [c.park] : [])].filter((d) => siteLoan(game, d.id)), idle = !c.halls.some((d) => d.status === "online" && !d.to), kinds = [...new Set(c.halls.map((d) => chipIn(a, d)))];
  return (
    <section className="stack">
      <button className="ai-back" onClick={back}><Icon name="back" size={17} />All chips</button>
      <div className="card"><Head icon="server" tone="blue" end={<small className={power(city).tone}>{power(city).word}</small>}>{CITIES[city].name}</Head>
        <GridBar c={c} />
        <div className="ch-sub"><small className="muted">{kinds.map((k) => <span key={k.name}><Dot kind={k} />{k.name} {short(c.halls.reduce((x, d) => x + (chipIn(a, d) === k ? d.gpus : 0), 0))}</span>)}</small><small className={c.free < 2000 ? "neg" : "muted"}>{c.free < 2000 ? "Power grid full" : `Room for ${short(c.free)}`}</small></div>
        {c.halls.length > 0 && <Facts rows={[["Part of all your work", `${Math.round((c.work / Math.max(1, totalGpus(a))) * 100)}%`], ["Power and care", `${usdShort(c.bill)} a week`], c.park?.status === "online" && [parkName(city), "runs", "pos"]]} />}
        {c.halls.some((d) => d.to) && <Item icon="truck" tone="rose" title={`${short(c.halls.reduce((x, d) => x + (d.to ? d.gpus : 0), 0))} chips are leaving`} sub={`To ${[...new Set(c.halls.flatMap((d) => a.datacenters.find((x) => x.id === d.to)?.city ?? []))].map((x) => CITIES[x].name).join(" and ")}. They work here until the new halls are ready`} />}
        {c.used > 0 && (mine > 0 || c.free < 5000) && <Item icon="bolt" tone="green" title={mine ? `${short(mine)} on your own power` : "Power of your own"} sub={mine ? "From your plants outside the city. It costs a third less" : game.energy ? "A wind, sun or nuclear plant here makes room for more" : "An energy company builds plants here, and they make room for more"} onClick={() => open(game.energy ? { kind: "plants", city } : { kind: "energy" })} />}
        {c.used > c.room && <p className="tiny muted">The power grid carries {short(c.room)} chips. What stands here already may stay.</p>}
        {!c.halls.length && <p className="small muted">{!nearby(a, true).includes(REGION[city]) ? <>Your first chips in this part of the world. {n(least)} of them bring <b className="pos">{Math.round(NEARBY * 100)}% more customers</b>.</> : "You have chips in this part of the world already."}</p>}
        {c.halls.length > 0 && <Picks value={shown} onPick={(p) => setPlan(p === shown ? null : p)} options={[
          { id: "swap", icon: "refresh", tone: "teal", label: "New chips", sub: can.swap ? "in old halls" : idle ? "halls not ready" : "all up to date", off: !can.swap }, { id: "hall", icon: "crane", tone: "gold", label: "More halls", sub: can.hall ? `${short(c.free)} fit` : "grid is full", off: !can.hall },
          { id: "park", icon: POWER[city].own === "sun" ? "sun" : "leaf", tone: "green", label: parkName(city), sub: c.park ? (c.park.works ? "going up" : "runs") : "room and power", off: !can.park },
          { id: "away", icon: "truck", tone: "rose", label: "Take chips away", sub: can.away ? "sell or move them" : c.halls.some((d) => d.to) ? "on the move" : idle ? "halls not ready" : "first pay the loan", off: !can.away }]} cols={2} />}
      </div>
      {shown === "swap" ? <SwapPlan c={c} /> : shown === "hall" ? <HallPlan c={c} /> : shown === "park" ? <ParkPlan c={c} /> : shown === "away" ? <AwayPlan c={c} /> : null}
      {sites.map((d) => <WaitNote key={`w${d.id}`} id={d.id} />)}
      {sites.map((d) => <SitePay key={d.id} siteId={d.id} named={"gpus" in d ? `${n(d.gpus)} ${chipIn(a, d).name} chips` : "Power of your own"} open="it runs" until="it runs" />)}
      {owed.length > 0 && <Owed list={owed} />}
    </section>
  );
}
/** What you still owe on halls that run, one line each. */
function Owed({ list }: { list: { id: string; gpus?: number }[] }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), rows = list.flatMap((d) => siteDebts(game, d.id).map(({ l }) => ({ d, l })));
  return (
    <div className="card lines"><Head icon="bank" tone="gold" end={<span className="right"><b>{usdShort(rows.reduce((x, r) => x + r.l.weeklyPayment, 0))}</b><small className="muted">a week</small></span>}>Still to pay off</Head>
      {rows.map(({ d, l }) => <Item key={l.id} title={usdShort(l.balance)} sub={`${d.gpus ? `${short(d.gpus)} chips` : "The park"}, ${plural(l.weeksLeft, "week")} to go`}><button className="mini" disabled={groupMoney(game) < l.balance} onClick={() => act({ type: "repaySiteLoan", siteId: d.id, amount: l.balance, loanId: l.id })}>Pay off</button></Item>)}
    </div>
  );
}

/** The chips of the shop or your own; nothing to choose without one of your own. */
function KindPick({ own, onPick }: { own: boolean; onPick: (own: boolean) => void }) {
  const game = useApp((s) => s.game)!, mine = ownChip(game.ai!), shop = chipChoice(game), next = nextKind(game), now = own && mine ? mine : shop, wait = !!next && next.kind.price / next.kind.speed < (now.price / now.speed) * 0.95;
  return <>
    {mine && <Picks value={own ? "own" : "shop"} onPick={(v) => onPick(v === "own")} options={[shop, mine].map((k) => ({ id: k === mine ? "own" : "shop", label: k.name, sub: `${x1(k.speed)}× Copper${k.slot < 1 ? ", half the place" : ""}` }))} />}
    {next?.sure && <Item icon="clock" tone="gold" title={`${next.kind.name} comes in ${plural(next.weeks, "week")}`} sub={`${x1(next.kind.speed / now.speed)} times as fast as ${now.name}, for ${x1(next.kind.price / now.price)} times the price. ${wait ? "Waiting may pay" : `For your money ${now.name} does as much or more`}`} />}
  </>;
}
/** How you pay, and the button. */
function Pay({ city, cost, weeks, decision, children, off, sure }: { city: CityId; cost: number; weeks: number; decision: (bank: boolean) => Decision; children?: ReactNode; off?: boolean; /** Asks once more, with these words. */ sure?: string }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), [wants, setBank] = useState(false), pay = (b: boolean) => buildPay(game, city, cost, weeks, b, CHIP_LOAN_YEARS), bank = wants && !buildBankBlocked(game, pay(true).later), first = pay(bank).first, [asked, ask] = useState(false);
  useEffect(() => { ask(false); }, [cost, sure]);
  return <><PayPlan city={city} total={cost} weeks={weeks} bank={bank} onBank={setBank} lend={CHIP_LOAN_YEARS} open="Once it runs" />
    <button className={`btn ${asked ? "danger" : "primary"}`} disabled={off || groupMoney(game) < first} onClick={() => (sure && !asked ? ask(true) : act(decision(bank)))}>{sure && asked ? sure : children}: {usdShort(first)} now</button></>;
}

function SwapPlan({ c }: { c: Campus }) {
  const game = useApp((s) => s.game)!, mine = !!ownChip(game.ai!), [own, setOwn] = useState(mine && oldHalls(game, c.city, true).length > 0), [size, setSize] = useState(0);
  const quotes = [25_000, 75_000, Infinity].flatMap((g) => swapQuote(game, c.city, g, own) ?? []).filter((q, i, all) => i === all.findIndex((x) => x.chips === q.chips)), q = quotes.find((x) => x.chips === size) ?? quotes[0], each = q ? ((q.cost - q.back) / Math.max(1, q.to - q.from)) * 1000 : 0, hall = newHallPrice(game, own);
  // What customers and contracts use, and what is left for them while these halls are empty. The chief rents what can be rented.
  const a = game.ai!, need = chipNeed(game), busy = bestModel(game) ? need.customers + need.contracts : 0, missing = q ? Math.max(0, busy - (totalGpus(a) - q.from) - (chiefRents(a) ? MOST_RENTED - a.gpusRented : 0)) : 0, gone = missing / Math.max(1, busy), hurts = gone > 0.03, still = new Set(a.datacenters.filter((d) => d.swap && d.status === "building" && d.city !== c.city).map((d) => d.city)).size;
  return (
    <div className="card"><Head icon="refresh" tone="teal">New chips in old halls</Head>
      <KindPick own={own} onPick={setOwn} />
      {!q ? <p className="small muted">These are not better than what stands here now.</p> : <>
        {quotes.length > 1 && <Picks value={q.chips} onPick={setSize} options={quotes.map((x) => ({ id: x.chips, label: `${short(x.chips)} chips`, sub: usdShort(x.cost) }))} />}
        <div className="facts">
          <div className="fact"><small>Chips</small><b>{short(q.chips)}</b><small>before and after</small></div>
          <div className="fact"><small>With {q.kind.name}</small><b className="pos">{x1(q.to / Math.max(1, q.from))}×</b><small>as much work</small></div>
          <div className="fact"><small>Stands still</small><b>{q.weeks}</b><small>weeks</small></div>
        </div>
        <Facts rows={[["The old chips bring", usdShort(q.back)], q.toDebt > 0 && ["Goes to the loan on them", `−${usdShort(q.toDebt)}`], q.debt > 0 && ["Left of that loan", usdShort(q.debt)], ["Extra work of 1,000 chips", usdShort(each * q.kind.speed), !hall || each <= hall ? "pos" : "neg"], !!hall && ["1,000 chips in a new hall", usdShort(hall * q.kind.speed)]]} />
        {q.debt > 0 && <p className="tiny muted">You keep paying {usdShort(q.debtPerWeek)} a week for that loan. It does not have to be paid off first.</p>}
        {hurts && <Item icon="warning" tone="accent" title={`${Math.round(gone * 100)}% of your customers can't be served`} sub={`They use ${short(chipCount(a, busy))} chips, and ${short(chipCount(a, missing))} are missing while these stand still${still ? `. ${still === 1 ? "One other city stands" : `${still} other cities stand`} still already` : ""}. Better: a smaller part, or one city at a time`} />}
        <OwnLine deal={q.own} />
        <Pay city={c.city} cost={q.cost} weeks={q.weeks} sure={hurts ? "Do it anyway" : undefined} decision={(bank) => ({ type: "swapChips", city: c.city, gpus: q.chips, ...(own ? { own } : {}), ...(bank ? { bank } : {}) })}>Put them in</Pay></>}
    </div>
  );
}

/** Fewer chips in a city: sold with halls and all, or on their way to another city. */
function AwayPlan({ c }: { c: Campus }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), a = game.ai!, kinds = [...new Map(spareHalls(game, c.city).map((d) => [kindMark(d), chipIn(a, d)]))], [wantKind, setKind] = useState(kinds[0]?.[0] ?? "0"), mark = kinds.some(([k]) => k === wantKind) ? wantKind : kinds[0]?.[0] ?? "0";
  const others = game.cities.filter((x) => x !== c.city && awayQuote(game, c.city, Infinity, mark, x)).sort((x, y) => Number(nearby(a, true).includes(REGION[x])) - Number(nearby(a, true).includes(REGION[y])) || POWER[x].price - POWER[y].price), [way, setWay] = useState<"sell" | "move">("sell"), [dest, setDest] = useState<CityId | null>(null), to = way === "move" ? (dest && others.includes(dest) ? dest : others[0]) : undefined;
  const over = c.used - c.room, sizes = [25_000, 100_000, ...(over > 0 ? [over] : []), Infinity], quotes = (way === "move" && !to ? [] : sizes).flatMap((g) => awayQuote(game, c.city, g, mark, to) ?? []).filter((q, i, all) => i === all.findIndex((x) => x.chips === q.chips)).sort((x, y) => x.chips - y.chips), [size, setSize] = useState(0), [sure, setSure] = useState(false), q = quotes.find((x) => x.chips === size) ?? quotes[0];
  const need = chipNeed(game), busy = bestModel(game) ? need.customers + need.contracts : 0, mine = ownGpus(a) + a.gpusRented, missing = q ? Math.max(0, busy - (mine - q.work)) : 0, training = a.training ? need.training : 0, now = chipChoice(game), fresh = q ? Math.ceil(q.work / now.speed / 1000) * 1000 : 0, owed = c.halls.filter((d) => d.status === "online" && !d.to && siteLoan(game, d.id));
  useEffect(() => { setSure(false); }, [way, size, mark, to]);
  return (
    <div className="card"><Head icon="truck" tone="rose">Take chips away</Head>
      <Seg<"sell" | "move"> value={way} onPick={setWay} options={[["sell", "Sell them"], ["move", "Move them"]]} />
      {kinds.length > 1 && <Picks value={mark} onPick={setKind} options={kinds.map(([id, k]) => ({ id, label: k.name, sub: `${x1(k.speed)}× Copper` }))} />}
      {way === "move" && others.length > 0 && <div className="ch-to">{others.map((x) => <button key={x} className={x === to ? "on" : ""} aria-pressed={x === to} onClick={() => setDest(x)}><b>{CITIES[x].name}</b><small className={power(x).tone}>{power(x).word}</small><small className="muted">Room for {short(campus(game, x).free)}</small>{!nearby(a, true).includes(REGION[x]) && <small className="pos">+{Math.round(NEARBY * 100)}% customers</small>}</button>)}</div>}
      {!q ? <p className="small muted">{way === "move" ? "No other city of yours has room on its power grid." : "Nothing can go now."}</p> : <>
        {quotes.length > 1 && <Picks value={q.chips} onPick={setSize} options={quotes.map((x) => ({ id: x.chips, label: `${short(x.chips)} chips`, sub: `${short(c.chips - x.chips)} stay` }))} />}
        {way === "sell" ? <>
          <Facts rows={[["You get, halls and all", usdShort(q.back), "pos"], ["Saves in power and care", `${usdShort(q.bill)} a week`, "pos"], ["Work you lose", `${short(chipCount(a, q.work))} of ${short(chipCount(a, mine))} chips`]]} />
          {missing > 0 ? <Item icon="warning" tone="accent" title={`You need ${short(chipCount(a, missing))} of these`} sub={`Customers and contracts use ${short(chipCount(a, busy))} chips. Renting the ones you miss costs ${usdShort(missing * GPU_RENT_WEEK)} a week. Better: first build new ones in another city, then sell these`} />
            : <Item icon="check" tone="green" title="You can miss them" sub={training > 0 ? `Customers and contracts use ${short(chipCount(a, busy))} chips. Training your new model gets slower` : `Customers and contracts use ${short(chipCount(a, busy))} chips, and enough are left`} />}
          <button className={`btn ${sure ? "danger" : "primary"}`} onClick={() => (sure ? act({ type: "clearChips", city: c.city, gpus: q.chips, of: mark }) : setSure(true))}>{sure ? `Yes, sell ${short(q.chips)} chips` : `Sell them for ${usdShort(q.back)}`}</button>
        </> : <>
          <Facts rows={[["New halls and trucks", usdShort(q.cost)], ["The empty halls bring", usdShort(q.back), "pos"], ["Power and care a week", `${usdShort(q.bill)} → ${usdShort(q.there)}`, q.there <= q.bill ? "pos" : "neg"], ["Ready in", plural(q.weeks, "week")]]} />
          <Item icon="check" tone="green" title="Nothing stands still" sub={`They work in ${CITIES[c.city].name} until the halls in ${CITIES[to!].name} are ready`} />
          {q.kind.speed < now.speed && <p className="tiny muted">The same work with {short(fresh)} new {now.name} chips costs {usdShort(hallCost(to!, fresh, now))} there, and takes less of the grid.</p>}
          <OwnLine deal={q.own} />
          <Pay city={to!} cost={q.cost} weeks={q.weeks} decision={(bank) => ({ type: "clearChips", city: c.city, gpus: q.chips, of: mark, to: to!, ...(bank ? { bank } : {}) })}>Move them</Pay>
        </>}
      </>}
      {owed.length > 0 && <p className="tiny muted">{short(owed.reduce((x, d) => x + d.gpus, 0))} chips can't go yet: pay off the loan on their halls first, below.</p>}
    </div>
  );
}

function HallPlan({ c }: { c: Campus }) {
  const game = useApp((s) => s.game)!, a = game.ai!, [own, setOwn] = useState(!!ownChip(a)), kind = chipChoice(game, own), fits = DC_SIZES.filter((g) => !gridFull(game, c.city, g, kind)), [want, setSize] = useState<number>(() => fits.filter((g) => hallCost(c.city, g, kind) <= groupMoney(game) * 0.4).at(-1) ?? DC_SIZES[0]), gpus = fits.find((g) => g === want) ?? fits.at(-1) ?? DC_SIZES[0];
  const deal = hallDeal(game, c.city, gpus, kind), { cost, weeks } = deal, u = datacenterUse(game, c.city, gpus, own), rent = u.work * GPU_RENT_WEEK, faster = Number.isFinite(u.run.then) && u.run.then < u.run.now ? ` A ${RUNS[u.run.size].label.toLowerCase()} model would take ${plural(u.run.then, "week")}${Number.isFinite(u.run.now) ? ` instead of ${u.run.now}` : ""}.` : "";
  return (
    <div className="card"><Head icon="crane" tone="gold">{c.halls.length ? "More halls" : "Build here"}</Head>
      <KindPick own={own} onPick={setOwn} />
      <Picks value={gpus} onPick={setSize} options={DC_SIZES.map((g) => ({ id: g, label: short(g), sub: usdShort(hallCost(c.city, g, kind)), off: !fits.includes(g) }))} />
      <Facts rows={[u.mine > 0 && ["More work done", `+${Math.max(1, Math.round((u.work / u.mine) * 100))}%`, "pos"], ["Costs, wear counted in", `${usdShort(u.costs)} a week`], ["The same work rented", `${usdShort(rent)} a week`], ["Ready in", plural(weeks, "week")]]} />
      {u.idle > 0 && u.saves > 0 ? <Item icon="check" tone="green" title="Less to rent" sub={`You rented about ${short(u.rented)} chips this half year, for ${usdShort(u.rented * GPU_RENT_WEEK)} a week. These save ${usdShort(u.saves)} of it`} />
        : u.idle > 0 ? <Item icon="warning" tone={u.never ? "accent" : "gold"} title={u.never ? "Better not: you have enough" : u.idle === u.work ? "Only of use while a model trains" : "Part of them only helps training"}
        sub={<>Customers{u.app > 0 && " and your app"} can use {short(chipCount(a, u.wanted))} of your {short(chipCount(a, u.mine))}. Between two models the new ones cost {usdShort((u.costs * u.idle) / u.work)} a week and bring {u.sublet ? usdShort(u.sublet) : "nothing"}.{!u.never && faster}</>} />
        : u.app > 0 ? <Item icon="check" tone="green" title="Your app can use them" sub={a.app?.all ? "It is nearly full, and takes the new ones by itself" : "It is nearly full. Give it the new chips on the page Sales once they run"} />
        : bestModel(game) ? <Item icon="check" tone="green" title="Your customers need them all" sub={`Saves ${usdShort(rent - u.costs)} a week on renting`} /> : null}
      <OwnLine deal={deal} />
      <Pay city={c.city} cost={cost} weeks={weeks} off={!fits.length} decision={(bank) => ({ type: "buildDatacenter", city: c.city, gpus, ...(own ? { own } : {}), ...(bank ? { bank } : {}) })}>Build it</Pay>
    </div>
  );
}

function ParkPlan({ c }: { c: Campus }) {
  const game = useApp((s) => s.game)!, p = parkPlan(game, c.city), sun = POWER[c.city].own === "sun";
  return (
    <div className="card"><Head icon={sun ? "sun" : "leaf"} tone="green">{parkName(c.city)}</Head>
      <p className="small muted">Power of your own: {sun ? "fields of panels" : "a row of windmills"} outside the city.</p>
      <div className="facts">
        <div className="fact"><small>More room</small><b className="pos">{short(p.room)}</b><small>chips</small></div>
        <div className="fact"><small>Saves now</small><b className="pos">{usdShort(p.saves)}</b><small>a week</small></div>
        <div className="fact"><small>When it is full</small><b>{usdShort(p.most)}</b><small>a week</small></div>
      </div>
      <Pay city={c.city} cost={p.cost} weeks={p.weeks} decision={(bank) => ({ type: "buildPark", city: c.city, ...(bank ? { bank } : {}) })}>Build it</Pay>
    </div>
  );
}

/** Your own chip: what it has to be good at, what it may become, and how the last one does. */
function Design({ back }: { back: () => void }) {
  const game = useApp((s) => s.game)!, a = game.ai!, own = ownChip(a), busy = designNow(a), no = designBlocked(game), [aim, setAim] = useState<ChipAim>("fast"), [name, setName] = useState(`Bean ${(a.ownChips?.length ?? 0) + 1}`), ahead = designAhead(game, aim), now = chipChoice(game), sales = chipSales(game);
  const pc = (v: number) => `${Math.round((v - 1) * 100)}%`, than = (v: number) => (Math.abs(v - 1) < 0.015 ? `like ${now.name}` : `${Math.abs(Math.round((v - 1) * 100))}% ${v < 1 ? "slower" : "faster"}`);
  return (
    <section className="stack">
      <button className="ai-back" onClick={back}><Icon name="back" size={17} />All chips</button>
      {own && <div className="card"><Head icon="chip" tone="violet" end={<small className="muted">{weekToDate(own.week)}</small>}>{own.name}</Head>
        <div className="ch-own"><Chip kind={own} /><span><b>{CHIP_AIMS[own.aim].label}</b><small className="muted">{own.quality >= 1.04 ? "Better than hoped" : own.quality >= 0.96 ? "As good as hoped" : "Less good than hoped"}</small></span></div>
        <Facts rows={[["Speed", `${own.speed}× Copper`], [`Next to ${now.name}`, than(own.speed / now.speed), own.speed >= now.speed ? "pos" : "neg"], ["Other companies buy", `${usdShort(sales)} a week`], ["You keep", `${usdShort(sales * CHIP_MARGIN)} a week`, "pos"]]} />
        <p className="tiny muted">Every new kind in the shops makes yours older, and it sells less.</p></div>}
      {busy ? <SitePay siteId={busy.id} named="Your own chip" open="it is ready" until="it is ready" /> : <div className="card"><Head icon="flask" tone="violet">{own ? "The next one" : "Design your own chip"}</Head>
        {no && <Item icon="lock" tone="muted" title="Not yet" sub={no} />}
        <Picks value={aim} onPick={setAim} options={(Object.keys(CHIP_AIMS) as ChipAim[]).map((x) => ({ id: x, icon: CHIP_AIMS[x].icon, tone: "violet", label: CHIP_AIMS[x].label }))} />
        <p className="small muted">{CHIP_AIMS[aim].text}.</p>
        <Facts rows={[[`Next to ${now.name}`, ahead.speed[0] > 1.015 ? `${pc(ahead.speed[0])} to ${pc(ahead.speed[1])} faster` : `${than(ahead.speed[0])} to ${than(ahead.speed[1])}`], ["Price for yourself", `${Math.round((1 - ahead.price) * 100)}% less`, "pos"], ["Selling it brings", `${usdShort(ahead.sales[0])} to ${usdShort(ahead.sales[1])} a week`], ["Ideas it takes", `${DESIGN_IDEAS} of your ${Math.floor(a.researchPoints)}`]]} />
        <p className="tiny muted">How good it gets depends on your Chief Scientist and some luck. The ideas are gone for your next model.</p>
        {!no && <><label className="ch-name"><small>Name</small><input value={name} maxLength={14} onChange={(e) => setName(e.target.value)} /></label>
          <Pay city={hqCity(game)} cost={chipDesignCost(game)} weeks={DESIGN_WEEKS} off={!name.trim()} decision={(bank) => ({ type: "designChip", name, aim, ...(bank ? { bank } : {}) })}>Start</Pay></>}
      </div>}
    </section>
  );
}
