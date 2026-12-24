import { useState } from "react";
import { groupMoney, waitsForYou } from "@b2b/engine";
import {
  DEMO_EVERY, SECTORS, STAGES, canLead, exitBonus, meters, netBurn, packageNow, packageOptions, packagePrice, packagesLeft, postMoney, proRataPrice, revenueWeek, roundBar, roundLeft, runwayWeeks,
  score, stakeIn, startupSeats, startupStakes, startupValue, weekToDate, type MeterId, type Startup, type StartupSector,
} from "@b2b/engine";
import { useApp } from "../store";
import { BoardCard } from "../components/BoardSheets";
import { MeterBars } from "../components/MeterBars";
import { Toggle } from "../components/ShopCards";
import { PlaceFrame } from "../components/PlaceFrame";
import { usd0 } from "../lib/format";
import { Icon, IconTile, type Tone } from "../ui/Icon";
import { Portrait } from "../ui/Portrait";
import { Alerts, Bar, Empty, Facts, Glance, Head, Item, Ring, Tabs, goodBad, plural, signed, usdShort } from "./parts";

const pct1 = (x: number) => `${+(x * 100).toFixed(1)}%`;
const SECTOR: Record<StartupSector, { icon: string; tone: Tone }> = {
  food: { icon: "salad", tone: "green" }, fintech: { icon: "card", tone: "blue" }, health: { icon: "health", tone: "rose" }, climate: { icon: "leaf", tone: "green" },
  ai: { icon: "ai", tone: "violet" }, logistics: { icon: "box", tone: "gold" }, consumer: { icon: "cart", tone: "rose" }, proptech: { icon: "homes", tone: "teal" },
};
/** The five marks, named as in the board's papers. */
const MARKS: [MeterId, string][] = [["team", "Team"], ["product", "Product"], ["market", "Market"], ["traction", "Traction"], ["runway", "Runway"]];
const runway = (st: Startup) => (netBurn(st) <= 0 ? "makes a profit" : `money for ${plural(runwayWeeks(st), "week")}`);
const closes = (w: number) => (w ? `in ${plural(w, "week")}` : "this week");
const need = (st: Startup) => roundBar(st.round?.stage ?? st.stage);

/** How far a startup is: seed to growth, as steps. */
const Steps = ({ stage }: { stage: number }) => <span className="pg-steps" role="img" aria-label={`Stage ${stage + 1} of ${STAGES.length}`}>{STAGES.map((s, i) => <i key={s} className={i < stage ? "done" : i === stage ? "now" : ""} />)}</span>;

function InvestButtons({ st }: { st: Startup }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), r = st.round!, wallet = groupMoney(game), keep = Math.min(proRataPrice(game, st), roundLeft(r)), options = packageOptions(st);
  // The last package can be larger than what the round still sells: then you buy the rest.
  const packs = options.map((p) => { const i = r.packages.indexOf(p), price = i < 0 ? packageNow(r, p) : packagePrice(r, p); return { p, price, taken: i >= 0, part: i < 0 ? price / postMoney(r) : r.parts?.[i] ?? p, rest: i < 0 && price < packagePrice(r, p) }; });
  const poor = packs.some((x) => !x.taken && x.price > wallet), full = roundLeft(r) <= 0;
  return (
    <>
      <div className="pg-picks" style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}>
        {packs.map(({ p, price, taken, part, rest }) => (
          <button key={p} className={taken ? "on" : ""} disabled={taken || full || price > wallet} onClick={() => act({ type: "investStartup", startupId: st.id, how: { kind: "package", pct: p } })}>
            <b>{taken ? <><Icon name="check" size={15} /> {pct1(part)} is yours</> : full ? "Sold out" : `Buy ${rest ? "the last " : ""}${pct1(part)}`}</b><small>{taken ? usdShort(Math.round(part * postMoney(r))) : full ? "you have it all" : usdShort(price)}</small></button>))}
      </div>
      {keep > 0 && !r.proRata && <>
        <div className="pg-two">
          <button className="btn small ghost" disabled={keep > wallet} onClick={() => act({ type: "investStartup", startupId: st.id, how: { kind: "proRata", mult: 1 } })}>Keep my part<span className="btn-sub">{usdShort(keep)}</span></button>
          {canLead(game, st) && <button className="btn small ghost" disabled={keep * 2 > wallet} onClick={() => act({ type: "investStartup", startupId: st.id, how: { kind: "proRata", mult: 2 } })}>Lead with double<span className="btn-sub">{usdShort(keep * 2)}</span></button>}
        </div>
        <p className="tiny muted">New shares make your part smaller, unless you buy along.</p></>}
      {poor && !full && <p className="small neg">You have only {usdShort(Math.max(0, wallet))}.</p>}
    </>
  );
}

