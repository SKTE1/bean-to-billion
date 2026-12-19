import { useState } from "react";
import {
  DEMO_EVERY, METERS, packageOptions, SECTORS, STAGES, canLead, exitBonus, meters, netBurn, packagePrice, postMoney, proRataPrice, revenueWeek,
  roundBar, runwayWeeks, score, stakeIn, startupSeats, startupStakes, startupValue, type MeterId, type Startup,
} from "@b2b/engine";
import { useApp } from "../store";
import { PlaceFrame } from "../components/PlaceFrame";
import { BoardCard } from "../components/BoardSheets";
import { MeterBars } from "../components/MeterBars";
import { usd0, usdShort } from "../lib/format";

const pct1 = (x: number) => `${(x * 100).toFixed(1)}%`;
function Radar({ st }: { st: Startup }) {
  const m = meters(st);
  const ids: MeterId[] = ["team", "product", "market", "traction", "runway"];
  const pt = (i: number, v: number) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    return [100 + Math.cos(a) * v * 0.8, 100 + Math.sin(a) * v * 0.8];
  };
  const poly = (vals: number[]) => vals.map((v, i) => pt(i, v).map((x) => x.toFixed(1)).join(",")).join(" ");
  return (
    <svg viewBox="-40 -5 280 210" width="100%" height="220" role="img" aria-label="Five meters">
      {[25, 50, 75, 100].map((r) => <polygon key={r} points={poly(ids.map(() => r))} fill="none" stroke="var(--line)" />)}
      <polygon points={poly(ids.map((k) => st.lastQuarter?.[k] ?? m[k]))} fill="none" stroke="#a1a1aa" strokeDasharray="3 3" />
      <polygon points={poly(ids.map((k) => m[k]))} fill="rgba(47,111,223,.25)" stroke="#2f6fdf" strokeWidth="2" />
      {ids.map((k, i) => { const [x, y] = pt(i, 118); return <text key={k} x={x} y={y} fontSize="11" textAnchor="middle" dominantBaseline="middle" fill="currentColor">{METERS[i]!.label} {m[k]}</text>; })}
    </svg>
  );
}

function InvestButtons({ st }: { st: Startup }) {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const r = st.round!;
  const wallet = game.entities[game.mainCompanyId]!.ledger.cash;
  const keep = proRataPrice(game, st);
  return (
    <div className="stack tight">
      <div className="row">
        {packageOptions(st).map((p) => {
          const price = packagePrice(r, p);
          const taken = r.packages.includes(p);
          return (
            <button key={p} className="mini dark grow" disabled={taken || price > wallet || r.youPaid + price > r.raise}
              onClick={() => act({ type: "investStartup", startupId: st.id, how: { kind: "package", pct: p } })}>
              {taken ? `✓ ${+(p * 100).toFixed(1)}% taken` : `${+(p * 100).toFixed(1)}% · ${usdShort(price)}`}
            </button>
          );
        })}
      </div>
      {keep > 0 && !r.proRata && (
        <div className="row">
          <button className="mini grow" disabled={keep > wallet} onClick={() => act({ type: "investStartup", startupId: st.id, how: { kind: "proRata", mult: 1 } })}>Keep my share · {usdShort(keep)}</button>
          {canLead(game, st) && <button className="mini grow" disabled={keep * 2 > wallet} onClick={() => act({ type: "investStartup", startupId: st.id, how: { kind: "proRata", mult: 2 } })}>Lead 2× · {usdShort(keep * 2)}</button>}
        </div>
      )}
      {wallet < packagePrice(r, Math.min(...packageOptions(st))) && <p className="tiny muted">Your company has {usd0(wallet)} in cash.</p>}
    </div>
  );
}

function RoundCard({ st }: { st: Startup }) {
  const game = useApp((s) => s.game)!;
  const open = useApp((s) => s.open);
  const r = st.round!;
  const sec = SECTORS[st.sector];
  const mine = stakeIn(st, game.holdingId);
  const weeks = Math.max(0, r.closesWeek - game.week);
  const sc = Math.round(score(st));
  return (
    <div className="card">
      <button className="row between plain" onClick={() => open({ kind: "startup", startupId: st.id })}>
        <span><b>{sec.icon} {st.name}</b><br /><small className="muted">{sec.label} · {STAGES[r.stage]} · {st.risk === "moonshot" ? "moonshot" : "steady"}</small></span>
        <span className="right"><small className="muted">value before</small><br /><b>{usdShort(r.preMoney)}</b></span>
      </button>
      <p className="small">{st.pitch} <span className="muted">— {st.founder}</span></p>
      <MeterBars st={st} />
      <div className="row between tiny"><span className="muted">Raising {usdShort(r.raise)} · closes in {weeks} wk</span><span className={sc >= roundBar(r.stage) ? "pos" : "neg"}>Score {sc} / needs {roundBar(r.stage)}</span></div>
      {mine > 0 && <div className="row between tiny"><span>You own {pct1(mine)}</span><span className="muted">paid {usdShort(st.yourCost)}</span></div>}
      <InvestButtons st={st} />
    </div>
  );
}

