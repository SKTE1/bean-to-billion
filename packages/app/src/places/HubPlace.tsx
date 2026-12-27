import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { fundAtHub, fundWants, repPasses, groupMoney, investingFund, listingSells, listingWaits, waitsForYou, type GameState } from "@b2b/engine";
import {
  DEMO_EVERY, SECTORS, STAGES, canLead, exitBonus, meters, netBurn, packageNow, packageOptions, packagePrice, packagesLeft, postMoney, proRataPrice, revenueWeek, roundBar, roundLeft, runwayWeeks,
  score, stakeIn, startupSeats, startupStakes, startupValue, weekToDate, type MeterId, type Startup, type StartupSector,
} from "@b2b/engine";
import { useApp } from "../store";
import { BoardCard, RepRow } from "../components/BoardSheets";
import { RepBuys } from "../components/RepBuys";
import { RepSells } from "../components/RepSells";
import { MeterBars } from "../components/MeterBars";
import { Toggle } from "../components/ShopCards";
import { PlaceFrame } from "../components/PlaceFrame";
import { usd0 } from "../lib/format";
import { Icon, IconTile, type Tone } from "../ui/Icon";
import { Portrait } from "../ui/Portrait";
import { ListingCard, listingPlan, listingWeeks } from "./hub/ListingCard";
import { HUE, StartupScene } from "./hub/scenes";
import { Alerts, Bar, Empty, Facts, Glance, Head, Item, Ring, Seg, Tabs, goodBad, plural, signed, usdShort } from "./parts";

const pct1 = (x: number) => `${+(x * 100).toFixed(1)}%`;
const SECTOR: Record<StartupSector, { icon: string; tone: Tone }> = {
  food: { icon: "salad", tone: "green" }, fintech: { icon: "card", tone: "blue" }, health: { icon: "health", tone: "rose" }, climate: { icon: "leaf", tone: "green" },
  ai: { icon: "ai", tone: "violet" }, logistics: { icon: "box", tone: "gold" }, consumer: { icon: "cart", tone: "rose" }, proptech: { icon: "homes", tone: "teal" },
};
/** The five marks, named as in the board's papers. */
const MARKS: [MeterId, string][] = [["team", "Team"], ["product", "Product"], ["market", "Market"], ["traction", "Traction"], ["runway", "Runway"]];
const closes = (w: number) => (w ? `in ${plural(w, "week")}` : "this week");
const need = (st: Startup) => roundBar(st.round?.stage ?? st.stage);

/** Will the round fill? Investors come at the score they want, and half of them a little below it. */
const chance = (sc: number, want: number): [word: string, tone: string] => (sc >= want ? ["Good odds", "pos"] : sc >= want - 5 ? ["Close call", "warn-text"] : ["Long shot", "neg"]);

const RING: Record<string, string> = { pos: "var(--pos)", "warn-text": "var(--caramel)", neg: "var(--neg)" };

/** The coloured top of a startup: name, what it does and the drawing of its branch. */
function Banner({ st, go }: { st: Startup; go?: () => void }) {
  const game = useApp((s) => s.game)!, mine = stakeIn(st, game.holdingId);
  const inside = <>
    <span className="hub-name"><small>{SECTORS[st.sector].label} · {STAGES[Math.min(st.stage, STAGES.length - 1)]}</small><b>{st.name}{go && <Icon name="next" size={17} />}</b><span>{st.pitch}</span>{mine > 0 && st.status === "active" && <i className="hub-tag">You own {pct1(mine)}</i>}</span>
    <StartupScene sector={st.sector} />
  </>;
  return go ? <button className="hub-top" onClick={go}>{inside}</button> : <div className="hub-top">{inside}</div>;
}

const PASS = { weak: "the score is too low", early: "too early for a careful fund", big: "too much for the money it has left" };
/** Why your fund leaves a round alone, while it does buy here. */
function fundPasses(game: GameState, st: Startup): string | null {
  const f = investingFund(game);
  if (!f || st.round!.fundPaid || fundAtHub(game) !== "buys") return null;
  const a = fundWants(game, f, st);
  return "pass" in a ? PASS[a.pass] : null;
}

