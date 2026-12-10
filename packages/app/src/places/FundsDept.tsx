import { useState } from "react";
import { CARRY, FUND_COMMITS, LP_TEXT, MGMT_FEE, fundBlocked, fundHoldings, fundNav, launchQuote, multiple, standing, yourFundValue, type Fund, type FundRisk, type FundSettings, type FundSpeed, type FundTarget } from "@b2b/engine";
import { useApp } from "../store";
import { PlaceFrame } from "../components/PlaceFrame";
import { CITIES, type CityId } from "@b2b/engine";
import { usdShort } from "../lib/format";

const TARGETS: [FundTarget, string][] = [["startups", "Startups"], ["listed", "Listed"], ["both", "Both"]];
const RISKS: [FundRisk, string, string][] = [
  ["risky", "Risky", "Early rounds and fast growers. Big wins, more busts."],
  ["balanced", "Balanced", "Startups that clear their round with room to spare; shares under their value."],
  ["safer", "Safer", "No seed rounds; only shares that pay a dividend."],
];
const SPEEDS: [FundSpeed, string][] = [["slow", "Slow"], ["normal", "Normal"], ["fast", "Fast"]];
const x = (m: number) => `${m.toFixed(2)}×`;

function Seg<T extends string>({ value, options, onPick }: { value: T; options: [T, string, ...string[]][]; onPick: (v: T) => void }) {
  return <div className="seg small">{options.map(([v, l]) => <button key={v} className={value === v ? "on" : ""} onClick={() => onPick(v)}>{l}</button>)}</div>;
}

function SettingsRows({ s, set }: { s: FundSettings; set: (p: Partial<FundSettings>) => void }) {
  return (
    <>
      <span className="tiny muted">What it buys</span>
      <Seg value={s.target} options={TARGETS} onPick={(target) => set({ target })} />
      <span className="tiny muted">Risk</span>
      <Seg value={s.risk} options={RISKS} onPick={(risk) => set({ risk })} />
      <p className="tiny muted">{RISKS.find((r) => r[0] === s.risk)![2]}</p>
      <span className="tiny muted">How fast it buys</span>
      <Seg value={s.speed} options={SPEEDS} onPick={(speed) => set({ speed })} />
      <div className="row between small">
        <span className="muted">Put to work: {Math.round(s.deploy * 100)}% (the rest stays in cash)</span>
        <span className="row">
          <button className="btn small" disabled={s.deploy <= 0.5} onClick={() => set({ deploy: Math.round((s.deploy - 0.1) * 10) / 10 })}>−</button>
          <button className="btn small" disabled={s.deploy >= 1} onClick={() => set({ deploy: Math.round((s.deploy + 0.1) * 10) / 10 })}>+</button>
        </span>
      </div>
    </>
  );
}

function LaunchCard() {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const [commit, setCommit] = useState(FUND_COMMITS[1]!);
  const [settings, setSettings] = useState<FundSettings>({ target: "both", risk: "balanced", deploy: 0.9, speed: "normal", on: true });
  const city: CityId = useApp((s) => s.viewCity) ?? game.startCity;
  const why = fundBlocked(game);
  const q = launchQuote(game, commit);
  const n = Object.keys(game.funds ?? {}).length;
  return (
    <div className="card">
      <strong>🏦 Raise {n ? "your next fund" : "a fund"}</strong>
      {!game.fundHouse && <p className="tiny">📍 Your fund house will open here in {CITIES[city].name}. Later funds start from the same office.</p>}
      <p className="tiny muted">Pension funds and trusts give your company money to invest. It buys for 2 years, then sells over 3 and pays everyone back. Your company earns {Math.round(MGMT_FEE * 100)}% a year to run it and {Math.round(CARRY * 100)}% of the gains. Its stakes count toward your board seats.</p>
      {why ? <p className="small">🔒 {why}</p> : (
        <>
          <div className="row between small"><span className="muted">Investors will put in</span><b>{usdShort(q.size)}</b></div>
          <span className="tiny muted">Your company's own part</span>
          <div className="seg small">{FUND_COMMITS.map((c) => <button key={c} className={commit === c ? "on" : ""} onClick={() => setCommit(c)}>{Math.round(c * 100)}%</button>)}</div>
          <div className="row between small"><span className="muted">From your company</span><span>{usdShort(q.yourCommit)}</span></div>
          <div className="row between small"><span className="muted">Fee to your company a year</span><span className="pos">+{usdShort(q.feePerYear)}</span></div>
          <SettingsRows s={settings} set={(p) => setSettings({ ...settings, ...p })} />
          <button className="btn primary" onClick={() => { if (confirm(`Raise a ${usdShort(q.size)} fund? Your company puts in ${usdShort(q.yourCommit)}.`)) act({ type: "launchFund", commit, settings, city }); }}>Raise the fund · {usdShort(q.size)}</button>
        </>
      )}
    </div>
  );
}

