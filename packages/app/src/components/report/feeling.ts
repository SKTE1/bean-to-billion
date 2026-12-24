import type { GameState, WeekDigest, WeekReport } from "@b2b/engine";
import { usd0 } from "../../lib/format";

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