/** Who looked at a round for you and left it alone: your fund, and the person who buys for you. */
function whoPasses(game: GameState, st: Startup): string | null {
  const fund = fundPasses(game, st), rep = repPasses(game, st) ? game.executives.rep!.name.split(" ")[0] : null;
  return fund && rep ? `Your fund and ${rep} pass: ${fund}.` : fund ? `Your fund passes: ${fund}.` : rep ? `${rep} passes: ${PASS.weak}.` : null;
}

/** Your fund goes first at the hub. When it does not, this says why. */
function FundRow() {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), how = fundAtHub(game);
  if (!how || how === "buys") return null;
  const [title, sub] = { sells: ["Your fund no longer buys startups", "It is selling now. Start a new one to buy along here"], paused: ["Your fund is paused", "Turn buying on and it goes first here again"], listed: ["Your fund only buys on the exchange", "Let it buy startups too and it goes first here"], spent: ["Your fund has used its money", "What it holds stays, but it buys no more here"] }[how];
  return <div className="card lines"><Item icon="bank" tone="blue" title={title} sub={sub} onClick={() => open({ kind: "funds" })} /></div>;
}

/** What you can buy now, as big buttons; what you already took is only a note. */
function BuyButtons({ st }: { st: Startup }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), r = st.round!, wallet = Math.max(0, groupMoney(game));
  const passes = whoPasses(game, st), open = packagesLeft(st), bought = r.packages.map((p, i) => r.parts?.[i] ?? p);
  return (
    <div className="hub-buys">
      {bought.length > 0 && <p className="hub-got"><Icon name="check" size={16} />{pct1(bought.reduce((a, x) => a + x, 0))} bought{!open.length && ", nothing left to buy"}</p>}
      {!!r.fundPaid && !r.fundPackage && <p className="tiny muted hub-first">Your fund went first with {usdShort(r.fundPaid)}.</p>}
      {!!passes && open.length > 0 && <p className="tiny muted hub-first">{passes}</p>}
      {!!r.fundPackage && <span className="hub-taken"><b><Icon name="bank" size={16} />{pct1(r.fundPackage)}</b><small>bought by your fund</small></span>}
      {open.map((p) => {
        // The last package can be larger than what the round still sells: then you buy the rest.
        const price = packageNow(r, p), rest = price < packagePrice(r, p), short = price - wallet;
        return (
          <button key={p} className="btn primary" disabled={short > 0} onClick={() => act({ type: "investStartup", startupId: st.id, how: { kind: "package", pct: p } })}>
            Buy {rest ? "the last " : ""}{pct1(price / postMoney(r))}<span className="btn-sub">{short > 0 ? <>{usdShort(price)} · <span className="neg">{usdShort(short)} short</span></> : usdShort(price)}</span></button>
        );
      })}
    </div>
  );
}

/** For a startup you are already in: buy along, so the new shares do not make your part smaller. */
function KeepPart({ st }: { st: Startup }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), r = st.round!, wallet = groupMoney(game), keep = Math.min(proRataPrice(game, st), roundLeft(r));
  if (keep <= 0 || r.proRata) return null;
  const buy = (mult: 1 | 2) => act({ type: "investStartup", startupId: st.id, how: { kind: "proRata", mult } });
  return (
    <div className="hub-keep">
      <p className="tiny muted">New shares shrink your part, unless you buy along.</p>
      <div className="pg-two">
        <button className="btn small ghost" disabled={keep > wallet} onClick={() => buy(1)}>Keep my part<span className="btn-sub">{usdShort(keep)}</span></button>
        {canLead(game, st) && <button className="btn small ghost" disabled={keep * 2 > wallet} onClick={() => buy(2)}>Lead with double<span className="btn-sub">{usdShort(keep * 2)}</span></button>}
      </div>
    </div>
  );
}