function RoundCard({ st }: { st: Startup }) {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), r = st.round!, sc = Math.round(score(st)), want = need(st), mine = stakeIn(st, game.holdingId), weeks = Math.max(0, r.closesWeek - game.week);
  return (
    <div className="card pg-startup">
      <button className="plain line" onClick={() => open({ kind: "startup", startupId: st.id })}>
        <IconTile name={SECTOR[st.sector].icon} tone={SECTOR[st.sector].tone} size={48} />
        <span className="grow"><b>{st.name}</b><small className="muted">{STAGES[r.stage]} · {SECTORS[st.sector].label}</small><Steps stage={r.stage} /></span>
        <Ring value={sc} tone={sc >= want ? "var(--pos)" : "var(--caramel)"} label={`Score ${sc}, needs ${want}`} /><Icon name="next" size={16} className="chev" />
      </button>
      <div className="pg-quote"><Portrait name={st.founder} role="founder" size={38} /><p>{st.pitch}<small>{st.founder}</small></p></div>
      <div className="facts pg-three"><div className="fact"><small>Worth</small><b>{usdShort(r.preMoney)}</b></div><div className="fact"><small>Asks for</small><b>{usdShort(r.raise)}</b></div><div className="fact"><small>Closes</small><b className={weeks <= 1 ? "warn-text" : ""}>{closes(weeks)}</b></div></div>
      <p className="small"><Icon name={sc >= want ? "check" : "warning"} size={15} className={sc >= want ? "pos" : "warn-text"} /> {sc >= want ? `Scores ${sc}: investors want in at ${want}` : `Scores ${sc}, investors want ${want}: this round may fail`} · {st.risk === "moonshot" ? "all or nothing" : "steady"} · {runway(st)}{mine > 0 && <> · <b className="you-text">you own {pct1(mine)}</b></>}</p>
      <InvestButtons st={st} />
    </div>
  );
}

