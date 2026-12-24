import { monumentsResult, buildings, propertyValue, diningValue, LISTED_SECTORS, SECTORS, activeFunds, groupCompanies, yourFundValue, listedSeats, listedStakes, debtOf, netWorth, netWorthParts, stakeOf, startupSeats, startupStakes, valuation, type GameState } from "@b2b/engine";
import { SheetBar } from "./SheetBar";
import { useApp } from "../store";
import { usd0, usdShort } from "../lib/format";
import { Sparkline } from "./Sparkline";
import { Icon, IconTile } from "../ui/Icon";
import { Portrait } from "../ui/Portrait";
import { Logo } from "./OutcomeSheet";

const COLORS = ["var(--accent)", "var(--teal)", "var(--butter)", "var(--violet)", "var(--rose)", "var(--blue)"];
const pct = (x: number) => `${Math.round(x * 1000) / 10}%`;

function Donut({ parts }: { parts: { label: string; value: number }[] }) {
  const pos = parts.filter((p) => p.value > 0);
  const total = pos.reduce((a, p) => a + p.value, 0) || 1;
  const r = 62, c = 2 * Math.PI * r, gap = pos.length > 1 ? 1.6 : 0;
  let off = 0;
  return (
    <svg viewBox="0 0 140 140" role="img" aria-label="Net worth by holding">
      <circle cx="70" cy="70" r={r} fill="none" stroke="var(--surface-2)" strokeWidth="13" />
      {pos.map((p, i) => {
        const len = (p.value / total) * c;
        const el = <circle key={p.label} cx="70" cy="70" r={r} fill="none" stroke={COLORS[i % COLORS.length]} strokeWidth="13" strokeDasharray={`${Math.max(0.8, len - gap)} ${c}`} strokeDashoffset={-off} transform="rotate(-90 70 70)" />;
        off += len;
        return el;
      })}
    </svg>
  );
}

const FIRST = ["Aurelio", "Bettina", "Cyrus", "Dagny", "Emeric", "Fenna", "Gideon", "Hollis", "Imara", "Jules", "Katya", "Lorcan", "Mireille", "Nikolai", "Odile", "Pascal", "Quinn", "Rosalind", "Soren", "Tamsin"];
const LAST = ["Achterberg", "Blackwood", "Castellane", "Drummond", "Esterházy", "Falkenrath", "Greystone", "Harrow", "Ivanova", "Juniper", "Kestrel", "Lindqvist", "Montclair", "Northcote", "Ostrander", "Pemberton", "Quillfeather", "Ravenscroft", "Sallow", "Thornbury"];
/** 300 fictional fortunes from about $180B down to $1.2B. */
const RICH = Array.from({ length: 300 }, (_, i) => ({
  name: `${FIRST[(i * 7) % FIRST.length]} ${LAST[(i * 13 + 3) % LAST.length]}`,
  worth: Math.round(18_000_000_000_000 * Math.pow(1_200 / 180_000, i / 299)),
}));

function RichList({ worth }: { worth: number }) {
  const rank = RICH.findIndex((r) => worth > r.worth);
  const gap = RICH[299]!.worth - worth;
  return (
    <>
      <h3>Rich list</h3>
      <div className="card lines">
        <div className="line"><IconTile name="trophy" tone="gold" /><span className="grow">{rank === -1 ? <><b>Not in the top 300 yet</b><small className="muted">{usdShort(gap)} more to get in</small></> : <><b>You are number {rank + 1}</b><small className="muted">of the 300 richest</small></>}</span></div>
        {RICH.slice(0, 3).map((r, i) => <div key={r.name} className="line"><span className="rank">{i + 1}</span><Portrait name={r.name} role="investor" size={36} /><span className="grow"><b>{r.name}</b></span><b>{usdShort(r.worth)}</b></div>)}
      </div>
    </>
  );
}

const gainText = (x: number) => `${x >= 0 ? "+" : ""}${usdShort(x)}`;
const tone = (x: number) => (x >= 0 ? "pos" : "neg");