/** A startup that still sells shares. */
function RoundCard({ st, go }: { st: Startup; go: () => void }) {
  const game = useApp((s) => s.game)!, r = st.round!, sc = Math.round(score(st)), want = need(st), weeks = Math.max(0, r.closesWeek - game.week), [word, tone] = chance(sc, want);
  return (
    <article className="hub-card" id={`hub-${st.id}`} style={{ "--c": HUE[st.sector] } as CSSProperties}>
      <Banner st={st} go={go} />
      <div className="hub-facts">
        <span className="hub-score"><Ring value={sc} size={40} tone={RING[tone]} label={`Score ${sc}, investors want ${want}`} /><span><b className={tone}>{word}</b><small>needs {want}</small></span></span>
        <span><b>{usdShort(r.preMoney)}</b><small>worth</small></span>
        <span><b className={weeks <= 1 ? "warn-text" : ""}>{weeks ? plural(weeks, "week") : "This week"}</b><small>{weeks ? "to decide" : "last chance"}</small></span>
      </div>
      <BuyButtons st={st} /><KeepPart st={st} />
    </article>
  );
}

/** One line in a list, with the colour of its branch. */
function Row({ st, sub, right, note, noteTone = "muted", todo, go }: { st: Startup; sub: ReactNode; right?: ReactNode; note?: ReactNode; noteTone?: string; /** Something only you can do here: a button instead of the value. */ todo?: string; go: () => void }) {
  return (
    <button className="plain line hub-row" id={`hub-${st.id}`} style={{ "--c": HUE[st.sector] } as CSSProperties} onClick={go}>
      <span className="hub-dot" aria-hidden><Icon name={SECTOR[st.sector].icon} size={23} /></span>
      <span className="grow"><b>{st.name}</b><small className="muted">{sub}</small></span>
      {todo ? <span className="hub-todo">{todo}</span> : <><span className="right"><b>{right}</b><small className={noteTone}>{note}</small></span><Icon name="next" size={16} className="chev" /></>}
    </button>
  );
}

type Tab = "rounds" | "yours";
type Order = "board" | "worth" | "result";
/**
 * Where you were in the hub when you opened a startup: "back" brings you to the same tab, and to the same line while the startup
 * still stands in that long list. After a vote, a sale or a purchase it stands somewhere else, and you start at the top.
 */
let cameFrom: { tab: Tab; order: Order; id: string; list: string | null } | null = null, goingBack = false;
const listOf = (s: GameState, st: Startup | undefined, tab: Tab): string | null =>
  !st ? null : tab === "rounds" ? (st.status !== "active" || !st.round ? null : packagesLeft(st).length ? "sale" : "full")
  : st.status !== "active" ? "over" : st.listing || (startupSeats(s, st) > 0 && waitsForYou(s, st.board)) ? null : "live";