function StakeRow({ st }: { st: Startup }) {
  const game = useApp((s) => s.game)!;
  const open = useApp((s) => s.open);
  const k = stakeIn(st, game.holdingId);
  const value = st.status === "active" ? Math.round(startupValue(st) * k) : st.exit?.yours ?? 0;
  const gain = value - st.yourCost;
  const seats = startupSeats(game, st);
  const waits = !!st.board.meeting && seats > 0;
  const nextIn = Math.max(0, st.board.nextMeetingWeek - game.week);
  return (
    <button className="card plain stake" onClick={() => open({ kind: "startup", startupId: st.id })}>
      <div className="row between">
        <span><b>{SECTORS[st.sector].icon} {st.name}</b> {waits ? <span className="badge">Meeting waits</span> : st.status === "active" && seats > 0 ? <span className="meet-chip">📅 {nextIn === 0 ? "this week" : `in ${nextIn} wk`}</span> : null}<br /><small className="muted">{st.status === "active" ? `${STAGES[st.stage]} · ${pct1(k)} · ${startupSeats(game, st)} seat${startupSeats(game, st) === 1 ? "" : "s"}` : st.status === "bust" ? "Shut down" : st.status === "sold" ? "Sold" : "Listed"}</small></span>
        <span className="right"><b>{usdShort(value)}</b><br /><small className={gain >= 0 ? "pos" : "neg"}>{gain >= 0 ? "+" : ""}{usdShort(gain)} ({st.yourCost ? `${gain >= 0 ? "+" : ""}${Math.round((gain / st.yourCost) * 100)}%` : "—"})</small></span>
      </div>
      {st.status === "active" && <small className="tiny muted">🔒 Locked until an exit · cost {usdShort(st.yourCost)}</small>}
    </button>
  );
}

export function HubPlace() {
  const game = useApp((s) => s.game)!;
  const [tab, setTab] = useState<"rounds" | "boards">("rounds");
  const wallet = game.entities[game.mainCompanyId]!.ledger.cash;
  const all = Object.values(game.startups ?? {});
  const rounds = all.filter((x) => x.status === "active" && x.round).sort((a, b) => (a.round!.closesWeek - b.round!.closesWeek));
  const stakes = startupStakes(game);
  const waiting = stakes.filter((x) => x.st.board.meeting && startupSeats(game, x.st) > 0);
  const demoIn = Math.max(0, (game.hub?.nextDemoWeek ?? 0) - game.week);
  const held = stakes.reduce((a, x) => a + x.value, 0);
  // Soonest board meeting first: open meetings, then by weeks to the next one; seatless and finished stakes last.
  const meetIn = (st: Startup) => st.status !== "active" ? 1e6 : startupSeats(game, st) === 0 ? 1e5 + st.board.nextMeetingWeek : st.board.meeting ? -1 : st.board.nextMeetingWeek - game.week;
  const byMeeting = [...stakes].sort((a, b) => meetIn(a.st) - meetIn(b.st));
  return (
    <PlaceFrame title="Startup hub" subtitle={`Company cash ${usd0(wallet)} · next demo day in ${demoIn} wk`} icon="🚀">
      <div className="seg">
        <button className={tab === "rounds" ? "on" : ""} onClick={() => setTab("rounds")}>Rounds<small>{rounds.length} open</small></button>
        <button className={tab === "boards" ? "on" : ""} onClick={() => setTab("boards")}>Boards<small>{stakes.filter((x) => x.st.status === "active").length} stakes</small></button>
      </div>
      {tab === "rounds" ? (
        <section className="stack">
          <p className="tiny muted">Founders pitch every {DEMO_EVERY} weeks. Each round offers two packages (5, 10 or 15%): buy one or both, or keep your share as a startup raises again. Your money is locked until it's sold or lists. Good meters mean a higher value, and a round only fills if investors like the score.</p>
          {!rounds.length && <p className="small muted">No rounds open. Next demo day in {demoIn} weeks.</p>}
          {rounds.map((st) => <RoundCard key={st.id} st={st} />)}
        </section>
      ) : (
        <section className="stack">
          <div className="card">
            <div className="row between"><strong>Your startups</strong><b>{usdShort(held)}</b></div>
            <div className="row between tiny"><span className="muted">Put in so far · paid out</span><span>{usdShort(game.hub?.invested ?? 0)} · {usdShort(game.hub?.returned ?? 0)}</span></div>
          </div>
          {!stakes.length && <p className="small muted">No stakes yet. Invest in a round to get a seat (from 10%).</p>}
          {waiting.length > 0 && <p className="tiny muted">{waiting.length} meeting{waiting.length === 1 ? "" : "s"} wait{waiting.length === 1 ? "s" : ""} for your vote. Sorted by the next board meeting, soonest first.</p>}
          {byMeeting.map(({ st }) => <StakeRow key={st.id} st={st} />)}
        </section>
      )}
    </PlaceFrame>
  );
}

