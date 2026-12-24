import { useMemo, useState } from "react";
import { CITIES, START_YEAR, type CityId, type GameState, type Story, type StorySection, type WeekReport } from "@b2b/engine";
import { usd } from "../../lib/format";
import { useTheme } from "../../lib/settings";
import { useApp } from "../../store";
import { Art } from "../../ui/Art";
import { Icon } from "../../ui/Icon";
import { PriceChart } from "../../ui/PriceChart";
import { Logo } from "../OutcomeSheet";
import { brief, change, useGoTo } from "./parts";

const SECTIONS: { id: "top" | StorySection; label: string }[] = [{ id: "top", label: "Front page" }, { id: "coffee", label: "Coffee" }, { id: "markets", label: "Markets" }, { id: "startups", label: "Startups" }, { id: "world", label: "World" }];
const PRINTED = new Set(["vote", "sale", "market"]);
const BADGE = { hold: "You hold shares", vote: "Your vote", you: "You" } as const;

/** What the paper prints, most important first. Your own doings are for the rest of the report, unless they are big news. */
function printed(report: WeekReport): Story[] {
  const seen = new Set<string>(), weight = (s: Story) => (s.badge === "you" && s.importance < 90 ? s.importance - 45 : s.importance);
  return report.news.map((n) => n.story).filter((s): s is Story => !!s && PRINTED.has(s.kind ?? "other"))
    .filter((s) => (seen.has(s.headline) ? false : (seen.add(s.headline), true)))
    .sort((a, b) => weight(b) - weight(a));
}

/** The front page: the biggest stories, and at least one from every part of the paper. */
function frontPage(all: Story[]): Story[] {
  const page = all.slice(0, 7);
  for (const s of all.slice(7)) if (page.length < 9 && !page.some((x) => x.section === s.section)) page.push(s);
  return [...page, ...all.slice(7).filter((s) => !page.includes(s))].slice(0, 9);
}

const Move = ({ x }: { x: number }) => <span className={`tdr-move ${x < 0 ? "neg" : "pos"}`}><Icon name={x < 0 ? "down" : "up"} size={12} />{change(x).slice(1)}</span>;

export function Paper({ game, report }: { game: GameState; report: WeekReport }) {
  const go = useGoTo(), night = useTheme() === "dark", [section, setSection] = useState<"top" | StorySection>("top");
  const stories = useMemo(() => printed(report), [report]);
  const [lead, ...rest] = section === "top" ? frontPage(stories) : stories.filter((s) => s.section === section);
  // The picture: a city with news this week, otherwise one of yours, a different one every week.
  const local = report.news.filter((n) => n.scope === "world").map((n) => ({ text: n.text, city: game.cities.find((c) => n.text.includes(CITIES[c].name)) })).find((x) => x.city);
  const city: CityId = local?.city ?? game.cities[report.week % game.cities.length] ?? game.startCity;
  const tabs = SECTIONS.filter((t) => t.id === "top" || stories.some((s) => s.section === t.id));
  const setSheet = useApp((s) => s.setSheet), close = useApp((s) => s.closeWeekReport);
  const target = (s: Story) => (s.startupId && game.startups?.[s.startupId] ? { kind: "startup" as const, startupId: s.startupId } : s.listedId && game.exchange?.companies[s.listedId] ? { kind: "listed" as const, listedId: s.listedId } : null);
  // A story about shares comes with their price: of the company, or of all shares together.
  const line = (s: Story) => {
    const c = s.listedId ? game.exchange?.companies[s.listedId] : undefined, values = c ? c.history.slice(-26) : s.market ? game.exchange?.index.slice(-26) : undefined;
    if (!values || values.length < 4) return null;
    return { values, text: c ? `${c.name}: from ${usd(values[0]!)} to ${usd(values.at(-1)!)} a share in ${values.length} weeks.` : `All shares together, the last ${values.length} weeks.` };
  };
  const article = (s: Story, k: number, first: boolean) => {
    const to = target(s), rich = s.tag === "Rich list", Tag = to || rich ? "button" : "div";
    return (
      <Tag key={k} className={first ? "tdr-lead" : "tdr-story"} {...(rich ? { onClick: () => { close(); setSheet({ kind: "rich" }); } } : to ? { onClick: () => go(to) } : {})}>
        <span className="tdr-kick">{!first && <Logo logo={s.logo} size={24} />}{s.badge ? <em>{BADGE[s.badge]}</em> : null}{s.tag ?? (first && s.badge ? "" : SECTIONS.find((x) => x.id === s.section)?.label)}{!!s.move && Math.abs(s.move) >= 0.002 && <Move x={s.move} />}</span>
        <b>{s.headline}</b>
        {first && line(s) ? <span className="tdr-price"><PriceChart values={line(s)!.values} height={88} /><i>{line(s)!.text}</i></span>
          : first && section === "top" && <span className="tdr-photo"><Art name={`city-${city}`} alt={CITIES[city].name} /><i>{local ? local.text : `${CITIES[city].name} this week.`}</i></span>}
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