const END = { bust: "Shut down", sold: "Sold", listed: "On the exchange" } as Record<string, string>;
export function HubPlace() {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), act = useApp((s) => s.act), stakes = startupStakes(game);
  const wallet = groupMoney(game), demoIn = Math.max(0, (game.hub?.nextDemoWeek ?? 0) - game.week), demo = demoIn ? `Next pitch day in ${plural(demoIn, "week")}` : "Pitch day is this week";
  const rounds = Object.values(game.startups ?? {}).filter((x) => x.status === "active" && x.round).sort((a, b) => a.round!.closesWeek - b.round!.closesWeek);
  const sale = rounds.filter((x) => packagesLeft(x).length > 0), full = rounds.filter((x) => !packagesLeft(x).length);
  const live = stakes.filter((x) => x.st.status === "active"), over = stakes.filter((x) => x.st.status !== "active"), seated = live.filter((x) => startupSeats(game, x.st) > 0), waiting = seated.filter((x) => waitsForYou(game, x.st.board)), held = live.reduce((a, x) => a + x.value, 0);
  const listing = live.filter((x) => x.st.listing).sort((a, b) => a.st.listing!.week - b.st.listing!.week), asks = listing.filter((x) => listingWaits(game, x.st)).length;
  const [back] = useState(() => (goingBack ? cameFrom : null)), [tab, setTab] = useState<Tab>(back?.tab ?? (!asks && (sale.length || !live.length) ? "rounds" : "yours")), [order, setOrder] = useState<Order>(back?.order ?? "board");
  useEffect(() => { goingBack = false; if (back?.list && listOf(game, game.startups?.[back.id], back.tab) === back.list) document.getElementById(`hub-${back.id}`)?.scrollIntoView({ block: "center" }); }, [back]);
  const poor = live.filter(({ st }) => netBurn(st) > 0 && runwayWeeks(st) < 12).sort((a, b) => runwayWeeks(a.st) - runwayWeeks(b.st))[0];
  // Soonest board meeting first; those without a seat last.
  const meetIn = (st: Startup) => (startupSeats(game, st) === 0 ? 1e5 : 0) + (st.board.meeting && startupSeats(game, st) > 0 ? -1 : st.board.nextMeetingWeek - game.week);
  const sorted = live.filter((x) => !waiting.includes(x) && !x.st.listing).sort((a, b) => (order === "worth" ? b.value - a.value : order === "result" ? b.value - b.st.yourCost - (a.value - a.st.yourCost) : meetIn(a.st) - meetIn(b.st)));
  const auto = !!game.hub?.autoVote, nowOpen = seated.filter((x) => x.st.board.meeting && !waitsForYou(game, x.st.board)).length, own = seated.filter((x) => !x.st.board.autoVote).map((x) => x.st.name);
  const go = (st: Startup) => { cameFrom = { tab, order, id: st.id, list: listOf(game, st, tab) }; open({ kind: "startup", startupId: st.id }); };
  const meeting = (st: Startup) => { const w = Math.max(0, st.board.nextMeetingWeek - game.week); return !startupSeats(game, st) ? "no seat" : st.board.meeting ? "board this week" : w ? `board in ${plural(w, "week")}` : "board this week"; };
  return (
    <PlaceFrame title="Startup hub" subtitle={`${usdShort(wallet)} to invest · ${demo.toLowerCase()}`} icon="hub">
      <Tabs value={tab} onPick={setTab} options={[["rounds", "Buy shares", sale.length ? `${plural(sale.length, "startup")} for sale` : "nothing now"], ["yours", "Yours", asks ? `${live.length} · ${plural(asks, "choice")}` : waiting.length ? `${live.length} · ${plural(waiting.length, "meeting")}` : plural(live.length, "startup")]]} />
      {tab === "rounds" ? <section className="stack">
        {!stakes.length && <p className="small muted">Buy a part of a young company. When it is sold or goes to the exchange, your part pays out; until then the money is locked, and some never make it.</p>}
        {rounds.length > 0 && <FundRow />}
        {(stakes.length > 0 || !!game.executives?.rep) && <RepBuys list={2} />}
        {sale.map((st) => <RoundCard key={st.id} st={st} go={() => go(st)} />)}
        {!sale.length && <Empty icon="calendar" title={demo}>{full.length ? "You bought all there was. " : ""}Founders pitch here every {DEMO_EVERY} weeks.</Empty>}
        {full.length > 0 && <><h3>Bought, round still open</h3><div className="card lines">{full.map((st) => { const w = Math.max(0, st.round!.closesWeek - game.week), [word, tone] = chance(Math.round(score(st)), need(st)); return (
          <Row key={st.id} st={st} go={() => go(st)} sub={<>{STAGES[st.stage]} · closes {closes(w)}</>} right={pct1(stakeIn(st, game.holdingId))} note={word} noteTone={tone} />); })}</div></>}
        {sale.length > 0 && <p className="tiny muted">The ring is the score out of 100. A round only fills when investors like the score, and a better score makes the startup worth more.</p>}
      </section> : <section className="stack">
        {stakes.length > 0 && <Glance tone="violet" items={[{ label: "Worth now", value: usdShort(held), sub: plural(live.length, "startup") }, { label: "Put in", value: usdShort(game.hub?.invested ?? 0), sub: "so far" }, { label: "Paid out", value: usdShort(game.hub?.returned ?? 0), sub: "sold or listed" }]} />}
        {listing.length > 0 && <><h3>To the exchange</h3><div className="card lines">{listing.map(({ st }) => { const k = stakeIn(st, game.holdingId); return <Row key={st.id} st={st} go={() => go(st)} sub={<>{pct1(k)} · {listingWeeks(st.listing!.week, game.week)}</>} right={usdShort(st.listing!.value * k)} note={listingPlan(listingSells(game, st))} todo={listingWaits(game, st) ? "Choose" : undefined} />; })}</div></>}
        {waiting.length > 0 && <><h3>Your vote is needed</h3><div className="card lines">{waiting.map(({ st }) => <Row key={st.id} st={st} go={() => go(st)} sub={`${pct1(stakeIn(st, game.holdingId))} · board meeting`} todo="Vote" />)}</div></>}
        <Alerts list={[!!poor && { icon: "hourglass", tone: "neg", title: `${poor.st.name} is running out of money`, sub: `Money for ${plural(runwayWeeks(poor.st), "week")}`, go: () => go(poor.st) }]} />
        {live.length > 0 && <RepRow><div className="set-row"><IconTile name="vote" tone="violet" /><span className="grow"><b>Meetings go on without me</b><small>{!auto ? "Your seats then follow management, at all your startups." : own.length ? `Management decides, but you still vote at ${own.join(" and ")}.` : nowOpen ? `Management decides. ${nowOpen === 1 ? "The open meeting goes" : `The ${nowOpen} open meetings go`} ahead this week. You still vote on a sale.` : "Management decides. Only when someone wants to buy a whole startup, you still vote."}</small></span><Toggle on={auto} onChange={(on) => act({ type: "setStartupsAutoVote", on })} /></div></RepRow>}
        {live.length > 0 && <RepSells list={2} />}
        {sorted.length > 0 && <>
          {waiting.length + listing.length > 0 && <h3>Your other startups</h3>}
          {sorted.length > 2 && <Seg label="Show first" value={order} onPick={setOrder} options={[["board", "Next meeting"], ["worth", "Most worth"], ["result", "Best result"]]} />}
          <div className="card lines">{sorted.map(({ st, value }) => { const gain = value - st.yourCost; return (
            <Row key={st.id} st={st} go={() => go(st)} sub={<>{pct1(stakeIn(st, game.holdingId))} · {STAGES[Math.min(st.stage, STAGES.length - 1)]}<br />{meeting(st)}</>} right={usdShort(value)} note={signed(gain)} noteTone={goodBad(gain)} />); })}</div></>}
        {over.length > 0 && <><h3>How the others ended</h3><div className="card lines">{over.map(({ st }) => { const got = st.exit?.yours ?? 0; return <Row key={st.id} st={st} go={() => go(st)} sub={st.exit?.kept ? `On the exchange, you kept ${pct1(st.exit.kept)}` : END[st.status]} right={usdShort(got)} note={signed(got - st.yourCost)} noteTone={goodBad(got - st.yourCost)} />; })}</div></>}
        {!stakes.length && <Empty icon="hub" title="No startups yet">Buy 10% or more of one and you also get a seat on its board.</Empty>}
      </section>}
    </PlaceFrame>
  );
}