export function StartupPlace({ startupId }: { startupId: string }) {
  const game = useApp((s) => s.game)!;
  const open = useApp((s) => s.open);
  const st = game.startups?.[startupId];
  if (!st) return <PlaceFrame title="Startup" onBack={() => open({ kind: "hub" })}><p className="small muted">This startup went elsewhere for its money.</p></PlaceFrame>;
  const sec = SECTORS[st.sector];
  const k = stakeIn(st, game.holdingId);
  const value = startupValue(st);
  const seats = startupSeats(game, st);
  const top = Object.entries(st.shareholders).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const holderName = (h: string) => (h === game.holdingId ? "You" : h === "founder" ? st.founder : h === "angels" ? "Angels" : h === "team" ? "Team pool" : h.startsWith("round") ? `${STAGES[Number(h.slice(5))]} investors` : h);
  const rw = runwayWeeks(st);
  return (
    <PlaceFrame title={st.name} subtitle={`${sec.icon} ${sec.label} · ${STAGES[Math.min(st.stage, STAGES.length - 1)]} · ${st.founder}`} icon="🚀" onBack={() => open({ kind: "hub" })}>
      <section className="stack">
        <p className="small">{st.pitch}</p>
        {st.status !== "active" && <div className="card highlight"><b>{st.status === "bust" ? "💥 Shut down" : st.status === "sold" ? "🤝 Sold" : "🔔 Listed"}</b>{st.exit && <p className="small">At {usdShort(st.exit.value)} · you got {usd0(st.exit.yours)} for {usd0(st.yourCost)}.</p>}</div>}
        <div className="card">
          <div className="row between"><strong>Value now</strong><b>{usdShort(value)}</b></div>
          <div className="row between tiny"><span className="muted">Last round</span><span>{st.lastRoundPost ? usdShort(st.lastRoundPost) : "—"} {st.lastRoundPost ? <span className={value >= st.lastRoundPost ? "pos" : "neg"}>({value >= st.lastRoundPost ? "+" : ""}{Math.round((value / st.lastRoundPost - 1) * 100)}%)</span> : null}</span></div>
          {k > 0 && <div className="row between small"><span>Your {pct1(k)}</span><span><b>{usdShort(Math.round(value * k))}</b> <small className="muted">paid {usdShort(st.yourCost)}</small></span></div>}
          {k > 0 && <p className="tiny muted">🔒 Locked until an exit. Exit bonus now: +{Math.round(exitBonus(game, st) * 100)}%.</p>}
        </div>
        {st.round && st.status === "active" && (
          <div className="card decision">
            <div className="row between"><strong>{STAGES[st.round.stage]} open</strong><span className="tiny muted">closes in {Math.max(0, st.round.closesWeek - game.week)} wk</span></div>
            <div className="row between tiny"><span className="muted">Raising · after the money</span><span>{usdShort(st.round.raise)} · {usdShort(postMoney(st.round))}</span></div>
            <InvestButtons st={st} />
          </div>
        )}
        <div className="card center">
          <strong>How it's doing</strong>
          <Radar st={st} />
          <MeterBars st={st} />
          <p className="tiny muted">Dashed: last quarter. Score {Math.round(score(st))}; the next round needs {roundBar(st.stage)}.</p>
        </div>
        {st.status === "active" && (
          <div className="card">
            <div className="row between"><span className="muted small">Your seat</span><span className="small">{seats ? `${seats} of 5 seats` : "No seat (needs 10%)"}</span></div>
            <span className="meter thin"><span style={{ width: `${Math.min(100, (k / 0.5) * 100)}%` }} /></span>
            <p className="tiny muted">On the way to control: {pct1(k)} of 50%.{st.board.votes ? ` Your votes: ${st.board.passed} of ${st.board.votes} passed.` : ""}</p>
          </div>
        )}
        {st.status === "active" && seats > 0 && <BoardCard companyId={st.id} />}
        <div className="card">
          <strong>The money</strong>
          <div className="row between tiny"><span className="muted">Revenue · burn a week</span><span>{usd0(revenueWeek(st))} · {usd0(st.burn)}</span></div>
          <div className="row between tiny"><span className="muted">Cash · runway</span><span>{usd0(st.cash)} · {netBurn(st) <= 0 ? "profitable" : `${rw} wk`}</span></div>
          <div className="row between tiny"><span className="muted">Rounds closed · raised so far</span><span>{st.roundsClosed.length} · {usdShort(st.raised)}</span></div>
          <span className="tiny muted">Top holders</span>
          {top.map(([h, n]) => <div key={h} className="row between tiny"><span>{holderName(h)}</span><span>{pct1(n / st.sharesOutstanding)}</span></div>)}
        </div>
        {st.board.log.slice(0, 4).map((l) => <p key={l.week + l.text} className="tiny muted">W{(l.week % 52) + 1}: {l.text}</p>)}
      </section>
    </PlaceFrame>
  );
}
