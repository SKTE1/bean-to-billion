import { auctionOpen } from "./airports";
import { netWorth } from "./boards";
import { CRISES } from "./crisisdata";
import { crownWaits } from "./crown";
import { groupMoney } from "./groupCash";
import { inboxItems, type InboxItem, type InboxLink } from "./inbox";
import { cargoOf, projectOf } from "./mega";
import type { Cents } from "./money";
import { battleOf, challenger } from "./moguls";
import { smallJobs, smallLimits, type SmallDone } from "./small";
import type { ShowKind } from "./shows";
import { playOnOpen } from "./tips";
import type { GameState, WeekReport } from "./types";

/**
 * Playing on: week after week without you, until something big happens. This says when that is. Everything the desk can do without
 * you for a while goes on; a rival, a call, a final, a vote, or your money going the wrong way does not.
 */
export const PLAY_ON_WEEKS = 26;
export const canPlayOn = (s: GameState): boolean => !s.gameOver && playOnOpen(s);
export interface Halt { icon: string; title: string; text?: string; link?: InboxLink; /** A screen of its own opens by itself. */ self?: true; /** The report of this week shows it. */ report?: true }

/** What makes you stop: everything that asks you something, or only what you would not want to miss. */
export type PlayOnFor = "asks" | "big";
/** Things on the desk that are too big to walk past, whoever runs the part they are about. */
const HUGE = ["cash", "bills", "covenant", "covrisk", "bid", "board", "fine", "hearing", "law", "list", "order", "rival", "crown"], BIG = new Set([...HUGE, "crisis", "found", "hoard", "poach", "probe", "race", "state"]);
/** Things somebody else answers when you say nothing: only the big ones are worth a stop. */
const ASKS = new Set(["air", "ask", "case", "energy", "industry", "lab", "mega", "scene", "look", "empty"]);
/** Moments that ask something of you, or come once a year. A magazine cover or a ribbon passes by. */
const SHOWS: Partial<Record<ShowKind, [icon: string, title: string]>> = { final: ["🏆", "A final of one of your clubs"], call: ["📞", "Somebody is on the phone"], verdict: ["⚖️", "The judge has made up their mind"], launch: ["🤖", "Your new AI model goes on stage"], year: ["🎉", "A year is over"] };
const kindOf = (i: InboxItem): string => i.id.split(":")[0]!;

/** What is on the desk and can't wait for weeks. */
export function bigItems(s: GameState, what: PlayOnFor = "asks"): InboxItem[] {
  if (what === "big") return inboxItems(s).filter((i) => HUGE.includes(kindOf(i)));
  const limit = s.small?.limit || smallLimits(s)[1]!, small = new Set(smallJobs(s, limit).filter((j) => j.size <= limit).map((j) => j.id.split(":").slice(0, 2).join(":")));
  return inboxItems(s).filter((i) => {
    const kind = kindOf(i);
    if (BIG.has(kind) || (kind === "empty" && i.priority === "urgent")) return true;
    // A question to a part of your group is called by its week on the desk; there is one at a time.
    return ASKS.has(kind) && !small.has(kind) && !small.has(i.id.split(":").slice(0, 2).join(":"));
  });
}
const linkOf = (i: InboxItem): Halt => ({ icon: i.icon, title: i.title, text: i.text, ...(i.link ? { link: i.link } : {}) });