/** The five marks as a star, against last quarter. */
function Radar({ st }: { st: Startup }) {
  const m = meters(st), at = (i: number, v: number) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5; return [130 + Math.cos(a) * v, 96 + Math.sin(a) * v] as const; };
  const poly = (f: (k: MeterId) => number) => MARKS.map(([k], i) => at(i, f(k) * 0.72).map((x) => x.toFixed(1)).join(",")).join(" ");
  return (
    <svg className="pg-radar" viewBox="0 0 260 186" width="100%" role="img" aria-label={MARKS.map(([k, t]) => `${t} ${m[k]}`).join(", ")}>
      {[100, 75, 50, 25].map((r) => <polygon key={r} className="grid" points={poly(() => r)} />)}
      {st.lastQuarter && <polygon className="was" points={poly((k) => st.lastQuarter![k] ?? m[k])} />}
      <polygon className="now" points={poly((k) => m[k])} />
      {MARKS.map(([k], i) => { const [x, y] = at(i, m[k] * 0.72); return <circle key={k} cx={x} cy={y} r="3.6" />; })}
      {MARKS.map(([k, t], i) => { const [x, y] = at(i, 87), end = Math.abs(x - 130) < 5 ? "middle" : x > 130 ? "start" : "end"; return <text key={k} x={end === "start" ? x - 9 : end === "end" ? x + 9 : x} y={y + 4} textAnchor={end}>{t}</text>; })}
    </svg>
  );
}

