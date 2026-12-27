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

/** A share that moved while nothing happened: worth a line, not a place on the front page. */
export const noNews = (s: Story): boolean => /(without news|nobody knows why)$/.test(s.headline);

export interface Edition {
  /** How the week went for all shares, on top of the paper. */ market?: Story;
  /** The big one, and two next to each other under it. */ lead?: Story; pair: Story[];
  /** About companies you own shares of: they come with those shares. */ shares: Story[];
  /** Your startups and your fund; and how the votes in your boards went. */ startups: Story[]; votes: Story[];
  /** What moves the exchange, and the rest of the world. */ exchange: Story[]; more: Story[];
}
/** The front page first, then what is about your own money, then the rest. How the market did only becomes a story of its own when nothing is bigger. */
export function edition(report: WeekReport): Edition {
  const all = printed(report), own = new Set(report.digest?.market?.own.map((x) => x.id)), market = all.find((s) => s.sides), lead = all.find((s) => !noNews(s)) ?? all[0];
  const left = all.filter((s) => s !== lead && s !== market), front = left.filter((s) => !noNews(s) && s.kind !== "vote").slice(0, 2), pair = left.length > 3 && front.length === 2 ? front : [];
  const out: Edition = { market, lead, pair, shares: [], startups: [], votes: [], exchange: [], more: [] };
  for (const s of left) if (!pair.includes(s)) (s.listedId && own.has(s.listedId) ? out.shares : s.badge && s.kind === "vote" ? out.votes : s.badge ? out.startups : s.move !== undefined ? out.exchange : out.more).push(s);
  return out;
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
