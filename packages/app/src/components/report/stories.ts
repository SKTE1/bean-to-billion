import { LISTED_SECTORS, SECTORS, type GameState, type ListedSector, type StartupSector, type Story, type WeekReport } from "@b2b/engine";
import type { Picture } from "./pictures";

const PRINTED = new Set(["vote", "sale", "market"]);
const SECTION = { coffee: "Coffee", markets: "The market", startups: "Startups", world: "World" } as const;
const LISTED: Record<ListedSector, Picture> = {
  coffee: "coffee", food: "food", retail: "consumer", luxury: "luxury", hotels: "hotels", travel: "travel", tech: "tech", media: "media",
  finance: "fintech", property: "proptech", energy: "climate", industry: "industry", telecom: "telecom", health: "health", mobility: "logistics",
};
const byLabel = <K extends string>(list: Record<K, { label: string }>, label?: string) => (Object.keys(list) as K[]).find((k) => list[k].label === label);

/** What the paper prints, most important first. Your own doings are for the rest of the report, unless they are big news. */
export function printed(report: WeekReport): Story[] {
  const seen = new Set<string>(), weight = (s: Story) => (s.badge === "you" && s.importance < 90 ? s.importance - 45 : s.importance);
  return report.news.map((n) => n.story).filter((s): s is Story => !!s && PRINTED.has(s.kind ?? "other"))
    .filter((s) => (seen.has(s.headline) ? false : (seen.add(s.headline), true)))
    .sort((a, b) => weight(b) - weight(a));
}

export interface Edition { /** How the week went for all shares, on top of the paper. */ market?: Story; lead?: Story; /** About you, or something you own a part of. */ yours: Story[]; others: Story[] }
/** One big story, then what is about you, then the rest. How the market did only becomes a story of its own when nothing is bigger. */
export function edition(report: WeekReport): Edition {
  const all = printed(report), market = all.find((s) => s.sides), lead = all[0], rest = all.slice(1).filter((s) => s !== market);
  return { market, lead, yours: rest.filter((s) => s.badge), others: rest.filter((s) => !s.badge) };
}

/** The drawing next to a story and the word above it. */
export function subject(game: GameState, s: Story): { picture: Picture; label: string } {
  if (s.tag === "Rich list") return { picture: "rich", label: s.tag };
  const startup = s.section === "startups" || s.startupId ? (s.startupId && game.startups?.[s.startupId]?.sector) || byLabel<StartupSector>(SECTORS, s.tag) : undefined;
  if (startup) return { picture: startup, label: `${SECTORS[startup].label} startup` };
  const listed = (s.listedId && game.exchange?.companies[s.listedId]?.sector) || byLabel<ListedSector>(LISTED_SECTORS, s.tag);
  if (listed) return { picture: LISTED[listed], label: LISTED_SECTORS[listed].label };
  const label = s.tag ?? SECTION[s.section];
  if (s.kind === "sale" || s.badge === "you") return { picture: "deal", label };
  if (s.section === "coffee") return { picture: "coffee", label };
  return { picture: (s.move ?? 0) < 0 ? "down" : "up", label };
}
