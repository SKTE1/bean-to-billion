import { useMemo, useState } from "react";
import { challenger, rivals, LISTED_SECTORS, SECTORS, activeFunds, groupCompanies, groupParts, worthSplit, yourFundValue, listedSeats, listedStakes, debtOf, netWorth, netWorthParts, ownMarketCap, richView, stakeOf, startupSeats, startupStakes, valuation, type GameState, type WorthId } from "@b2b/engine";
import { SheetBar } from "./SheetBar";
import { useApp, type Place } from "../store";
import { usd0, usdShort } from "../lib/format";
import { Sparkline } from "./Sparkline";
import { Icon, IconTile } from "../ui/Icon";
import { Portrait } from "../ui/Portrait";
import { Logo } from "./OutcomeSheet";
import { Item, plural } from "../places/parts";
import { WORTH, sisters } from "./worth";
import { NextPart } from "./NewPart";

const pct = (x: number) => `${Math.round(x * 1000) / 10}%`;
const part = (x: number) => (x > 0 && x < 0.005 ? "<1%" : `${Math.round(x * 100)}%`);
interface Slice { id: WorthId; value: number }

/** Everything you own as a ring. Big parts carry their picture; a tap on a part shows what it is. */
function Donut({ slices, total, on, onPick }: { slices: Slice[]; total: number; on?: WorthId; onPick: (id: WorthId) => void }) {
  const R = 60, W = 19, C = 2 * Math.PI * R, gap = slices.length > 1 ? 1.8 : 0;
  let off = 0;
  const arcs = slices.map((p) => { const len = (p.value / total) * C, mid = ((off + len / 2) / C) * 2 * Math.PI - Math.PI / 2, a = { ...p, len, off, x: 70 + R * Math.cos(mid), y: 70 + R * Math.sin(mid) }; off += len; return a; });
  return (
    <svg viewBox="0 0 140 140" role="img" aria-label={`Net worth: ${slices.map((p) => `${WORTH[p.id].label} ${part(p.value / total)}`).join(", ")}`}>
      <circle cx="70" cy="70" r={R} fill="none" stroke="var(--surface-2)" strokeWidth={W} />
      {arcs.map((a) => <circle key={a.id} className={on && on !== a.id ? "dim" : ""} cx="70" cy="70" r={R} fill="none" stroke={`var(--w-${a.id})`} strokeWidth={W} strokeDasharray={`${Math.max(0.8, a.len - gap)} ${C}`} strokeDashoffset={-a.off} transform="rotate(-90 70 70)" onClick={() => onPick(a.id)} />)}
      {arcs.filter((a) => a.len > 17).map((a) => <g key={a.id} className={`w-ink w-${a.id} ${on && on !== a.id ? "dim" : ""}`} transform={`translate(${a.x - 6.5} ${a.y - 6.5})`}><Icon name={WORTH[a.id].icon} size={13} /></g>)}
    </svg>
  );
}

