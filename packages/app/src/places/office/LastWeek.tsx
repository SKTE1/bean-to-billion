import { useState } from "react";
import { useApp } from "../../store";
import { usd } from "../../lib/format";
import { Icon } from "../../ui/Icon";
import { Fold, KV, Section, signed, signedShort, tone, WeekBars } from "./parts";

/** The last result in short, with the way to the whole report. */
export function LastWeek() {
  const game = useApp((s) => s.game)!, report = useApp((s) => s.lastReport), open = useApp((s) => s.open), [view, setView] = useState<"" | "books" | "cafes">(""), [all, setAll] = useState(false);
  const stats = game.stats ?? [], last = stats.at(-1), sum = report?.group ?? report, profit = sum?.netProfit ?? last?.profit;
  if (profit === undefined) return null;
  const shops = [...(report?.shops ?? [])].sort((a, b) => a.kpis.profit - b.kpis.profit), flip = (v: "books" | "cafes") => setView(view === v ? "" : v);
  return (
    <Section title="Last week" i={3}>
      <div className="wr-card of-last">
        <div className="wr-sum"><div><small>Result</small><b className={tone(profit)}>{signed(profit)}</b></div>{last && <div className="right"><small>Sales</small><b>{signedShort(last.revenue).replace("+", "")}</b></div>}</div>
        <WeekBars points={stats.slice(-16)} />
        {report?.warnings.map((w, i) => <p key={i} className="wr-warn"><Icon name="warning" size={18} />{w}</p>)}
        {report && <>
          {shops.length > 0 && <Fold open={view === "cafes"} onClick={() => flip("cafes")}>Every café, the weakest first</Fold>}
          {view === "cafes" && <>{shops.slice(0, all ? undefined : 8).map(({ shopId, name, kpis }) => (
            <button key={shopId} className="wr-row" onClick={() => open({ kind: "shop", shopId })}><span className="wr-mid"><b>{name.replace(`${game.companyName} · `, "")}</b><small>{Math.round(kpis.visits / 7)} guests a day, {usd(kpis.avgTicket)} each, {Math.round(kpis.lostCustomers / 7)} walked out</small></span><span className="wr-side"><b className={tone(kpis.profit)}>{signedShort(kpis.profit)}</b><small><Icon name="star" size={11} /> {kpis.stars.toFixed(1)}</small></span></button>
          ))}{shops.length > 8 && <Fold open={all} onClick={() => setAll(!all)}>{all ? "Show fewer" : `${shops.length - 8} more`}</Fold>}</>}
          {(sum?.pnl.length ?? 0) > 0 && <Fold open={view === "books"} onClick={() => flip("books")}>Where the money went</Fold>}
          {view === "books" && <div className="of-pad">{sum!.pnl.map((l) => <KV key={l.label} k={l.label} v={usd(l.amount)} />)}</div>}
          <button className="btn small of-end" onClick={() => useApp.setState({ showWeekReport: true })}>Read the whole report</button>
        </>}
      </div>
    </Section>
  );
}
