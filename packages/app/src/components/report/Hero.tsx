import { useState } from "react";
import type { GameState, WeekDigest, WeekReport } from "@b2b/engine";
import { usd0 } from "../../lib/format";
import { Icon } from "../../ui/Icon";
import { CountUp } from "../CountUp";
import { brief, Fold, WeekBars, minus, signed, signedShort, tone } from "./parts";

const MOOD = { great: ["trophy", "Your best week ever"], good: ["sun", "A good week"], steady: ["cup", "A steady week"], down: ["cloud", "A slower week"], loss: ["rain", "A week in the red"] } as const;

/** One sentence that says how it went, and one that helps. */
export function feeling(game: GameState, report: WeekReport, d?: WeekDigest): { icon: string; mood: string; title: string; text: string } {
  const profit = report.group?.netProfit ?? report.netProfit;
  if (game.gameOver) return { icon: "heartbreak", mood: "loss", title: "The end of the road", text: game.gameOver.reason };
  const opening = d?.agenda.find((a) => a.link?.kind === "shop" && a.title.endsWith("opens")), weeks = opening ? opening.week - game.week : 0;
  if (!report.shops.length && !report.group) return { icon: "hammer", mood: "steady", title: opening ? "Getting ready" : "A quiet week", text: opening ? `The builders are busy. ${opening.title} ${weeks <= 0 ? "next week" : weeks === 1 ? "in two weeks" : `in ${weeks + 1} weeks`}.` : "Rent your first café on the map to get going." };
  const mood = d?.result.mood ?? (profit < 0 ? "loss" : "steady"), [icon, title] = MOOD[mood], young = report.shops.length > 0 && report.shops.every((x) => (game.shops[x.shopId]?.history.length ?? 99) < 10);
  if (young && mood === "loss") return { icon: "sunrise", mood: "steady", title: "Still finding your feet", text: "A loss is normal at the start. Every week more people know you." };
  if (young) return { icon, mood, title: mood === "down" || mood === "steady" ? "You are making money" : title, text: "And that so soon after opening." };
  const before = d?.result.before;
  const text = before == null ? `You ${profit < 0 ? "lost" : "earned"} ${usd0(Math.abs(profit))}.`
    : mood === "loss" ? (before < 0 ? (profit > before ? "Still a loss, but smaller than last week." : "Costs were higher than sales again.") : "Costs were higher than sales this time.")
    : mood === "great" ? "You never earned this much in one week." : mood === "good" ? (before < 0 ? "You are earning money again." : "Clearly more than last week.") : mood === "down" ? "You earned money, but less than last week." : "About the same as last week.";
  return { icon, mood, title, text };
}

export function Hero({ game, report }: { game: GameState; report: WeekReport }) {
  const [more, setMore] = useState(false);
  const d = report.digest, g = report.group, f = feeling(game, report, d);
  const profit = g?.netProfit ?? report.netProfit, revenue = g?.revenue ?? report.revenue ?? 0, cash = g?.cashEnd ?? report.cashEnd, moved = cash - (g?.cashStart ?? report.cashStart);
  const swing = d?.result.before == null ? null : profit - d.result.before, wallet = (report.walletEnd ?? 0) - (report.walletStart ?? 0);
  const lines = g?.pnl ?? report.pnl, flow = (report.cashFlow ?? []).filter((l, i) => i === 0 || Math.abs(l.amount) >= 100);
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
      {!!d?.result.reasons.length && (
        <div className="wr-why"><small>What changed most</small>
          {d.result.reasons.slice(0, more ? 4 : 2).map((r) => <div key={r.text}><Icon name={r.amount < 0 ? "down" : "up"} size={15} className={tone(r.amount)} /><span>{r.text}</span><b className={tone(r.amount)}>{signedShort(r.amount)}</b></div>)}
        </div>
      )}
      <Fold open={more} onClick={() => setMore(!more)}>{more ? "Less detail" : "All the numbers"}</Fold>
      {more && <div className="wr-books">
        <h4>Sales and costs</h4>
        {lines.map((l) => row(l.label, l.amount))}
        <div className="wr-kv total"><span>Result</span><b>{signed(profit)}</b></div>
        {flow.length > 0 && <>
          <h4>Where the cash went</h4>
          {g && <p>{g.parts[0]!.name}</p>}
          {flow.map((l) => row(l.label, l.amount))}
          {g?.parts.slice(1).map((p) => row(`${p.name}, cash`, p.cashChange, p.name))}
          <div className="wr-kv total"><span>Cash change</span><b>{signed(moved)}</b></div>
        </>}
        {(report.vatOwed ?? 0) > 0 && <p>{usd0(report.vatOwed!)} of your cash is sales tax you still owe.</p>}
        {wallet !== 0 && row("Your own wallet", wallet)}
      </div>}
    </section>
  );
}