/** What you own in one look: every part of the group, and what you hold outside it. */
function WorthCard({ game, change }: { game: GameState; change: number }) {
  const [on, setOn] = useState<WorthId>(), { group, outside } = useMemo(() => worthSplit(game), [game]), co = game.entities[game.mainCompanyId]!, total = netWorth(game), mine = stakeOf(co, game.holdingId);
  // On the exchange your part counts at the price of the share; the bank looks at what the group is worth.
  const gap = useMemo(() => { const worth = valuation(game).equity, cap = ownMarketCap(game); return cap > 0 && Math.abs(cap / worth - 1) > 0.08 ? { worth, cap } : null; }, [game]);
  const ring = [...group, ...outside].filter((p) => p.value > 0), plus = ring.reduce((a, p) => a + p.value, 0) || 1, all = group.reduce((a, p) => a + p.value, 0), pick = (id: WorthId) => setOn(on === id ? undefined : id), hit = ring.find((p) => p.id === on);
  const row = (p: Slice) => <button key={p.id} className={on === p.id ? "on" : ""} aria-pressed={on === p.id} onClick={() => pick(p.id)}><i className={`w-ink w-${p.id}`} style={{ background: `var(--w-${p.id})` }}><Icon name={WORTH[p.id].icon} size={15} /></i>{WORTH[p.id].label}<b>{usdShort(p.value)}</b><small>{part(Math.max(0, p.value) / plus)}</small></button>;
  return (
    <div className="card worth">
      <div className="donut"><Donut slices={ring} total={plus} on={hit?.id} onPick={pick} />
        {hit ? <div><small>{WORTH[hit.id].label}</small><b>{usdShort(hit.value)}</b><small>{part(hit.value / plus)} of all</small></div>
          : <div><small>Worth now</small><b>{usdShort(total)}</b><span className={`trend ${tone(change)}`}><Icon name={change >= 0 ? "up" : "down"} size={13} />{usdShort(Math.abs(change))}</span></div>}</div>
      <div className="worth-list">
        <h4><span>{co.name}{mine < 0.999 && <small>your {pct(mine)}</small>}</span><b>{usdShort(all)}</b><small>{part(Math.max(0, all) / plus)}</small></h4>
        {group.filter((p) => p.value > 0).map(row)}
        {gap && <p className="tiny muted">The exchange pays {usdShort(gap.cap)} for the whole group now, {gap.cap < gap.worth ? "less" : "more"} than the {usdShort(gap.worth)} it is worth by its profit and what it owns. The price moves that way week by week.</p>}
        {outside.some((p) => p.value !== 0) && <><h4><span>Outside the group</span><b>{usdShort(total - all)}</b><small>{part(Math.max(0, total - all) / plus)}</small></h4>{outside.filter((p) => p.value !== 0).map(row)}</>}
      </div>
    </div>
  );
}

/** Your place among the richest people; the whole list is a page of its own. */
function RichList() {
  const game = useApp((s) => s.game)!, v = useMemo(() => richView(game), [game]), set = useApp((s) => s.setSheet), last = v.full.at(-1)!.worth;
  return (
    <button className="menu-item" onClick={() => set({ kind: "rich" })}><IconTile name="crown" tone="gold" />
      <span className="wr-mid"><b>{v.rank ? `Number ${v.rank} on the rich list` : "Rich list"}</b><small>{v.rank === 1 ? "Nobody has more than you" : v.rank && v.above ? `${usdShort(v.gap)} more to pass ${v.above.name}` : `${usdShort(last - v.worth)} more to get on it`}</small></span><Icon name="next" size={18} className="chev" /></button>
  );
}

/** The people who want what you have. */
function Rivals() {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), list = rivals(game), busy = challenger(game);
  return !list.length ? null : (
    <button className="menu-item" onClick={() => { useApp.getState().setSheet(null); open({ kind: "rivals" }); }}><span className="rv-faces">{list.map((m) => <Portrait key={m.id} name={m.name} role="investor" size={36} />)}</span>
      <span className="wr-mid"><b>Your rivals</b><small className={busy ? "neg" : ""}>{busy ? `${busy.name} waits for your answer` : list.map((m) => `${m.you}–${m.them}`).join(" · ")}</small></span><Icon name="next" size={18} className="chev" /></button>
  );
}

const gainText = (x: number) => `${x >= 0 ? "+" : ""}${usdShort(x)}`;
const tone = (x: number) => (x >= 0 ? "pos" : "neg");

