import { buildings, propertyValue, diningValue, LISTED_SECTORS, SECTORS, activeFunds, groupCompanies, yourFundValue, listedSeats, listedStakes, debtOf, netWorth, netWorthParts, stakeOf, startupSeats, startupStakes, valuation, type GameState } from "@b2b/engine";
import { useApp } from "../store";
import { usd0, usdShort } from "../lib/format";
import { Sparkline } from "./Sparkline";

const COLORS = ["#2f6fdf", "#1f8a5b", "#e0a526", "#9b51e0", "#d1453b", "#14a3a3"];
const pct = (x: number) => `${Math.round(x * 1000) / 10}%`;

function Donut({ parts }: { parts: { label: string; value: number }[] }) {
  const pos = parts.filter((p) => p.value > 0);
  const total = pos.reduce((a, p) => a + p.value, 0) || 1;
  const r = 52, c = 2 * Math.PI * r;
  let off = 0;
  return (
    <svg viewBox="0 0 140 140" width="140" height="140" role="img" aria-label="Net worth by holding">
      <circle cx="70" cy="70" r={r} fill="none" stroke="var(--surface-2, #eee)" strokeWidth="18" />
      {pos.map((p, i) => {
        const len = (p.value / total) * c;
        const el = <circle key={p.label} cx="70" cy="70" r={r} fill="none" stroke={COLORS[i % COLORS.length]} strokeWidth="18" strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-off} transform="rotate(-90 70 70)" />;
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
    <div className="card">
      <div className="row between"><strong>🏆 Rich list</strong><span className="tiny muted">top 300</span></div>
      {rank === -1
        ? <p className="small">You are not among the 300 richest yet. <span className="muted">{usdShort(gap)} more to get in.</span></p>
        : <p className="small">You are <b>#{rank + 1}</b> of the 300 richest.</p>}
      {RICH.slice(0, 3).map((r, i) => <div key={r.name} className="row between tiny"><span>#{i + 1} {r.name}</span><span>{usdShort(r.worth)}</span></div>)}
    </div>
  );
}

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
      <div className="row between">
        <span className="row"><span className="ring" style={{ background: `conic-gradient(#2f6fdf ${mine * 360}deg, var(--line) 0)` }}><span>☕</span></span><span><b>{co.name}</b><br /><small className="muted">Coffee · {cafes} café{cafes === 1 ? "" : "s"}</small></span></span>
        <span className="right"><b>{usdShort(now)}</b><br /><small className={change >= 0 ? "pos" : "neg"}>{change >= 0 ? "+" : ""}{usdShort(change)} this week</small></span>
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
        <div className="sheet-grip" />
        <div className="row between"><div><h2>Net worth</h2><small className="muted">{game.playerName}</small></div><button className="link" onClick={close}>Done</button></div>
        <div className="card networth">
          <Donut parts={parts} />
          <div>
            <b className="big">{usdShort(total)}</b>
            <p className={`small ${change >= 0 ? "pos" : "neg"}`}>{change >= 0 ? "▲ +" : "▼ "}{usdShort(change)} this week</p>
            {parts.map((p, i) => <div key={p.id} className="tiny row"><span className="swatch" style={{ background: COLORS[i % COLORS.length] }} />{p.label} · {usdShort(p.value)}</div>)}
          </div>
        </div>
        {hist.length >= 3 && <div className="card"><span className="tiny muted">Net worth, last {Math.min(hist.length, 104)} weeks</span><Sparkline values={hist.map((h) => h.total)} /></div>}
        <RichList worth={total} />
        <button className="btn" onClick={() => useApp.getState().setSheet({ kind: "stats" })}>📊 Statistics & timeline</button>

        <h3>Your companies</h3>
        {companyCard(game)}
        {game.property && (() => { const d = game.entities[game.property.companyId]!; const bs = buildings(game); const p = bs.reduce((x, b) => x + (b.history.at(-1)?.noi ?? 0), 0); return (
          <button className="card plain" onClick={() => { useApp.getState().setSheet(null); useApp.getState().open({ kind: "property" }); }}>
            <div className="row between"><span className="row"><span className="ring" style={{ background: "conic-gradient(#4a6fa5 360deg, var(--line) 0)" }}><span>🏢</span></span><span><b>{d.name}</b><br /><small className="muted">Property · {bs.length} · owned by {game.entities[game.mainCompanyId]!.name}</small></span></span>
              <span className="right"><b>{usdShort(propertyValue(game))}</b><br /><small className={p >= 0 ? "pos" : "neg"}>{usd0(p)} NOI last week</small></span></div>
            <small className="tiny muted">Counted inside your coffee company's value</small>
          </button>); })()}
        {game.dining && (() => { const d = game.entities[game.dining.companyId]!; const rs = Object.values(game.restaurants ?? {}).filter((r) => r.status !== "closed"); const p = rs.reduce((x, r) => x + (r.history.at(-1)?.profit ?? 0), 0); return (
          <button className="card plain" onClick={() => { useApp.getState().setSheet(null); useApp.getState().open({ kind: "dining" }); }}>
            <div className="row between"><span className="row"><span className="ring" style={{ background: "conic-gradient(#8c2f39 360deg, var(--line) 0)" }}><span>🍽️</span></span><span><b>{d.name}</b><br /><small className="muted">Restaurants · {rs.length} · owned by {game.entities[game.mainCompanyId]!.name}</small></span></span>
              <span className="right"><b>{usdShort(diningValue(game))}</b><br /><small className={p >= 0 ? "pos" : "neg"}>{usd0(p)} last week</small></span></div>
            <small className="tiny muted">Counted inside your coffee company's value</small>
          </button>); })()}
        {groupCompanies(game).map(({ c, value, profitQ }) => (
          <div className="card" key={c.id}>
            <div className="row between">
              <span className="row"><span className="ring" style={{ background: "conic-gradient(#1f8a5b 360deg, var(--line) 0)" }}><span>{c.logo.icon}</span></span><span><b>{c.name}</b><br /><small className="muted">{LISTED_SECTORS[c.sector].label} · group company</small></span></span>
              <span className="right"><b>{usdShort(value)}</b><br /><small className={profitQ >= 0 ? "pos" : "neg"}>{profitQ >= 0 ? "+" : ""}{usdShort(profitQ)} a quarter</small></span>
            </div>
            <div className="row between tiny"><span className="muted">You own 100% · cost {usdShort(c.yourCost)}</span><span className="pos">Profit paid to you {usdShort(c.yourDividends)}</span></div>
          </div>
        ))}

        <h3>Your money</h3>
        <div className="card">
          <div className="row between"><span>👛 <b>Wallet</b><br /><small className="muted">All your own cash, in one place. Dividends land here.</small></span><b>{usd0(holding.ledger.cash)}</b></div>
          <div className="row between small"><span className="muted">Bank debt</span><span>{usd0(debtOf(holding))}</span></div>
          <div className="row between small"><span className="muted">Interest last week</span><span>{usd0(interest)}</span></div>
          <div className="row between small"><span className="muted">Dividends received so far</span><span className="pos">{usd0(game.ownership?.dividendsPaid ? Math.round(game.ownership.dividendsPaid * stakeOf(game.entities[game.mainCompanyId]!, game.holdingId)) : 0)}</span></div>
        </div>

        <h3>Your other holdings</h3>
        <div className="card">
          <div className="row between small"><span>📈 Listed companies</span><span className="muted">{shares.length} stake{shares.length === 1 ? "" : "s"} · {usdShort(shares.reduce((a, x) => a + x.value, 0))}</span></div>
          {activeFunds(game).length > 0 && <div className="row between small"><span>🏦 Funds you run</span><span className="muted">{activeFunds(game).length} · your part {usdShort(activeFunds(game).reduce((a, f) => a + yourFundValue(game, f), 0))}</span></div>}
          <div className="row between small"><span>🚀 Startups</span><span className="muted">{stakes.length} stake{stakes.length === 1 ? "" : "s"} · {usdShort(stakes.reduce((a, x) => a + x.value, 0))}</span></div>
        </div>
        {shares.map(({ c, stake, cost, value, gain }) => (
          <button key={c.id} className="card plain" onClick={() => { close(); open({ kind: "listed", listedId: c.id }); }}>
            <div className="row between"><span><b>{c.ticker} {c.name}</b> {c.board.meeting && listedSeats(game, c) > 0 && <span className="badge">Meeting waits</span>}<br /><small className="muted">{pct(stake)} · cost {usdShort(cost)}</small></span><span className="right"><b>{usdShort(value)}</b><br /><small className={gain >= 0 ? "pos" : "neg"}>{gain >= 0 ? "+" : ""}{usdShort(gain)}</small></span></div>
            <small className="tiny muted">Can be sold any time on the exchange</small>
          </button>
        ))}
        {stakes.map(({ st, stake, cost, value, gain }) => (
          <button key={st.id} className="card plain" onClick={() => { close(); open({ kind: "startup", startupId: st.id }); }}>
            <div className="row between"><span><b>{SECTORS[st.sector].icon} {st.name}</b> {st.board.meeting && startupSeats(game, st) > 0 && <span className="badge">Meeting waits</span>}<br /><small className="muted">{pct(stake)} · cost {usdShort(cost)}</small></span><span className="right"><b>{usdShort(value)}</b><br /><small className={gain >= 0 ? "pos" : "neg"}>{gain >= 0 ? "+" : ""}{usdShort(gain)}{cost ? ` (${gain >= 0 ? "+" : ""}${Math.round((gain / cost) * 100)}%)` : ""}</small></span></div>
            <span className="meter thin"><span style={{ width: `${Math.min(100, cost ? (value / cost) * 50 : 0)}%`, background: gain >= 0 ? "#1f8a5b" : "#d1453b" }} /></span>
            <small className="tiny muted">🔒 Locked until an exit</small>
          </button>
        ))}
      </div>
    </div>
  );
}
