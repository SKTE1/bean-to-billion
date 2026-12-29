import { useState } from "react";
import { START_YEAR, groupMoney, hasDept, moneyNow, moneyRows, type MoneyRow, type MoneyWeek } from "@b2b/engine";
import { useApp } from "../store";
import { usd0 } from "../lib/format";
import { Icon, IconTile } from "../ui/Icon";
import { SheetBar } from "./SheetBar";
import { StillToPay } from "../places/StillToPay";
import { Companies } from "./report/Companies";
import { Fold, brief, signed, signedShort, tone } from "./report/parts";

const moved = (w: MoneyWeek) => w.end - w.start;
const weekNo = (w: number) => (w % 52) + 1;

/** Your balance week by week: this week and the five before. Pick one and see where the money came from. */
export function MoneySheet() {
  const game = useApp((s) => s.game)!, report = useApp((s) => s.lastReport), open = useApp((s) => s.open), close = () => useApp.getState().setSheet(null);
  const now = moneyNow(game), past = game.money?.weeks ?? [], list = [...past, ...(now ? [now] : [])].slice(-6), [picked, pick] = useState<number | null>(null), [books, setBooks] = useState(false);
  // The last week played first; what you did after it stands next to it.
  const at = picked !== null && list[picked] ? picked : list.length - (now ? 2 : 1), w = list[Math.max(0, at)], go = (p: Parameters<typeof open>[0]) => { close(); open(p); };
  return (
    <div className="sheet-backdrop" onClick={close}>
      <div className="sheet mo" role="dialog" aria-modal="true" aria-label="Your money, week by week" onClick={(e) => e.stopPropagation()}>
        <SheetBar title="Your money" subtitle="Week by week" onClose={close} />
        <div className="mo-head"><small>You have now</small><b className={groupMoney(game) < 0 ? "neg" : ""}>{usd0(groupMoney(game))}</b></div>
        {!w ? <p className="wr-card mo-none">Play a week. From then on you see here what came in and what went out.</p> : <>
          <Weeks list={list} now={!!now} at={list.indexOf(w)} pick={(i) => { pick(i); setBooks(false); }} />
          <OneWeek w={w} open={w === now} />
          {w.pnl.length > 0 && <div className="wr-card mo-books">
            <Fold open={books} onClick={() => setBooks(!books)}>Sales and costs of that week</Fold>
            {books && (w.parts ? <Companies parts={w.parts} between={w.between} revenue={w.revenue} profit={w.profit} /> : <>{w.pnl.map((l) => <div key={l.label} className="wr-kv"><span>{l.label}</span><b>{signed(l.amount)}</b></div>)}<div className="wr-kv total"><span>Profit</span><b>{signed(w.profit)}</b></div></>)}
          </div>}
          <StillToPay game={game} />
          {report && report.week === w.week && <button className="btn" onClick={() => { close(); useApp.setState({ showWeekReport: true }); }}>Read the whole report</button>}
        </>}
        <div className="mo-go">
          {hasDept(game, "finance") && <button className="menu-item" onClick={() => go({ kind: "office", dept: "finance" })}><IconTile name="chart" tone="gold" /><span className="wr-mid"><b>Finance</b><small>Results, cash and the balance</small></span><Icon name="next" size={18} className="chev" /></button>}
          <button className="menu-item" onClick={() => go({ kind: "bank" })}><IconTile name="bank" tone="teal" /><span className="wr-mid"><b>Bank</b><small>Loans, credit and all you owe</small></span><Icon name="next" size={18} className="chev" /></button>
        </div>
      </div>
    </div>
  );
}

/** One column for every week: up when your balance grew, down when it shrank. */
function Weeks({ list, now, at, pick }: { list: MoneyWeek[]; now: boolean; at: number; pick: (i: number) => void }) {
  const up = Math.max(0, ...list.map(moved)), down = Math.max(0, ...list.map((w) => -moved(w))), all = up + down || 1, ROOM = 92;
  // Every column has room for its number above or below the bar.
  const top = Math.round((up / all) * ROOM), low = ROOM - top;
  return (
    <div className="mo-weeks" role="tablist" aria-label="Pick a week">{list.map((w, i) => {
      const v = moved(w), h = Math.max(3, Math.round((Math.abs(v) / all) * ROOM)), last = now && i === list.length - 1;
      return (
        <button key={`${w.week}${last}`} role="tab" aria-selected={i === at} className={`${v < 0 ? "low" : ""} ${i === at ? "on" : ""}`} aria-label={`${last ? "This week so far" : `Week ${weekNo(w.week)}`}: ${signed(v)}`} onClick={() => pick(i)}>
          <span className="up" style={{ height: top + 18 }}>{v >= 0 && <><b>{signedShort(v)}</b><i style={{ height: h }} /></>}</span>
          <span className="down" style={{ height: low + 18 }}>{v < 0 && <><i style={{ height: h }} /><b>{signedShort(v)}</b></>}</span>
          <small>{last ? "Now" : `W${weekNo(w.week)}`}</small>
        </button>
      );
    })}</div>
  );
}

function OneWeek({ w, open }: { w: MoneyWeek; open: boolean }) {
  const rows = moneyRows(w), wide = Math.max(1, ...rows.map((r) => Math.abs(r.amount))), mine = rows.filter((r) => r.you), week = rows.filter((r) => !r.you), v = moved(w);
  return (
    <div className="wr-card mo-week">
      <div className="mo-sum"><span className="wr-mid"><small>{open ? "This week so far" : `Week ${weekNo(w.week)}, ${START_YEAR + Math.floor(w.week / 52)}`}</small><b className={tone(v)}>{signed(v)}</b></span><span className="right"><small>from {brief(w.start)}</small><small>to <b>{brief(w.end)}</b></small></span></div>
      {mine.length > 0 && <><h4>What you did</h4>{mine.map((r) => <Row key={r.text} r={r} wide={wide} />)}</>}
      {week.length > 0 && <>{mine.length > 0 && <h4>What the week brought</h4>}{week.map((r) => <Row key={r.text} r={r} wide={wide} />)}</>}
      {!!w.said?.length && <div className="mo-said"><small>In the news that week</small>{w.said.map((t) => <p key={t}>{t}</p>)}</div>}
      {w.said && <p className="mo-old">This week is from before the update. Not every sum was written down then.</p>}
    </div>
  );
}
/** What it was, how much, and a bar to see at once what counts. */
const Row = ({ r, wide }: { r: MoneyRow; wide: number }) => (
  <div className={`mo-row ${r.amount < 0 ? "low" : ""}`}><span>{r.text}</span><b className={tone(r.amount)}>{signedShort(r.amount)}</b><i style={{ width: `${Math.max(1, (Math.abs(r.amount) / wide) * 100)}%` }} /></div>
);