/** Your companies: the group as a whole, and every company in it with its worth and last week. */
function Companies({ game }: { game: GameState }) {
  const go = (place: Place) => { useApp.getState().setSheet(null); useApp.getState().open(place); };
  const co = game.entities[game.mainCompanyId]!, v = valuation(game), mine = stakeOf(co, game.holdingId), hist = game.netWorthHistory ?? [], prev = hist.length >= 2 ? hist[hist.length - 2]!.parts[co.id] : undefined;
  const now = netWorthParts(game).find((p) => p.kind === "company")!.value, change = prev !== undefined ? now - prev : 0, profit = co.credit?.weekly.at(-1)?.profit ?? 0, list = sisters(game);
  const open = Object.values(game.shops).filter((s) => s.status === "open" && s.ownerId === co.id), cafes = open.length, brewed = open.reduce((a, s) => a + (s.history.at(-1)?.profit ?? 0), 0), office = profit - brewed, coffee = groupParts(game).find((p) => p.id === "coffee")!.value;
  // The name without the group's own in front: "Bean Co Hotels" is just "Hotels" here.
  const group = `${co.name.replace(/[.\s]+$/, "")} `, short = (name: string) => (name.startsWith(group) ? name.slice(group.length) : name);
  const rows = [{ id: "coffee" as WorthId, name: "Coffee", has: plural(cafes, "café"), worth: coffee, week: brewed, over: undefined, go: () => go({ kind: "office", dept: "today" }) }, ...list.map((x) => ({ ...x, id: x.kind as WorthId, name: short(x.name), go: () => go({ kind: x.kind }) }))].sort((a, b) => b.worth - a.worth);
  return <>
    <div className="card">
      <div className="line">
        <IconTile name="suit" size={44} /><span className="grow"><b>{co.name}</b><small className="muted">{list.length ? "The whole group" : `Coffee · ${plural(cafes, "café")}`}</small></span>
        <span className="right"><b>{usdShort(now)}</b><small className={tone(change)}>{gainText(change)} this week</small></span>
      </div>
      <div className="row between tiny"><span className="muted">You own {pct(mine)} of {usdShort(game.ownListing ? game.ownListing.price * co.sharesOutstanding : v.equity)}{game.ownListing ? ` · ${game.ownListing.ticker}` : ""}</span>{!list.length && <span className={tone(profit)}>{gainText(profit)} last week</span>}</div>
    </div>
    {list.length > 0 && <div className="card lines"><h4 className="worth-in">What is in it{mine < 0.999 && <small className="muted">worth as a whole, not just your part</small>}</h4>
      {rows.map((x) => <Item key={x.id} pic={<Chip id={x.id} />} title={x.name} sub={x.has} right={x.worth ? usdShort(x.worth) : "$0"} note={`${gainText(x.week)} ${x.over ?? "last week"}`} noteTone={tone(x.week)} onClick={x.go} />)}
      {/* What the whole group pays for: it is not the cafés that lose it. */}
      {office !== 0 && <Item icon="suit" tone="muted" title="Head office" sub="Insurance, lawyers, politics" right="" note={`${gainText(office)} last week`} noteTone={tone(office)} onClick={() => go({ kind: "office", dept: "today" })} />}</div>}
  </>;
}
const Chip = ({ id }: { id: WorthId }) => <span className={`w-chip w-ink w-${id}`} style={{ background: `var(--w-${id})` }} aria-hidden><Icon name={WORTH[id].icon} size={21} /></span>;