function companyCard(game: GameState) {
  const co = game.entities[game.mainCompanyId]!;
  const v = valuation(game);
  const mine = stakeOf(co, game.holdingId);
  const hist = game.netWorthHistory ?? [];
  const prev = hist.length >= 2 ? hist[hist.length - 2]!.parts[co.id] : undefined;
  const now = netWorthParts(game).find((p) => p.kind === "company")!.value;
  const change = prev !== undefined ? now - prev : 0;
  const profit = co.credit?.weekly.at(-1)?.profit ?? 0;
  const cafes = Object.values(game.shops).filter((s) => s.status === "open" && s.ownerId === co.id).length;
  return (
    <div className="card" key={co.id}>
      <div className="line">
        <IconTile name="cup" size={44} /><span className="grow"><b>{co.name}</b><small className="muted">Coffee · {cafes} café{cafes === 1 ? "" : "s"}</small></span>
        <span className="right"><b>{usdShort(now)}</b><small className={tone(change)}>{gainText(change)} this week</small></span>
      </div>
      <div className="row between tiny"><span className="muted">You own {pct(mine)} of {usdShort(game.ownListing ? game.ownListing.price * co.sharesOutstanding : v.equity)}{game.ownListing ? ` · ${game.ownListing.ticker}` : ""}</span><span className={profit >= 0 ? "pos" : "neg"}>Profit last week {usd0(profit)}</span></div>
    </div>
  );
}

/** Your personal wealth: companies, wallet, other holdings. Opened from the avatar button. */
export function NetWorthSheet() {
  const game = useApp((s) => s.game)!;
  const close = () => useApp.getState().setSheet(null);
  const holding = game.entities[game.holdingId]!;
  const parts = netWorthParts(game);
  const total = netWorth(game), plus = parts.reduce((a, p) => a + Math.max(0, p.value), 0) || 1;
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
        <div className="card worth">
          <div className="donut"><Donut parts={parts} /><div><small>Worth now</small><b>{usdShort(total)}</b><span className={`trend ${tone(change)}`}><Icon name={change >= 0 ? "up" : "down"} size={13} />{usdShort(Math.abs(change))}</span></div></div>
          <div className="worth-list">
            {parts.map((p) => { const at = parts.filter((x) => x.value > 0).indexOf(p); return <div key={p.id}><span className="swatch" style={{ background: at < 0 ? "var(--line)" : COLORS[at % COLORS.length] }} />{p.label}<b>{usdShort(p.value)}</b><small>{Math.round((Math.max(0, p.value) / plus) * 100)}%</small></div>; })}
          </div>
        </div>
        {hist.length >= 3 && <div className="card"><span className="small muted">The last {Math.min(hist.length, 104)} weeks</span><Sparkline values={hist.map((h) => h.total)} /></div>}
        <button className="menu-item" onClick={() => useApp.getState().setSheet({ kind: "stats" })}><IconTile name="chart" tone="blue" /><b className="grow">Statistics and timeline</b><Icon name="next" size={18} className="chev" /></button>

        <h3>Your companies</h3>
        {companyCard(game)}
        {game.property && (() => { const d = game.entities[game.property.companyId]!; const bs = buildings(game); const p = bs.reduce((x, b) => x + (b.history.at(-1)?.noi ?? 0), 0) + monumentsResult(game), sights = Object.keys(game.monuments?.owned ?? {}).length; return (
          <button className="card plain" onClick={() => { useApp.getState().setSheet(null); useApp.getState().open({ kind: "property" }); }}>
            <div className="line"><IconTile name="property" tone="blue" size={44} /><span className="grow"><b>{d.name}</b><small className="muted">Property · {bs.length}{sights ? `, ${sights} monument${sights === 1 ? "" : "s"}` : ""}</small></span>
              <span className="right"><b>{usdShort(propertyValue(game))}</b><small className={tone(p)}>{usd0(p)} last week</small></span></div>
            <small className="tiny muted">Owned by {game.entities[game.mainCompanyId]!.name} and counted in its value</small>
          </button>); })()}
        {game.dining && (() => { const d = game.entities[game.dining.companyId]!; const rs = Object.values(game.restaurants ?? {}).filter((r) => r.status !== "closed"); const p = rs.reduce((x, r) => x + (r.history.at(-1)?.profit ?? 0), 0); return (
          <button className="card plain" onClick={() => { useApp.getState().setSheet(null); useApp.getState().open({ kind: "dining" }); }}>
            <div className="line"><IconTile name="restaurant" tone="rose" size={44} /><span className="grow"><b>{d.name}</b><small className="muted">Restaurants · {rs.length}</small></span>
              <span className="right"><b>{usdShort(diningValue(game))}</b><small className={tone(p)}>{usd0(p)} last week</small></span></div>
            <small className="tiny muted">Owned by {game.entities[game.mainCompanyId]!.name} and counted in its value</small>
          </button>); })()}
        {groupCompanies(game).map(({ c, value, profitQ }) => (
          <div className="card" key={c.id}>
            <div className="line">
              <Logo logo={c.logo} /><span className="grow"><b>{c.name}</b><small className="muted">{LISTED_SECTORS[c.sector].label} · group company</small></span>
              <span className="right"><b>{usdShort(value)}</b><small className={tone(profitQ)}>{gainText(profitQ)} a quarter</small></span>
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
        <RichList worth={total} />
      </div>
    </div>
  );
}
