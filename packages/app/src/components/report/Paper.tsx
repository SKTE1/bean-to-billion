import { useMemo, useState } from "react";
import { CITIES, START_YEAR, type CityId, type GameState, type Story, type StorySection, type WeekReport } from "@b2b/engine";
import { usd0 } from "../../lib/format";
import { useTheme } from "../../lib/settings";
import { Art } from "../../ui/Art";
import { Logo } from "../OutcomeSheet";
import { brief, useGoTo } from "./parts";

const SECTIONS: { id: "top" | StorySection; label: string }[] = [{ id: "top", label: "Front page" }, { id: "coffee", label: "Coffee" }, { id: "markets", label: "Markets" }, { id: "startups", label: "Startups" }, { id: "world", label: "World" }];
const PRINTED = new Set(["vote", "sale", "market"]);
const BADGE = { hold: "You hold shares", vote: "Your vote", you: "You" } as const;

/** The paper prints board votes, sales and market moves. Your own come first, by importance; other companies fill the page. */
function printed(report: WeekReport): Story[] {
  const seen = new Set<string>();
  return report.news.map((n) => n.story).filter((s): s is Story => !!s && PRINTED.has(s.kind ?? "other"))
    .filter((s) => (seen.has(s.headline) ? false : (seen.add(s.headline), true)))
    .sort((a, b) => (b.badge ? 1 : 0) - (a.badge ? 1 : 0) || b.importance - a.importance);
}

/** On a week without big news the paper writes about your results. */
function aboutYou(game: GameState, report: WeekReport): Story | null {
  const d = report.digest, open = report.shops.length;
  if (!d || (!open && !report.group)) return null;
  const { profit, revenue, mood, best } = d.result, who = game.companyName, top = [...d.places].sort((a, b) => b.profit - a.profit)[0];
  const sold = `${who} sold for ${usd0(revenue)} this week${open > 1 ? ` in ${open} cafés` : ""}`;
  const headline = open === 1 && !report.group ? (profit < 0 ? `New faces at ${who}, but the till stays light` : `${who} pours a profit of ${usd0(profit)}`)
    : best ? `Record week for ${who}` : mood === "loss" ? `${who} spends more than it earns` : mood === "down" ? `${who} has a slower week` : mood === "good" ? `${who} speeds up` : `${who} keeps a steady pace`;
  return { headline, body: `${sold} and ${profit < 0 ? `lost ${usd0(-profit)}` : `kept ${usd0(profit)}`}.${top && d.places.length > 1 ? ` ${top.name} in ${CITIES[top.city].name} did best.` : ""}`, section: "coffee", importance: 0, badge: "you" };
}

export function Paper({ game, report }: { game: GameState; report: WeekReport }) {
  const go = useGoTo(), night = useTheme() === "dark", [section, setSection] = useState<"top" | StorySection>("top");
  const stories = useMemo(() => printed(report), [report]);
  const own = useMemo(() => aboutYou(game, report), [game, report]);
  const big = !!stories[0] && (!!stories[0].badge || stories[0].importance >= 45);
  const front = big || !own ? stories : [own, ...stories];
  const [lead, ...rest] = section === "top" ? front.slice(0, 9) : stories.filter((s) => s.section === section);
  // The picture: a city with news this week, otherwise one of yours, a different one every week.
  const local = report.news.filter((n) => n.scope === "world").map((n) => ({ text: n.text, city: game.cities.find((c) => n.text.includes(CITIES[c].name)) })).find((x) => x.city);
  const city: CityId = local?.city ?? game.cities[report.week % game.cities.length] ?? game.startCity;
  const tabs = SECTIONS.filter((t) => t.id === "top" || stories.some((s) => s.section === t.id));
  const target = (s: Story) => (s.startupId && game.startups?.[s.startupId] ? { kind: "startup" as const, startupId: s.startupId } : s.listedId && game.exchange?.companies[s.listedId] ? { kind: "listed" as const, listedId: s.listedId } : null);
  const article = (s: Story, k: number, first: boolean) => {
    const to = target(s), Tag = to ? "button" : "div";
    return (
      <Tag key={k} className={first ? "tdr-lead" : "tdr-story"} {...(to ? { onClick: () => go(to) } : {})}>
        <span className="tdr-kick">{!first && <Logo logo={s.logo} size={24} />}{s.badge ? <em>{BADGE[s.badge]}</em> : null}{s.tag ?? (first && s.badge ? "" : SECTIONS.find((x) => x.id === s.section)?.label)}</span>
        <b>{s.headline}</b>
        {first && section === "top" && <span className="tdr-photo"><Art name={`city-${city}`} alt={CITIES[city].name} /><i>{local ? local.text : `${CITIES[city].name} this week.`}</i></span>}
        {s.chip && <span className="tdr-chip">{s.chip.label} <strong>{brief(s.chip.amount)}</strong></span>}
        {s.body && <span className="tdr-body">{s.body}</span>}
      </Tag>
    );
  };
  return (
    <article className="tdr">
      <header>
        <svg className="tdr-mark" viewBox="0 0 120 26" aria-hidden><path d="M2 14h38M80 14h38M8 17.5h26M86 17.5h26" /><ellipse cx="60" cy="14" rx="8" ry="10.5" transform="rotate(28 60 14)" /><path className="cut" d="M64.5 5.2c-6 4.5-2 11.5-9 17.5" /></svg>
        <h3>The Daily Roast</h3>
        <div><span>Week {(report.week % 52) + 1}, {START_YEAR + Math.floor(report.week / 52)}</span><span>{night ? "Night edition" : "Morning edition"}</span><span>No. {report.week + 1}</span></div>
      </header>
      {tabs.length > 1 && <nav>{tabs.map((t) => <button key={t.id} className={section === t.id ? "on" : ""} aria-pressed={section === t.id} onClick={() => setSection(t.id)}>{t.label}</button>)}</nav>}
      {lead ? article(lead, 0, true) : <div className="tdr-lead"><b>A quiet week in town</b><span className="tdr-photo"><Art name={`city-${city}`} alt={CITIES[city].name} /><i>{CITIES[city].name} this week.</i></span><span className="tdr-body">No votes, no sales, no shocks on the market.</span></div>}
      {rest.length > 0 && <div className="tdr-cols">{rest.map((s, k) => article(s, k + 1, false))}</div>}
    </article>
  );
}