/** Your personal wealth: companies, wallet, other holdings. Opened from the avatar button. */
export function NetWorthSheet() {
  const game = useApp((s) => s.game)!;
  const close = () => useApp.getState().setSheet(null);
  const holding = game.entities[game.holdingId]!;
  const total = netWorth(game);
  const hist = game.netWorthHistory ?? [];
  const last = hist.at(-1)?.total ?? total;
  const prev = hist.length >= 2 ? hist[hist.length - 2]!.total : last;
  const change = last - prev;
  const interest = holding.credit?.weekly.at(-1)?.interest ?? 0;
  const stakes = startupStakes(game).filter((x) => x.st.status === "active");
  const shares = listedStakes(game);
  const open = useApp((s) => s.open);
  return (
    <div className="sheet-backdrop" onClick={close}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <SheetBar title="Net worth" subtitle={game.playerName} onClose={close} />
        <WorthCard game={game} change={change} />
        {hist.length >= 3 && <div className="card"><span className="small muted">The last {Math.min(hist.length, 104)} weeks</span><Sparkline values={hist.map((h) => h.total)} /></div>}
        <NextPart />
        <RichList />
        <Rivals />
        <button className="menu-item" onClick={() => useApp.getState().setSheet({ kind: "money" })}><IconTile name="wallet" tone="teal" /><span className="wr-mid"><b>Your money, week by week</b><small>What came in and went out, five weeks back</small></span><Icon name="next" size={18} className="chev" /></button>
        <button className="menu-item" onClick={() => useApp.getState().setSheet({ kind: "stats" })}><IconTile name="chart" tone="blue" /><b className="grow">Statistics and timeline</b><Icon name="next" size={18} className="chev" /></button>

        <h3>Your companies</h3>
        <Companies game={game} />
        {groupCompanies(game).map(({ c, value, profitQ }) => (
          <div className="card" key={c.id}>
            <div className="line">
              <Logo logo={c.logo} /><span className="grow"><b>{c.name}</b><small className="muted">{LISTED_SECTORS[c.sector].label} · group company</small></span>
              <span className="right"><b>{usdShort(value)}</b><small className={tone(profitQ)}>{gainText(Math.round(profitQ / 13))} a week</small></span>
            </div>
            <div className="row between tiny"><span className="muted">You own 100% · cost {usdShort(c.yourCost)}</span><span className="pos">Profit paid to you {usdShort(c.yourDividends)}</span></div>
          </div>
        ))}

        <h3>Your money</h3>
        <div className="card">
          <div className="line"><IconTile name="wallet" tone="gold" /><span className="grow"><b>Wallet</b><small className="muted">Your own cash. Dividends land here.</small></span><b>{usd0(holding.ledger.cash)}</b></div>
          <div className="row between small"><span className="muted">Bank debt</span><span>{usd0(debtOf(holding))}</span></div>
          <div className="row between small"><span className="muted">Interest last week</span><span>{usd0(interest)}</span></div>
          <div className="row between small"><span className="muted">Dividends received so far</span><span className="pos">{usd0(game.ownership?.dividendsPaid ? Math.round(game.ownership.dividendsPaid * stakeOf(game.entities[game.mainCompanyId]!, game.holdingId)) : 0)}</span></div>
        </div>

        <h3>Your other holdings</h3>
        <div className="card lines">
          <div className="line"><IconTile name="exchange" tone="blue" size={36} /><span className="grow"><b>Listed companies</b><small className="muted">{shares.length} stake{shares.length === 1 ? "" : "s"}</small></span><b>{usdShort(shares.reduce((a, x) => a + x.value, 0))}</b></div>
          {activeFunds(game).length > 0 && <div className="line"><IconTile name="fund" tone="violet" size={36} /><span className="grow"><b>Funds you run</b><small className="muted">{activeFunds(game).length}, your part</small></span><b>{usdShort(activeFunds(game).reduce((a, f) => a + yourFundValue(game, f), 0))}</b></div>}
          <div className="line"><IconTile name="hub" tone="rose" size={36} /><span className="grow"><b>Startups</b><small className="muted">{stakes.length} stake{stakes.length === 1 ? "" : "s"}</small></span><b>{usdShort(stakes.reduce((a, x) => a + x.value, 0))}</b></div>
        </div>
        {shares.map(({ c, stake, cost, value, gain }) => (
          <button key={c.id} className="card plain" onClick={() => { close(); open({ kind: "listed", listedId: c.id }); }}>
            <div className="line"><Logo logo={c.logo} size={40} /><span className="grow"><b>{c.name}</b>{c.board.meeting && listedSeats(game, c) > 0 && <span><span className="badge">Meeting waits</span></span>}<small className="muted">{pct(stake)} · cost {usdShort(cost)}</small></span><span className="right"><b>{usdShort(value)}</b><small className={tone(gain)}>{gainText(gain)}</small></span></div>
            <small className="tiny muted">Can be sold any time on the exchange</small>
          </button>
        ))}
        {stakes.map(({ st, stake, cost, value, gain }) => (
          <button key={st.id} className="card plain" onClick={() => { close(); open({ kind: "startup", startupId: st.id }); }}>
            <div className="line"><IconTile name={SECTORS[st.sector].icon} tone="violet" /><span className="grow"><b>{st.name}</b>{st.board.meeting && startupSeats(game, st) > 0 && <span><span className="badge">Meeting waits</span></span>}<small className="muted">{pct(stake)} · cost {usdShort(cost)}</small></span><span className="right"><b>{usdShort(value)}</b><small className={tone(gain)}>{gainText(gain)}{cost ? ` (${gain >= 0 ? "+" : ""}${Math.round((gain / cost) * 100)}%)` : ""}</small></span></div>
            <span className="meter thin"><span style={{ width: `${Math.min(100, cost ? (value / cost) * 50 : 0)}%`, background: gain >= 0 ? "var(--pos)" : "var(--neg)" }} /></span>
            <small className="tiny muted"><Icon name="lock" size={14} /> Locked until an exit</small>
          </button>
        ))}
      </div>
    </div>
  );
}
