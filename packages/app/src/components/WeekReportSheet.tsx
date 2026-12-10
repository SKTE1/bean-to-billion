import { useMemo, useState } from "react";
import { START_YEAR, type Story, type StorySection } from "@b2b/engine";
import { useApp } from "../store";
import { stars, usd0, usdShort } from "../lib/format";
import { CountUp } from "./CountUp";
import { Logo } from "./OutcomeSheet";

const SECTIONS: { id: "top" | StorySection; label: string }[] = [
  { id: "top", label: "Top" }, { id: "coffee", label: "Coffee" }, { id: "markets", label: "Markets" }, { id: "startups", label: "Startups" }, { id: "world", label: "World" },
];
const PRINTED = new Set(["vote", "sale", "market"]);
const BADGE = { hold: "You hold", vote: "Your vote", you: "You" } as const;
export function WeekReportSheet() {
  const report = useApp((s) => s.lastReport);
  const game = useApp((s) => s.game)!;
  const close = useApp((s) => s.closeWeekReport);
  const setSheet = useApp((s) => s.setSheet);
  const open = useApp((s) => s.open);
  const [shopOpen, setShopOpen] = useState<string | null>(null);
  const [breakdown, setBreakdown] = useState(false);
  const [boardsOpen, setBoardsOpen] = useState(false);
  const [section, setSection] = useState<"top" | StorySection>("top");

  const stories = useMemo(() => {
    if (!report) return [];
    const seen = new Set<string>();
    // The paper prints board votes, sales and market moves only. Your own come first (by importance);
    // other companies' fill the rest.
    return report.news.map((n) => n.story).filter((s): s is Story => !!s && PRINTED.has(s.kind ?? "other"))
      .filter((s) => (seen.has(s.headline) ? false : (seen.add(s.headline), true)))
      .sort((a, b) => (b.badge ? 1 : 0) - (a.badge ? 1 : 0) || b.importance - a.importance);
  }, [report]);
  if (!report) return null;

  const wk = (report.week % 52) + 1;
  const yr = START_YEAR + Math.floor(report.week / 52);
  const g = report.group;
  const revenue = g?.revenue ?? report.revenue ?? report.pnl.filter((l) => l.amount > 0).reduce((a, l) => a + l.amount, 0);
  const netProfit = g?.netProfit ?? report.netProfit;
  const pnlLines = g?.pnl ?? report.pnl;
  const delta = report.prevNetProfit !== undefined && !report.group ? report.netProfit - report.prevNetProfit : null;
  const cashChange = g ? g.cashEnd - g.cashStart : report.cashEnd - report.cashStart;
  const meetings = report.meetings ?? [];
  const shown = section === "top" ? stories.slice(0, 9) : stories.filter((s) => s.section === section);
  const tabs = SECTIONS.filter((t) => t.id === "top" || stories.some((s) => s.section === t.id));
  const [lead, ...rest] = shown;
  const tapStory = (s: Story) => {
    if (s.startupId && game.startups?.[s.startupId]) { close(); open({ kind: "startup", startupId: s.startupId }); }
    else if (s.listedId && game.exchange?.companies[s.listedId]) { close(); open({ kind: "listed", listedId: s.listedId }); }
  };
  const sign = (v: number) => `${v >= 0 ? "+" : ""}${usd0(v)}`;

  return (
    <div className="sheet-backdrop" onClick={close}>
      <div className="sheet report rp" onClick={(e) => e.stopPropagation()}>
        <div className="rp-head">
          <button className="rp-x" onClick={close} aria-label="Back">‹</button>
          <span className="rp-icon">☕</span>
          <div className="grow"><h2>Results</h2><small>Week {wk}, {yr}</small></div>
          <button className="rp-x" onClick={close} aria-label="Close">✕</button>
        </div>

        {report.warnings.map((w, i) => <div key={i} className="warn small">⚠ {w}</div>)}

        <div className="rp-card">
          <div className="rp-two">
            <div><small>Revenue</small><b><CountUp value={revenue} format={usdShort} delay={120} /></b><span>this week</span></div>
            <div><small>Net income</small><b className={netProfit >= 0 ? "up" : "down"}><CountUp value={netProfit} format={(v) => (v < 0 ? "−" : "") + usdShort(Math.abs(v))} delay={250} /></b>
              <span>this week</span>
              {delta !== null && <span className={delta >= 0 ? "up" : "down"}>{sign(delta)} against last week</span>}
            </div>
          </div>
          {g && <>
            <div className="rp-line" />
            <small>By company</small>
            {g.parts.map((p) => <div key={p.name} className="row between rp-row"><span>{p.icon} {p.name}</span><span>{usdShort(p.revenue)} · <span className={p.netProfit >= 0 ? "up" : "down"}>{sign(p.netProfit)}</span></span></div>)}
          </>}
          <div className="rp-line" />
          <div className="row between"><small>Cash change{g ? " (group)" : ""}</small><b className={`rp-big ${cashChange >= 0 ? "up" : "down"}`}><CountUp value={cashChange} format={(v) => (v >= 0 ? "+" : "−") + usdShort(Math.abs(v))} delay={380} /></b></div>
          {report.cashFlow && report.cashFlow.length > 0 && (
            <>
              <div className="rp-line" />
              <small>Where the cash went</small>
              {g && <small className="tiny">{g.parts[0]!.icon} {g.parts[0]!.name}</small>}
              {report.cashFlow.filter((l, i) => i === 0 || Math.abs(l.amount) >= 100).map((l) => (
                <div key={l.label} className="row between rp-row"><span>{l.label}</span><span>{sign(l.amount)}</span></div>
              ))}
              {g && g.parts.slice(1).map((p) => <div key={p.name} className="row between rp-row"><span>{p.icon} {p.name} cash</span><span>{sign(p.cashChange)}</span></div>)}
              <div className="row between rp-row rp-total"><span>Cash change</span><span>{sign(cashChange)}</span></div>
              {(report.vatOwed ?? 0) > 0 && <p className="tiny rp-note">{usd0(report.vatOwed!)} of your cash is sales tax you owe. It goes to the tax office at the end of the quarter.</p>}
            </>
          )}
          {(report.walletEnd ?? 0) !== (report.walletStart ?? 0) && (
            <div className="row between rp-row"><span>Your wallet</span><span>{usd0(report.walletEnd ?? 0)} ({sign((report.walletEnd ?? 0) - (report.walletStart ?? 0))})</span></div>
          )}
          <button className="rp-toggle" onClick={() => setBreakdown(!breakdown)}>See the breakdown <span>{breakdown ? "▴" : "▾"}</span></button>
          {breakdown && pnlLines.map((l) => (
            <div key={l.label} className="row between rp-row"><span>{l.label}</span><span>{usd0(l.amount)}</span></div>
          ))}
        </div>

        {meetings.length > 0 && (
          <div className="rp-card">
            <button className="rp-toggle plainhead" onClick={() => setBoardsOpen(!boardsOpen)}>
              <span className="grow left"><small>Board meetings this week</small><span className="rp-count"><b>{meetings.length}</b> {meetings.length === 1 ? "decision" : "decisions"}</span></span>
              <span className="rp-logos">{meetings.slice(0, 3).map((m, i) => <Logo key={i} logo={m.logo} size={30} />)}{meetings.length > 3 && <span className="rp-more">+{meetings.length - 3}</span>}</span>
              <span>{boardsOpen ? "▴" : "▾"}</span>
            </button>
            {boardsOpen && meetings.map((m, i) => (
              <button key={i} className="rp-meet" onClick={() => setSheet({ kind: "outcomes", items: meetings.slice(i) })}>
                <Logo logo={m.logo} size={30} />
                <span className="grow left"><b>{m.company}</b><small>{m.choice}</small></span>
                <span className={`rp-dir ${m.direction}`}>{m.direction === "up" ? "▲" : m.direction === "down" ? "▼" : "＝"}</span>
              </button>
            ))}
          </div>
        )}

        <div className="paper">
          <div className="paper-name">The Morning Ledger</div>
          <div className="row between paper-sub"><span>Business news for every trade</span><span>Week {wk}, {yr}</span></div>
          <div className="paper-tabs">
            {tabs.map((t) => (
              <button key={t.id} className={section === t.id ? "on" : ""} onClick={() => setSection(t.id)}>{t.label}</button>
            ))}
          </div>
          {!lead && <p className="small paper-empty">A quiet week. Nothing to report here.</p>}
          {lead && (
            <article className="paper-lead" onClick={() => tapStory(lead)}>
              <div className="row between"><Logo logo={lead.logo} size={52} />{lead.badge && <span className="paper-badge soft">{BADGE[lead.badge]}</span>}</div>
              <div className="row">
                {lead.chip && <span className="paper-chip"><b>{lead.chip.label}</b><span>{usdShort(lead.chip.amount)}</span></span>}
                {lead.tag && <span className="paper-tag">{lead.tag}</span>}
              </div>
              <h3>{lead.headline}</h3>
              {lead.body && <p>{lead.body}</p>}
            </article>
          )}
          <div className="paper-grid">
            {rest.map((s, i) => (
              <article key={i} onClick={() => tapStory(s)}>
                <div className="row between"><Logo logo={s.logo} size={30} />{s.badge && <span className={`paper-badge ${s.badge === "vote" ? "" : "soft"}`}>{BADGE[s.badge]}</span>}</div>
                {s.tag && <span className="paper-tag">{s.tag}</span>}
                <h4>{s.headline}</h4>
                {s.body && <p>{s.body}</p>}
              </article>
            ))}
          </div>
        </div>

        {report.shops.length > 0 && (
          <div className="rp-card">
            <small>Your cafés</small>
            {report.shops.map(({ shopId, kpis }) => {
              const shop = game.shops[shopId];
              const isOpen = shopOpen === shopId;
              return (
                <div key={shopId} className="shoprow">
                  <button className="shoprow-head" onClick={() => setShopOpen(isOpen ? null : shopId)}>
                    <span className="grow left">
                      <b>{shop?.name ?? shopId}</b>
                      <small>{shop ? game.districts[shop.districtId]?.name : ""}</small>
                    </span>
                    <span className={kpis.profit >= 0 ? "up" : "down"}>{sign(kpis.profit)}</span>
                    <span className="chev">{isOpen ? "▾" : "▸"}</span>
                  </button>
                  {isOpen && (
                    <div className="kpi-grid">
                      <div><span>{usd0(kpis.revenueNet)}</span><small>sales</small></div>
                      <div><span>{Math.round(kpis.visits / 7)}</span><small>guests/day</small></div>
                      <div><span>{kpis.stars.toFixed(1)}</span><small>{stars(kpis.stars)}</small></div>
                      <div><span>{Math.round(kpis.lostCustomers / 7)}</span><small>lost/day</small></div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <div className="sheet-foot rp-foot"><button className="btn blue" onClick={close}>Continue</button></div>
      </div>
    </div>
  );
}