export function StartupPlace({ startupId }: { startupId: string }) {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), st = game.startups?.[startupId], back = () => { goingBack = true; open({ kind: "hub" }); };
  if (!st) return <PlaceFrame title="Startup" onBack={back}><Empty icon="hub" title="Not here any more">This startup found its money somewhere else.</Empty></PlaceFrame>;
  const S = SECTOR[st.sector], k = stakeIn(st, game.holdingId), value = startupValue(st), seats = startupSeats(game, st), sc = Math.round(score(st)), want = need(st), active = st.status === "active", goes = active && !!st.listing && k > 0, mine = Math.round(value * k), since = st.lastRoundPost ? value / st.lastRoundPost - 1 : null;
  const holders = Object.entries(st.shareholders).sort((a, b) => b[1] - a[1]).slice(0, 6), COLORS = ["var(--gold)", "var(--blue)", "var(--violet)", "var(--teal)", "var(--green)", "var(--rose)"];
  const holderName = (h: string) => (h === game.holdingId ? "You" : h === "founder" ? st.founder : h === "angels" ? "First investors" : h === "team" ? "The team" : h.startsWith("round") ? `${STAGES[Number(h.slice(5))]} investors` : game.funds?.[h]?.name ?? h);
  return (
    <PlaceFrame title={st.name} subtitle={`${SECTORS[st.sector].label} · ${STAGES[Math.min(st.stage, STAGES.length - 1)]}`} icon={S.icon} onBack={back} footer={active && packagesLeft(st).length > 0 ? <BuyButtons st={st} /> : undefined}>
      <div className="hub-card alone" style={{ "--c": HUE[st.sector] } as CSSProperties}><Banner st={st} />
        {!goes && <div className="pg-quote"><Portrait name={st.founder} role="founder" size={46} /><p>{st.founder}<small>Founder · {st.risk === "moonshot" ? "goes for all or nothing" : "builds it up step by step"}</small></p></div>}</div>
      {goes && <ListingCard st={st} />}
      {active && <Glance tone={S.tone} items={k > 0 ? [{ label: "Your part", value: pct1(k), sub: seats ? `${seats} of 5 seats` : "no seat yet" }, { label: "Worth", value: usdShort(mine), sub: `paid ${usdShort(st.yourCost)}` }, { label: "Result", value: signed(mine - st.yourCost), tone: goodBad(mine - st.yourCost), sub: "locked for now" }]
        : [{ label: "Worth", value: usdShort(value), sub: since === null ? "first round" : `${since >= 0 ? "+" : "−"}${Math.abs(Math.round(since * 100))}% since last round` }, { label: "Sales a week", value: usdShort(revenueWeek(st)) }, { label: "Score", value: sc, sub: `needs ${want}` }]} />}
      <section className="stack">
        {!active && <div className="card lines"><div className="line"><IconTile name={st.status === "bust" ? "heartbreak" : st.status === "sold" ? "handshake" : "bell"} tone={st.status === "bust" ? "neg" : "gold"} /><span className="grow"><b>{END[st.status]}</b><small className="muted">{st.exit ? `For ${usdShort(st.exit.value)} in all; you paid ${usdShort(st.yourCost)}` : `You paid ${usdShort(st.yourCost)}`}</small></span><span className="right"><b>{usd0(st.exit?.yours ?? 0)}</b><small className="muted">for you</small></span></div>
          {!!st.exit?.kept && !!st.exit.listedId && !!game.exchange?.companies[st.exit.listedId] && <Item icon="exchange" tone="blue" title="Your shares on the exchange" sub={`You kept ${pct1(st.exit.kept)} that day`} onClick={() => open({ kind: "listed", listedId: st.exit!.listedId! })} />}</div>}
        {st.round && active && <div className="card highlight">
          <Head icon="money" tone="gold" end={<small className="muted">closes {closes(Math.max(0, st.round.closesWeek - game.week))}</small>}>{STAGES[st.round.stage]} round</Head>
          <Facts rows={[["They ask for", usdShort(st.round.raise)], ["Worth with that money", usdShort(postMoney(st.round))], ["Will it fill?", chance(sc, want)[0], chance(sc, want)[1]]]} />
          {!packagesLeft(st).length && <BuyButtons st={st} />}<KeepPart st={st} /></div>}
        {active && seats > 0 && !st.listing && <BoardCard companyId={st.id} />}
        <div className="card">
          <Head icon="chart" tone="violet" end={<Ring value={sc} tone={sc >= want ? "var(--pos)" : "var(--caramel)"} />}>How it is doing</Head>
          <Radar st={st} /><MeterBars st={st} />
          <p className="tiny muted">The next round needs a score of {want}. Traction is how fast customers come, runway how long the money lasts. Dashed line: last quarter.</p>
        </div>
        <div className="card">
          <Head icon="wallet" tone="green">The money</Head>
          {active && <Bar label="Money left" value={netBurn(st) <= 0 ? 1 : runwayWeeks(st) / 78} word={netBurn(st) <= 0 ? "profit" : plural(runwayWeeks(st), "week")} color={netBurn(st) > 0 && runwayWeeks(st) < 13 ? "var(--neg)" : "var(--green)"} />}
          <Facts rows={[["In the bank", usdShort(st.cash)], ["Sales a week", usd0(revenueWeek(st))], ["Costs a week", usd0(st.burn)], ["Raised so far", `${usdShort(st.raised)} in ${plural(st.roundsClosed.length, "round")}`]]} />
        </div>
        <div className="card"><strong>Who owns it</strong>
          <div className="sharebar">{holders.map(([h, n], i) => <i key={h} style={{ width: pct1(n / st.sharesOutstanding), background: h === game.holdingId ? "var(--accent)" : COLORS[i % 6] }} />)}</div>
          <div className="share-legend small">{holders.map(([h, n], i) => <span key={h}><i style={{ background: h === game.holdingId ? "var(--accent)" : COLORS[i % 6] }} />{holderName(h)} {pct1(n / st.sharesOutstanding)}</span>)}</div>
          {active && <p className="tiny muted">{k >= 0.5 ? "You control this company." : seats ? `Control comes at 50%.` : "A board seat comes at 10%, control at 50%."}{k > 0 && ` Your help adds ${Math.round(exitBonus(game, st) * 100)}% to the price when it is sold.`}{st.board.votes ? ` The board followed you ${st.board.passed} of ${st.board.votes} times.` : ""}</p>}
        </div>
        {st.board.log.length > 0 && <div className="card"><strong>What happened</strong>{st.board.log.slice(0, 4).map((l) => <p key={l.week + l.text} className="small"><span className="muted">{weekToDate(l.week)}</span> {l.text}</p>)}</div>}
      </section>
    </PlaceFrame>
  );
}