/** What stops the weeks now, or null when they can go on. `known` = what was on the desk when you started. */
export function haltNow(s: GameState, known: ReadonlySet<string> = new Set(), what: PlayOnFor = "asks", report?: WeekReport): Halt | null {
  if (s.gameOver) return { icon: "🚨", title: "The game is over" };
  const C = s.crown;
  if (C && crownWaits(s) && (C.fresh || !known.has(`crown:${C.phase}:${C.from}:${C.round}`))) return { icon: "👑", title: C.phase === "asked" ? `${C.foe!.name} wants to talk to you` : C.phase === "won" || C.phase === "lost" ? "The vote is over" : C.fresh ? `Round ${C.round} against ${C.foe!.name} is over` : C.phase === "vote" ? "The shareholders vote today" : `Round ${C.round + 1} against ${C.foe!.name}`, ...(C.phase === "on" && !C.fresh ? { link: { kind: "crown" as const } } : { self: true as const }) };
  if (s.pendingEvents.length) return { icon: "⚠️", title: "Something happened that you decide about", self: true };
  if (report?.digest?.finals?.length) return { icon: "🏆", title: report.digest.finals.length === 1 ? "The final has been played" : `${report.digest.finals.length} finals have been played`, report: true };
  if (s.party) return { icon: "🎉", title: "Something to celebrate", self: true };
  const open = s.shows?.open;
  const big = open && !open.done && SHOWS[open.kind];
  if (big && (what === "asks" || open.kind === "final" || open.kind === "year")) return { icon: big[0], title: big[1], self: true };
  const foe = challenger(s), battle = foe && battleOf(s, foe);
  if (battle && !known.has(`rival:${foe.id}:${foe.battle!.week}`)) return { icon: "⚔️", title: `${foe.name}: ${battle.title}`, text: battle.text, self: true };
  if (s.crises?.now && s.crises.now.week >= s.week - 1) return { icon: "🌍", title: CRISES[s.crises.now.kind].name, self: true };
  if (auctionOpen(s)) return { icon: "🔨", title: "An airport is for sale today", self: true };
  // The rocket everybody talks about. The others your people send up by themselves.
  const sp = projectOf(s, "space")?.space, up = sp?.launch, load = up && up.week <= s.week && !sp!.auto ? cargoOf(up) : null;
  if (load && (sp!.n < 3 || load.first || (!!load.big && sp!.bigGood === 0))) return { icon: "🚀", title: "A launch today", self: true };
  if (s.partsNew?.length) return { icon: "✨", title: "Something new to do", self: true };
  const item = bigItems(s, what).find((i) => !known.has(i.id));
  if (item) return linkOf(item);
  // Money that goes the wrong way, for more than one bad week.
  const last = (s.money?.weeks ?? []).slice(-3);
  if (last.length === 3 && last.every((w) => w.profit < 0) && !known.has("loss")) return { icon: "📉", title: "You lose money three weeks in a row", text: "Better have a look at what costs so much.", link: { kind: "office", dept: "desk" } };
  return null;
}
/** What you knew when you pressed the button: that does not stop you again. */
export function knownNow(s: GameState): Set<string> {
  const known = new Set(inboxItems(s).map((i) => i.id)), last = (s.money?.weeks ?? []).slice(-3);
  if (last.length === 3 && last.every((w) => w.profit < 0)) known.add("loss");
  return known;
}

/** The weeks you played on, in one page. */
export interface PlayedOn { from: number; weeks: number; profit: Cents; best: Cents; worst: Cents; week: Cents[]; cash: [Cents, Cents]; worth: [Cents, Cents]; done: SmallDone[]; heads: { week: number; text: string }[]; plans: number; halt: Halt | null }
export function startPlayed(s: GameState): PlayedOn { return { from: s.week, weeks: 0, profit: 0, best: 0, worst: 0, week: [], cash: [groupMoney(s), 0], worth: [netWorth(s), 0], done: [], heads: [], plans: 0, halt: null }; }
export function addPlayed(p: PlayedOn, s: GameState, small: SmallDone[] = []): void {
  const w = s.money?.weeks.at(-1), profit = w?.profit ?? 0;
  p.weeks += 1; p.profit += profit; p.week.push(profit); p.best = Math.max(...p.week); p.worst = Math.min(...p.week); p.cash[1] = groupMoney(s); p.worth[1] = netWorth(s);
  p.done.push(...small); p.plans = s.proposals.length;
  // The one story of the week that is about you, if there was a real one.
  const top = s.news.filter((n) => n.week === s.week - 1 && n.story && (n.story.badge === "you" || n.story.importance >= 85)).sort((a, b) => b.story!.importance - a.story!.importance)[0];
  if (top && !p.heads.some((h) => h.text === top.story!.headline)) p.heads.push({ week: top.week, text: top.story!.headline });
}
