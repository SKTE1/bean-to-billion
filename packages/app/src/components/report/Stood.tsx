import { useState } from "react";
import { partOpen, type GameState, type NewsItem, type WeekReport } from "@b2b/engine";
import { useApp, type Place } from "../../store";
import { Icon, IconTile, type Tone } from "../../ui/Icon";
import { Rich, splitLead } from "../../ui/Rich";
import { Logo } from "../OutcomeSheet";
import { Fold, Section, signedShort, tone, useGoTo } from "./parts";

interface Item { icon: string; tone: Tone; title: string; text: string; amount?: number; to?: Place }
/** Everyday things that are in the full list only. */
const EVERYDAY = /hired|raised \d|quit |matched |added |dropped |proposes|sick|Quarter closed|tightened/;
const ICON = { cafe: "cup", restaurant: "dining", hotel: "hotel", building: "building", monument: "monument", chain: "cart", club: "trophy" } as const;
const clean = (game: GameState, t: string) => t.replaceAll(`${game.companyName} · `, "");

/** The few things of this week you would tell a friend. */
function highlights(game: GameState, report: WeekReport): Item[] {
  const out: Item[] = [], places = [...(report.digest?.places ?? [])].filter((p) => p.kind !== "building" || p.revenue > 0).sort((a, b) => b.profit - a.profit), used = new Set<string>();
  if (places.length > 1) {
    const top = places[0]!, last = places.at(-1)!;
    used.add(top.id);
    out.push({ icon: "medal", tone: "gold", title: `${top.name} did best`, text: `${top.record ? "Its best week ever. " : ""}${top.why}.`, amount: top.profit, to: top.link });
    if (places.length > 2) { used.add(last.id); out.push({ icon: last.profit < 0 ? "trend_down" : ICON[last.kind], tone: last.profit < 0 ? "neg" : "muted", title: `${last.name} earned least`, text: `${last.why}.`, amount: last.profit, to: last.link }); }
  }
  const rec = places.filter((p) => p.record && !used.has(p.id));
  if (rec.length) out.push({ icon: "trophy", tone: "green", title: rec.length === 1 ? `Best week ever for ${rec[0]!.name}` : `${rec.length} places had their best week ever`, text: rec.length === 1 ? `${rec[0]!.why}.` : `${rec.slice(0, 2).map((p) => p.name).join(" · ")}${rec.length > 2 ? ` and ${rec.length - 2} more` : ""}.`, ...(rec.length === 1 ? { amount: rec[0]!.profit } : {}), to: rec[0]!.link });
  const big = report.news.filter((n) => n.scope !== "world" && !n.story && n.tone !== "neutral" && !EVERYDAY.test(n.text)).sort((a, b) => Number(b.tone === "bad") - Number(a.tone === "bad"));
  for (const n of big.slice(0, Math.max(2, 5 - out.length))) {
    const { lead, rest } = splitLead(clean(game, n.text)), cut = rest.search(/[.!:] |, chose| — /), shop = report.shops.find((x) => n.text.includes(x.name) && report.shops.filter((y) => y.name === x.name).length === 1);
    const split = cut > 0 && cut < 95;
    out.push({ icon: lead ?? (n.tone === "good" ? "smile" : "info"), tone: n.tone === "good" ? "green" : "neg", title: split ? rest.slice(0, cut) : rest, text: split ? rest.slice(cut).replace(/^[^\p{L}\d]+/u, "").replace(/^./u, (c) => c.toUpperCase()) : "", ...(shop ? { to: { kind: "shop", shopId: shop.shopId } } : {}) });
  }
  return out.slice(0, 6);
}

export function Stood({ game, report, i }: { game: GameState; report: WeekReport; i: number }) {
  const [all, setAll] = useState(false), [boards, setBoards] = useState(false);
  const go = useGoTo(), setSheet = useApp((s) => s.setSheet);
  const items = highlights(game, report), meetings = report.meetings ?? [];
  // The paper prints the rest. While there is no paper yet, the news of the coffee world stands here.
  const news = report.news.filter((n: NewsItem) => !n.story || (n.story.section === "coffee" && !partOpen(game, "exchange")));
  if (!items.length && !news.length && !meetings.length) return null;
  return (
    <Section title="What stood out" i={i}>
      <div className="wr-card">
        {items.map((x, k) => {
          const body = <><IconTile name={x.icon} tone={x.tone} size={40} /><span className="wr-mid"><b>{x.title}</b>{x.text && <small>{x.text}</small>}</span>{x.amount !== undefined && <b className={`wr-num ${tone(x.amount)}`}>{signedShort(x.amount)}</b>}</>;
          return x.to ? <button key={k} className="wr-row" onClick={() => go(x.to!)}>{body}</button> : <div key={k} className="wr-row">{body}</div>;
        })}
        {!items.length && <p className="wr-quiet">Nothing out of the ordinary. That can be good news too.</p>}
        {meetings.length > 0 && <>
          <Fold open={boards} onClick={() => setBoards(!boards)}>{meetings.length === 1 ? "One board decision" : `${meetings.length} board decisions`}</Fold>
          {boards && meetings.map((m, k) => (
            <button key={k} className="wr-row" onClick={() => setSheet({ kind: "outcomes", items: meetings.slice(k) })}>
              <Logo logo={m.logo} size={40} /><span className="wr-mid"><b>{m.company}</b><small>{m.choice}</small></span>
              <Icon name={m.direction === "up" ? "thumb_up" : m.direction === "down" ? "thumb_down" : "minus"} size={20} className={m.direction === "up" ? "pos" : m.direction === "down" ? "neg" : "muted"} />
            </button>
          ))}
        </>}
        {news.length > 0 && <Fold open={all} onClick={() => setAll(!all)}>{all ? "Hide the messages" : news.length === 1 ? "One message of this week" : `All ${news.length} messages of this week`}</Fold>}
        {all && <div className="wr-news">{news.map((n, k) => <p key={k} className={n.tone}><Rich text={clean(game, n.text)} /></p>)}</div>}
      </div>
    </Section>
  );
}