function FundCard({ f }: { f: Fund }) {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const open = useApp((s) => s.open);
  const [tab, setTab] = useState<"fund" | "holdings" | "record">("fund");
  const nav = fundNav(game, f);
  const m = multiple(f, nav);
  const hold = fundHoldings(game, f);
  const set = (p: Partial<FundSettings>) => act({ type: "fundSettings", fundId: f.id, settings: p });
  const phase = f.phase === "investing" ? `Buying · ${Math.max(0, f.investUntil - game.week)} weeks left` : `Selling and paying back · ${Math.max(0, f.closeBy - game.week)} weeks left`;
  return (
    <div className="card">
      <div className="row between"><strong>🏦 {f.name}</strong><span className={m >= 1 ? "pos" : "neg"}><b>{x(m)}</b></span></div>
      <small className="muted">{phase}</small>
      <div className="seg small">
        <button className={tab === "fund" ? "on" : ""} onClick={() => setTab("fund")}>Fund</button>
        <button className={tab === "holdings" ? "on" : ""} onClick={() => setTab("holdings")}>Holdings · {hold.length}</button>
        <button className={tab === "record" ? "on" : ""} onClick={() => setTab("record")}>Record</button>
      </div>
      {tab === "fund" && (
        <>
          <div className="row between small"><span className="muted">Size</span><span>{usdShort(f.size)}</span></div>
          <div className="row between small"><span className="muted">Worth now (cash {usdShort(f.cash)})</span><b>{usdShort(nav)}</b></div>
          <div className="row between small"><span className="muted">Paid back so far</span><span>{usdShort(f.distributed)}</span></div>
          <div className="row between small"><span className="muted">Your company's part is worth</span><span>{usdShort(yourFundValue(game, f))}</span></div>
          <div className="row between small"><span className="muted">Fees earned · carry</span><span className="pos">{usdShort(f.feesEarned)} · {usdShort(f.carryEarned)}</span></div>
          {f.phase === "investing" && (
            <>
              <div className="row between small"><span>Buying</span><button className={`toggle ${f.settings.on ? "on" : ""}`} aria-pressed={f.settings.on} onClick={() => set({ on: !f.settings.on })}><span /></button></div>
              <SettingsRows s={f.settings} set={set} />
              <button className="btn" onClick={() => { if (confirm(`Stop buying for good? ${f.name} starts selling now, and you can raise a new fund.`)) act({ type: "endFundInvesting", fundId: f.id }); }}>Stop buying, start selling</button>
            </>
          )}
        </>
      )}
      {tab === "holdings" && (hold.length ? hold.map((h) => (
        <button key={h.key} className="row between small plain" style={{ width: "100%" }} onClick={() => open(h.kind === "startup" ? { kind: "startup", startupId: h.id } : { kind: "listed", listedId: h.id })}>
          <span>{h.icon} {h.name} <small className="muted">{(h.stake * 100).toFixed(1)}%</small></span>
          <span>{usdShort(h.value)} <small className={h.value >= h.cost ? "pos" : "neg"}>{h.cost ? x(h.value / h.cost) : ""}</small></span>
        </button>
      )) : <p className="small muted">Nothing bought yet. It joins startup rounds as they close and buys shares each week.</p>)}
      {tab === "record" && (
        <>
          <p className="small">{standing(f, nav)}</p>
          <div className="row between small"><span className="muted">Good exits · busts</span><span>{f.record.exits} · {f.record.busts}</span></div>
          <div className="row between small"><span className="muted">Best result</span><span>{f.record.best ? `${f.record.best.name} ${x(f.record.best.mult)}` : "—"}</span></div>
          <span className="tiny muted">The investors</span>
          {f.lps.map((l) => <div key={l.name} className="row between small"><span>{l.name}<br /><small className="muted">{LP_TEXT[l.kind]}</small></span><span className="right">{usdShort(l.commit)}<br /><small className="muted">back {usdShort(l.received)}</small></span></div>)}
          <div className="row between small"><span>Your company</span><span className="right">{usdShort(f.yourCommit)}<br /><small className="muted">back {usdShort(f.yourBack)}</small></span></div>
        </>
      )}
    </div>
  );
}

/** The fund house pin: run money for outside investors. */
export function FundsPlace() {
  const game = useApp((s) => s.game)!;
  const name = `${game.entities[game.mainCompanyId]!.name.replace(/[.\s]+$/, "")} Capital`;
  return (
    <PlaceFrame title={game.fundHouse ? name : "Fund offices"} subtitle={game.fundHouse ? `Your fund house in ${CITIES[game.fundHouse.city].name} · since week ${game.fundHouse.since}` : "Space for a fund manager"} icon="💼">
      <FundsDept />
    </PlaceFrame>
  );
}

function FundsDept() {
  const game = useApp((s) => s.game)!;
  const funds = Object.values(game.funds ?? {}).sort((a, b) => b.number - a.number);
  const live = funds.filter((f) => f.phase !== "closed");
  const closed = funds.filter((f) => f.phase === "closed");
  return (
    <>
      {live.map((f) => <FundCard key={f.id} f={f} />)}
      {!live.some((f) => f.phase === "investing") && <LaunchCard />}
      {closed.length > 0 && (
        <div className="card">
          <strong>📜 Closed funds</strong>
          {closed.map((f) => <div key={f.id} className="row between small"><span>{f.name}<br /><small className="muted">{usdShort(f.size)} · fees {usdShort(f.feesEarned)} · carry {usdShort(f.carryEarned)}</small></span><b className={multiple(f, 0) >= 1 ? "pos" : "neg"}>{x(multiple(f, 0))}</b></div>)}
        </div>
      )}
    </>
  );
}
