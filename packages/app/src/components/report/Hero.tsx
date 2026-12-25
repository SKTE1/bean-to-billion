import { useState } from "react";
import { moneyRows, type GameState, type WeekReport } from "@b2b/engine";
import { useApp } from "../../store";
import { usd0 } from "../../lib/format";
import { Icon } from "../../ui/Icon";
import { CountUp } from "../CountUp";
import { feeling } from "./feeling";
import { brief, Fold, WeekBars, minus, signed, signedShort, tone } from "./parts";

export function Hero({ game, report }: { game: GameState; report: WeekReport }) {
  const [more, setMore] = useState(false);
  // By name: "AtlasLabs went to the exchange", not "shares and startups".
  const week = game.money?.weeks.find((w) => w.week === report.week), big = week ? moneyRows(week).filter((r) => !r.profit && !r.paper && !r.you && Math.abs(r.amount) >= Math.max(5_000_00, Math.abs(report.group?.netProfit ?? report.netProfit) * 0.1)).slice(0, 3) : [];
  const d = report.digest, g = report.group, f = feeling(game, report, d);
  const profit = g?.netProfit ?? report.netProfit, revenue = g?.revenue ?? report.revenue ?? 0, cash = g?.cashEnd ?? report.cashEnd, moved = cash - (g?.cashStart ?? report.cashStart);
  const swing = d?.result.before == null ? null : profit - d.result.before, wallet = (report.walletEnd ?? 0) - (report.walletStart ?? 0);
  const lines = g?.pnl ?? report.pnl, flow = (g?.cashFlow ?? report.cashFlow ?? []).filter((l, i) => i === 0 || Math.abs(l.amount) >= 100);
  const row = (label: string, v: number, k = label) => <div key={k} className="wr-kv"><span>{label}</span><b>{signed(v)}</b></div>;
  return (
    <section className={`wr-hero m-${f.mood}`}>
      <div className="wr-mood"><span className="wr-mood-icon"><Icon name={f.icon} size={34} /></span><div><h2>{f.title}</h2><p>{f.text}</p></div></div>
      <div className="wr-result">
        <small>{profit < 0 ? "Loss this week" : "Profit this week"}</small>
        <b className={profit < 0 ? "neg" : ""}><CountUp value={profit} format={minus} duration={550} /></b>
        {swing !== null && Math.abs(swing) < 100 && <span className="wr-swing even">Same as last week</span>}
        {swing !== null && Math.abs(swing) >= 100 && <span className={`wr-swing ${tone(swing)}`}><Icon name={swing < 0 ? "down" : "up"} size={13} />{brief(Math.abs(swing))} {swing < 0 ? "less" : "more"} than last week</span>}
      </div>
      {d && <WeekBars points={d.result.trend} />}
      <div className="wr-facts">
        <div><small>Sales</small><b><CountUp value={revenue} format={brief} duration={550} /></b></div>
        <div><small>Cash{g ? " of the group" : ""}</small><b className={cash < 0 ? "neg" : ""}><CountUp value={cash} format={minus} duration={550} /></b></div>
        <div><small>Cash change</small><b className={tone(moved)}><CountUp value={moved} format={signedShort} duration={550} /></b></div>
      </div>
      {big.length > 0 && (
        <div className="wr-why"><small>What else moved your cash</small>
          {big.map((r) => <div key={r.text}><Icon name="wallet" size={15} className="muted" /><span>{r.text}</span><b>{signedShort(r.amount)}</b></div>)}
        </div>
      )}
      {!!d?.result.reasons.length && (
        <div className="wr-why"><small>What changed most</small>
          {d.result.reasons.slice(0, more ? 4 : 2).map((r) => <div key={r.text}><Icon name={r.amount < 0 ? "down" : "up"} size={15} className={tone(r.amount)} /><span>{r.text}</span><b className={tone(r.amount)}>{signedShort(r.amount)}</b></div>)}
        </div>
      )}
      <button className="wr-fold" onClick={() => { useApp.getState().closeWeekReport(); useApp.getState().setSheet({ kind: "money" }); }}><span>Your money, week by week</span><Icon name="next" size={17} /></button>
      <Fold open={more} onClick={() => setMore(!more)}>{more ? "Less detail" : "All the numbers"}</Fold>
      {more && <div className="wr-books">
        <h4>Sales and costs</h4>
        {lines.map((l) => row(l.label, l.amount))}
        <div className="wr-kv total"><span>Result</span><b>{signed(profit)}</b></div>
        {flow.length > 0 && <>
          <h4>Where the cash went</h4>
          {g && <p>All your companies together</p>}
          {flow.map((l) => row(l.label, l.amount))}
          <div className="wr-kv total"><span>Cash change</span><b>{signed(moved)}</b></div>
        </>}
        {(report.vatOwed ?? 0) > 0 && <p>{usd0(report.vatOwed!)} of your cash is sales tax you still owe.</p>}
        {wallet !== 0 && row("Your own wallet", wallet)}
      </div>}
    </section>
  );
}
