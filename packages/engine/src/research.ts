import { cents, type Cents } from "./money";
import { expense } from "./ledger";
import { hqCity, officeIn } from "./office";
import type { Account, Entity, GameState, NewsItem, ResearchId } from "./types";

export interface ResearchDef {
  id: ResearchId;
  label: string;
  icon: string;
  cost: Cents;
  weeks: number;
  requires: ResearchId[];
  needsRoastery?: boolean;
  what: string;
  /** Running cost per week once done. */
  upkeep?: Cents;
}

/** The coffee R&D tree. Each project is paid weekly while it runs. */
export const RESEARCH: Record<ResearchId, ResearchDef> = {
  barista_academy: { id: "barista_academy", label: "Barista Academy", icon: "🎓", cost: cents(12_000), weeks: 6, requires: [],
    what: "Your own training programme: every new barista starts 8 skill points better." },
  loyalty_app: { id: "loyalty_app", label: "Loyalty app", icon: "📱", cost: cents(45_000), weeks: 12, requires: [], upkeep: cents(300),
    what: "Stamps and pre-ordering on the phone: regulars come back more often (+5% guests in every café). $300/week to run." },
  roasting: { id: "roasting", label: "Roasting know-how", icon: "🔥", cost: cents(20_000), weeks: 8, requires: [],
    what: "Learn to roast. Unlocks building your own roastery, which supplies your cafés with cheaper beans." },
  direct_trade: { id: "direct_trade", label: "Direct trade", icon: "🤝", cost: cents(30_000), weeks: 10, requires: ["roasting"],
    what: "Buy green coffee straight from farms (−8% on green beans) and unlocks buying your own plantations." },
  bottled_cold_brew: { id: "bottled_cold_brew", label: "Bottled cold brew", icon: "🧃", cost: cents(60_000), weeks: 12, requires: ["roasting"], needsRoastery: true,
    what: "A bottled product for supermarkets in every city you're in. Sales grow with your brand." },
};
export const RESEARCH_IDS = Object.keys(RESEARCH) as ResearchId[];

export const researched = (s: GameState, id: ResearchId) => s.research?.done[id] !== undefined;

export function researchBlocked(s: GameState, id: ResearchId): string | null {
  const d = RESEARCH[id];
  if (!officeIn(s, hqCity(s))) return "R&D works from your head office — rent an office floor first.";
  if (researched(s, id)) return "Already done.";
  if (s.research.current) return `${RESEARCH[s.research.current.id].label} is still running.`;
  const missing = d.requires.filter((r) => !researched(s, r));
  if (missing.length) return `Needs ${missing.map((r) => RESEARCH[r].label).join(" and ")} first.`;
  if (d.needsRoastery && !s.supply?.roastery) return "Needs your own roastery.";
  return null;
}

export function startResearch(s: GameState, id: ResearchId): string | null {
  const err = researchBlocked(s, id);
  if (err) return err;
  s.research.current = { id, weeksLeft: RESEARCH[id].weeks, spent: 0 };
  return null;
}

/** Pay this week's share of the running project and of finished products' upkeep. */
export function tickResearch(s: GameState, co: Entity, weekPnl: Partial<Record<Account, Cents>>, say: (t: string, tone: NewsItem["tone"]) => void): void {
  for (const id of RESEARCH_IDS) if (researched(s, id) && RESEARCH[id].upkeep) expense(co, "fees", RESEARCH[id].upkeep!, weekPnl);
  const cur = s.research.current;
  if (!cur) return;
  const d = RESEARCH[cur.id];
  const pay = cur.weeksLeft <= 1 ? d.cost - cur.spent : Math.round(d.cost / d.weeks);
  expense(co, "fees", pay, weekPnl);
  cur.spent += pay;
  cur.weeksLeft -= 1;
  if (cur.weeksLeft <= 0) {
    s.research.done[cur.id] = s.week;
    s.research.current = null;
    say(`🧪 Research done: ${d.label}. ${d.what}`, "good");
  }
}