const END = { bust: "Shut down", sold: "Sold", listed: "On the exchange" } as Record<string, string>;
export function HubPlace() {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), act = useApp((s) => s.act), stakes = startupStakes(game), [tab, setTab] = useState<"rounds" | "yours">("rounds");
  const wallet = groupMoney(game), demoIn = Math.max(0, (game.hub?.nextDemoWeek ?? 0) - game.week), demo = demoIn ? `Next pitch day in ${plural(demoIn, "week")}` : "Pitch day is this week";
  const rounds = Object.values(game.startups ?? {}).filter((x) => x.status === "active" && x.round)
    // Shares still for sale first, then the rounds that close soonest.
    .sort((a, b) => Number(packagesLeft(b).length > 0) - Number(packagesLeft(a).length > 0) || a.round!.closesWeek - b.round!.closesWeek), left = rounds.filter((x) => packagesLeft(x).length > 0).length;
  const live = stakes.filter((x) => x.st.status === "active"), over = stakes.filter((x) => x.st.status !== "active"), seated = live.filter((x) => startupSeats(game, x.st) > 0), waiting = seated.filter((x) => waitsForYou(x.st.board)), held = live.reduce((a, x) => a + x.value, 0);
  const poor = live.filter(({ st }) => netBurn(st) > 0 && runwayWeeks(st) < 12).sort((a, b) => runwayWeeks(a.st) - runwayWeeks(b.st))[0];
  // Soonest board meeting first; those without a seat last.
  const meetIn = (st: Startup) => (startupSeats(game, st) === 0 ? 1e5 : 0) + (st.board.meeting && startupSeats(game, st) > 0 ? -1 : st.board.nextMeetingWeek - game.week);
  const auto = !!game.hub?.autoVote, nowOpen = seated.filter((x) => x.st.board.meeting && !waitsForYou(x.st.board)).length, own = seated.filter((x) => !x.st.board.autoVote).map((x) => x.st.name);
  const go = (st: Startup) => open({ kind: "startup", startupId: st.id });
  return (
    <PlaceFrame title="Startup hub" subtitle={`${usdShort(wallet)} to invest · ${demo.toLowerCase()}`} icon="hub">
      {stakes.length > 0 && <Glance tone="violet" items={[{ label: "Your startups", value: usdShort(held), sub: `${live.length} running` }, { label: "Put in", value: usdShort(game.hub?.invested ?? 0), sub: "so far" }, { label: "Paid out", value: usdShort(game.hub?.returned ?? 0), sub: "when sold or listed" }]} />}
      <Tabs value={tab} onPick={setTab} options={[["rounds", "Looking for money", left ? `${left} with shares left` : rounds.length], ["yours", "Yours", waiting.length ? `${plural(waiting.length, "meeting")}` : live.length]]} />
      {tab === "rounds" ? <section className="stack">
        {!stakes.length && <p className="small muted">Buy a part of a young company. When it is sold or goes to the exchange, your part pays out; until then the money is locked, and some never make it.</p>}
        {rounds.map((st) => <RoundCard key={st.id} st={st} />)}
        {!rounds.length && <Empty icon="calendar" title={demo}>Founders pitch here every {DEMO_EVERY} weeks.</Empty>}
        <p className="tiny muted">The ring is the score out of 100. A round only fills when investors like the score, and a better score makes the startup worth more.</p>
      </section> : <section className="stack">
        <Alerts list={[...waiting.slice(0, 3).map(({ st }) => ({ icon: "vote", tone: "gold" as Tone, title: `${st.name}: the board waits for you`, sub: "Read and vote", go: () => go(st) })), !!poor && { icon: "hourglass", tone: "neg" as Tone, title: `${poor.st.name} is running out of money`, sub: `Money for ${plural(runwayWeeks(poor.st), "week")}`, go: () => go(poor.st) }]} />
        {live.length > 0 && <div className="card lines"><div className="set-row"><IconTile name="vote" tone="violet" /><span className="grow"><b>Meetings go on without me</b><small>{!auto ? "Your seats then follow management, at all your startups." : own.length ? `Management decides, but you still vote at ${own.join(" and ")}.` : nowOpen ? `Management decides. ${nowOpen === 1 ? "The open meeting goes" : `The ${nowOpen} open meetings go`} ahead this week. You still vote on a sale.` : "Management decides. Only when someone wants to buy a whole startup, you still vote."}</small></span><Toggle on={auto} onChange={(on) => act({ type: "setStartupsAutoVote", on })} /></div></div>}
        {live.length > 0 && <div className="card lines">{[...live].sort((a, b) => meetIn(a.st) - meetIn(b.st)).map(({ st, value }) => { const gain = value - st.yourCost, seats = startupSeats(game, st), w = Math.max(0, st.board.nextMeetingWeek - game.week); return (
          <Item key={st.id} {...SECTOR[st.sector]} title={st.name} sub={<>{STAGES[st.stage]} · {pct1(stakeIn(st, game.holdingId))}<br />{seats ? (st.board.meeting ? (waitsForYou(st.board) ? "meeting now" : "board this week") : w ? `board in ${plural(w, "week")}` : "board this week") : "no seat"}</>} right={usdShort(value)} note={signed(gain)} noteTone={goodBad(gain)} onClick={() => go(st)} />); })}</div>}
        {over.length > 0 && <><h3>How the others ended</h3><div className="card lines">{over.map(({ st }) => { const got = st.exit?.yours ?? 0; return <Item key={st.id} icon={st.status === "bust" ? "heartbreak" : st.status === "sold" ? "handshake" : "bell"} tone={st.status === "bust" ? "muted" : "gold"} title={st.name} sub={END[st.status]} right={usdShort(got)} note={signed(got - st.yourCost)} noteTone={goodBad(got - st.yourCost)} onClick={() => go(st)} />; })}</div></>}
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
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), st = game.startups?.[startupId], back = () => open({ kind: "hub" });
  if (!st) return <PlaceFrame title="Startup" onBack={back}><Empty icon="hub" title="Not here any more">This startup found its money somewhere else.</Empty></PlaceFrame>;
  const S = SECTOR[st.sector], k = stakeIn(st, game.holdingId), value = startupValue(st), seats = startupSeats(game, st), sc = Math.round(score(st)), want = need(st), active = st.status === "active", mine = Math.round(value * k), since = st.lastRoundPost ? value / st.lastRoundPost - 1 : null;
  const holders = Object.entries(st.shareholders).sort((a, b) => b[1] - a[1]).slice(0, 6), COLORS = ["var(--gold)", "var(--blue)", "var(--violet)", "var(--teal)", "var(--green)", "var(--rose)"];
  const holderName = (h: string) => (h === game.holdingId ? "You" : h === "founder" ? st.founder : h === "angels" ? "First investors" : h === "team" ? "The team" : h.startsWith("round") ? `${STAGES[Number(h.slice(5))]} investors` : game.funds?.[h]?.name ?? h);
  return (
    <PlaceFrame title={st.name} subtitle={`${SECTORS[st.sector].label} · ${STAGES[Math.min(st.stage, STAGES.length - 1)]}`} icon={S.icon} onBack={back}>
      {active && <Glance tone={S.tone} items={k > 0 ? [{ label: "Your part", value: pct1(k), sub: seats ? `${seats} of 5 seats` : "no seat yet" }, { label: "Worth", value: usdShort(mine), sub: `paid ${usdShort(st.yourCost)}` }, { label: "Result", value: signed(mine - st.yourCost), tone: goodBad(mine - st.yourCost), sub: "locked for now" }]
        : [{ label: "Worth", value: usdShort(value), sub: since === null ? "first round" : `${since >= 0 ? "+" : "−"}${Math.abs(Math.round(since * 100))}% since last round` }, { label: "Sales a week", value: usdShort(revenueWeek(st)) }, { label: "Score", value: sc, sub: `needs ${want}` }]} />}
      <section className="stack">
        {!active && <div className="card lines"><Item icon={st.status === "bust" ? "heartbreak" : st.status === "sold" ? "handshake" : "bell"} tone={st.status === "bust" ? "neg" : "gold"} title={END[st.status]} sub={st.exit ? `For ${usdShort(st.exit.value)} in all; you paid ${usdShort(st.yourCost)}` : `You paid ${usdShort(st.yourCost)}`} right={usd0(st.exit?.yours ?? 0)} note="for you" /></div>}
        <div className="card pg-startup"><div className="pg-quote"><Portrait name={st.founder} role="founder" size={46} /><p>{st.pitch}<small>{st.founder}, founder</small></p></div></div>
        {st.round && active && <div className="card highlight">
          <Head icon="money" tone="gold" end={<small className="muted">closes {closes(Math.max(0, st.round.closesWeek - game.week))}</small>}>{STAGES[st.round.stage]} round</Head>
          <Facts rows={[["They ask for", usdShort(st.round.raise)], ["Worth with that money", usdShort(postMoney(st.round))]]} />
          <InvestButtons st={st} /></div>}
        {active && seats > 0 && <BoardCard companyId={st.id} />}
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
