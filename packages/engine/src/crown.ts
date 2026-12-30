import { netWorth } from "./boards";
import type { FeatureCtx, Say } from "./features";
import { groupMoney, raiseCash } from "./groupCash";
import { expense, post } from "./ledger";
import type { Cents } from "./money";
import { noteMoney } from "./moneyNotes";
import { rankOn, richList } from "./richlist";
import { Rng } from "./rng";
import { clamp, fmtM } from "./sisters";
import { remember } from "./trophies";
import type { Entity, GameState } from "./types";
import { partOpen } from "./unlockdata";

/**
 * Number one: the last chapter. When you are nearly the richest person there is, the one above you wants to know who of you two is.
 * No questions with three answers here. You have so many teams and so many fronts, they too, and nobody can be everywhere. Who sends
 * more people to a front moves it their way, and customers move with it. After five rounds the shareholders vote, one front at a time.
 * It never ends the game: whoever wins, everybody plays on.
 */
export type FrontId = "guests" | "rooms" | "shops" | "ai" | "sky" | "works" | "name";
export interface Front { id: FrontId; /** From -3 (all theirs) to 3 (all yours). */ at: number }
export type Habit = "guard" | "chase" | "sneak";
export type Teams = Partial<Record<FrontId, number>>;
export interface CrownRow { id: FrontId; you: number; them: number; from: number; to: number }
export interface CrownState {
  /** wait: not yet. asked: they called you. on: the rounds. vote: the shareholders come together. */
  phase: "wait" | "asked" | "on" | "vote" | "won" | "lost";
  /** The week they call, or in which you may try again. */ from: number;
  foe?: { name: string; company: string; listedId?: string; habit: Habit; worth: Cents; start: Cents };
  /** What you were worth when it began: prices go by it. */ size: Cents; you0: Cents;
  round: number; /** The week in which this round is decided, or the vote is held. */ due: number;
  fronts: Front[]; plan: Teams; /** Whether you placed them yourself this round. */ set?: true; extra: number; bought: number;
  /** Where they go this round, and where your people saw them. */ theirs: Teams; seen: FrontId[]; hot: FrontId; hots: FrontId[];
  log: { week: number; round: number; hot: FrontId; rows: CrownRow[] }[]; /** The last round has not been looked at yet. */ fresh?: true;
  votes?: { id: FrontId; you: boolean; p: number }[]; speech?: FrontId; prize?: { shares?: number; part?: number; cash?: Cents; fee?: Cents }; ended?: number;
  /** The votes were counted again, and this is what you got back. */
  recount?: Cents;
  /** You lost to them before, and challenge them again. */
  again?: boolean;
  /** The founder who had to step back: what is left of what they had. */ fell?: Record<string, number>;
}
export type CrownDecision = { type: "crownAnswer"; yes: boolean } | { type: "crownPlan"; plan: Teams } | { type: "crownTeam" } | { type: "crownLook"; front: FrontId }
  | { type: "crownVote"; speech: FrontId } | { type: "crownSeen" } | { type: "crownStop" } | { type: "crownAgain" };

export const FRONTS: Record<FrontId, { label: string; icon: string; what: string; hot: string; from: string[] }> = {
  guests: { label: "Tables", icon: "cup", what: "Who drinks and eats where", hot: "Food festivals in every city", from: ["☕", "🍽️"] },
  rooms: { label: "Rooms", icon: "bed", what: "Who sleeps and works in whose buildings", hot: "The busiest summer in years", from: ["🏨", "🏢"] },
  shops: { label: "Shops", icon: "cart", what: "Where people buy", hot: "The sales start everywhere", from: ["🛍️"] },
  ai: { label: "AI", icon: "chip", what: "Whose AI everybody uses", hot: "Every company picks its AI this month", from: ["🤖"] },
  sky: { label: "The sky", icon: "plane", what: "Who flies the world around", hot: "Everybody flies home for the holidays", from: ["✈️"] },
  works: { label: "Works", icon: "factory", what: "Who makes what all others need", hot: "Orders pile up in every harbour", from: ["🏭", "⚡", "🏗️"] },
  name: { label: "The street", icon: "heart", what: "What people say about you", hot: "Elections: everybody has an opinion", from: ["🏟️"] },
};
export const HABITS: Record<Habit, { label: string; text: string }> = {
  guard: { label: "Careful", text: "Holds on to what is theirs, and goes where it counts double." },
  chase: { label: "Proud", text: "Always wants back what you have just won." },
  sneak: { label: "Sly", text: "Goes where you had the fewest people last time." },
};
export const CROWN_ROUNDS = 5, CROWN_WEEKS = 5, CROWN_TEAMS = 6, CROWN_MOST = 4;
const WAIT = 6, LATER = 26, AGAIN = 52, FROM: Cents = 100_000_000_000_00, EXTRA = [0.002, 0.005, 0.012], LOOK = 0.0015, PART = 0.03, VOTE_IN = 2;

const main = (s: GameState): Entity => s.entities[s.mainCompanyId]!;
const nice = (x: number): Cents => { const p = 10 ** Math.max(4, Math.floor(Math.log10(Math.max(1, x))) - 1); return Math.round(x / p) * p; };
const sum = (t: Teams): number => Object.values(t).reduce((a, n) => a + (n ?? 0), 0);
const rngOf = (s: GameState, C: CrownState, what: string) => Rng.fromSeed(s.seed, `crown:${what}:${C.from}:${C.round}`);
const first = (name: string) => name.split(" ")[0]!;
const story = (C: CrownState, headline: string, body: string, importance: number) => ({ headline, body, company: C.foe!.company, logo: { icon: "👑", color: "#c8873a" }, tag: "Number one", badge: "you" as const, section: "world" as const, importance, kind: "other" as const });

/** What a front sells for you in a week, over the last month. */
export function frontSales(s: GameState, id: FrontId): Cents {
  const weeks = (s.money?.weeks ?? []).slice(-4), all = weeks.map((w) => (w.parts ?? []).filter((p) => id === "name" || FRONTS[id].from.includes(p.icon)).reduce((a, p) => a + Math.max(0, p.revenue), 0));
  return Math.round((all.reduce((a, x) => a + x, 0) / Math.max(1, all.length)) * (id === "name" ? 0.12 : 1));
}
/** What a front brings or costs you a week where it stands now: customers who came to you, or went to them. */
export const frontWeek = (s: GameState, f: Front): Cents => Math.round((frontSales(s, f.id) * PART * f.at) / 3);
export const crownWeek = (s: GameState): Cents => { const C = s.crown; if (!C || C.phase === "wait" || C.phase === "asked") return 0; const k = fade(s, C); return Math.round(C.fronts.reduce((a, f) => a + frontWeek(s, f), 0) * k); };
/** Afterwards people slowly go back to what they like best. */
const fade = (s: GameState, C: CrownState): number => (C.ended === undefined ? 1 : clamp(1 - (s.week - C.ended) / 52, 0, 1));

/** The fronts between you: what people say, and the biggest of what you do. Always an odd number, so that there is a winner. */
function pickFronts(s: GameState): FrontId[] {
  const mine = (["guests", "rooms", "shops", "ai", "sky", "works"] as FrontId[]).map((id) => ({ id, x: frontSales(s, id) })).filter((f) => f.x > 0).sort((a, b) => b.x - a.x);
  const n = mine.length >= 4 ? 4 : mine.length >= 2 ? 2 : 0, on = new Set<FrontId>([...mine.slice(0, n).map((f) => f.id), "name"]);
  return n ? (Object.keys(FRONTS) as FrontId[]).filter((id) => on.has(id)) : [];
}
/** Only for who is really close: one of the first five, with a good part of what the richest has. */
export function crownReady(s: GameState): boolean {
  const W = netWorth(s);
  if (!partOpen(s, "exchange") || s.gameOver || W < FROM || pickFronts(s).length < 3) return false;
  const list = richList(s).filter((p) => !p.rival);
  return (rankOn(list, W) ?? 999) <= 5 && W >= list[0]!.worth * 0.3;
}

function meet(s: GameState, C: CrownState): void {
  const top = richList(s).find((p) => !p.rival)!, habit = (["guard", "chase", "sneak"] as Habit[])[[...top.name].reduce((a, ch) => a + ch.charCodeAt(0), 0) % 3]!;
  C.foe = { name: top.name, company: top.from, ...(top.listedId ? { listedId: top.listedId } : {}), habit, worth: top.worth, start: top.worth };
}
/** How rich they are now. */
export function foeWorth(s: GameState): Cents { const C = s.crown; return !C?.foe ? 0 : richList(s).find((p) => p.name === C.foe!.name)?.worth ?? C.foe.worth; }

/** How many teams you have this round, and how many they have. */
export const yourTeams = (C: CrownState): number => CROWN_TEAMS + C.extra;
export const theirTeams = (C: CrownState): number => sum(C.theirs);
/** The next extra team, or null when there are none left to hire. */
export const teamPrice = (C: CrownState): Cents | null => (EXTRA[C.extra] === undefined ? null : nice(C.size * EXTRA[C.extra]!));
export const lookPrice = (C: CrownState): Cents => nice(C.size * LOOK);

/** How many they send. They hire somebody when you hire many, and work harder when you lead: money helps you, but not for nothing. */
function theirNumber(s: GameState, C: CrownState): number {
  const ahead = C.fronts.filter((f) => f.at > 0).length - C.fronts.filter((f) => f.at < 0).length;
  return (C.foe!.worth >= netWorth(s) ? 7 : 6) + (C.bought >= 2 ? 1 : 0) + clamp(ahead, 0, 2);
}
/** Where they go. They know where you were last time, and each has a habit: whoever sees it, can use it. Who is behind works harder. */
function theirPlan(s: GameState, C: CrownState): Teams {
  const rng = rngOf(s, C, "plan"), H = C.foe!.habit, n = theirNumber(s, C), out: Teams = {}, last = C.log.at(-1), full = (last?.rows.find((r) => r.id === last.hot)?.you ?? 0) >= CROWN_MOST;
  const weight = (f: Front): number => 1 + (f.id === C.hot ? (H === "guard" ? 1.6 : 0.8) + (full ? 0.6 : 0) : 0) + (H === "guard" ? Math.max(0, -f.at) * 0.5 : H === "chase" ? Math.max(0, f.at) * 0.9 + ((last?.rows.find((r) => r.id === f.id && r.to > r.from)) ? 1.2 : 0) : last ? Math.max(0, 2.4 - 0.9 * (last.rows.find((r) => r.id === f.id)?.you ?? 0)) : 0) + rng.range(0, 0.7);
  const w = C.fronts.map((f) => ({ id: f.id, w: f.at <= -3 && H !== "guard" ? 0.3 : weight(f) }));
  // One by one to where the most is still missing.
  for (let i = 0; i < n; i++) { const next = w.filter((x) => (out[x.id] ?? 0) < CROWN_MOST).sort((a, b) => b.w / ((out[b.id] ?? 0) + 0.6) - a.w / ((out[a.id] ?? 0) + 0.6))[0]!; out[next.id] = (out[next.id] ?? 0) + 1; }
  return out;
}
/** What your people do when you say nothing: the same as last time, or a bit everywhere. */
function usualPlan(C: CrownState, teams = yourTeams(C)): Teams {
  const out: Teams = {}, order = [...C.fronts].sort((a, b) => Number(b.id === C.hot) - Number(a.id === C.hot) || a.at - b.at).map((f) => f.id);
  for (let i = 0; i < teams; i++) { const id = order[i % order.length]!; out[id] = (out[id] ?? 0) + 1; }
  return out;
}
function newRound(s: GameState, C: CrownState): void {
  const rng = rngOf(s, C, "hot"), left = C.fronts.map((f) => f.id).filter((id) => !C.hots.includes(id));
  C.hot = rng.pick(left.length ? left : C.fronts.map((f) => f.id)); C.hots = [...C.hots, C.hot];
  C.bought = C.extra; C.extra = 0; delete C.set; C.due = s.week + CROWN_WEEKS;
  C.theirs = theirPlan(s, C);
  const eyes = C.fronts.map((f) => f.id); C.seen = [];
  for (let i = 0; i < 2; i++) C.seen.push(eyes.splice(rng.int(0, eyes.length - 1), 1)[0]!);
  C.plan = usualPlan(C);
}

/** One front in a round: more teams than they have moves it a step, three more two steps, and it counts double where everybody looks. */
export const crownStep = (you: number, them: number, hot: boolean): number => { const d = you - them; return (d === 0 ? 0 : Math.sign(d) * (Math.abs(d) >= 3 ? 2 : 1)) * (hot ? 2 : 1); };
function fight(s: GameState, C: CrownState, say: Say): void {
  if (!C.set) C.plan = usualPlan(C);
  const rows = C.fronts.map((f): CrownRow => { const you = C.plan[f.id] ?? 0, them = C.theirs[f.id] ?? 0, from = f.at; f.at = clamp(f.at + crownStep(you, them, f.id === C.hot), -3, 3); return { id: f.id, you, them, from, to: f.at }; });
  const net = rows.reduce((a, r) => a + r.to - r.from, 0), won = rows.filter((r) => r.to > r.from), lost = rows.filter((r) => r.to < r.from), names = (l: CrownRow[]) => l.map((r) => FRONTS[r.id].label.toLowerCase()).join(", ");
  C.log.push({ week: s.week, round: C.round, hot: C.hot, rows }); C.fresh = true;
  const c = s.exchange?.companies[C.foe!.listedId ?? ""], k = Math.exp(-0.02 * net);
  if (c) { c.price = Math.max(50, Math.round(c.price * k)); c.lift = clamp((c.lift ?? 0) + Math.log(k), -1.8, 1.8); }
  if (s.ownListing) s.ownListing.sentiment = clamp(s.ownListing.sentiment + 0.02 * net, -0.35, 0.35);
  const head = net > 0 ? `${main(s).name} wins round ${C.round + 1}` : net < 0 ? `Round ${C.round + 1} is for ${C.foe!.name}` : `Nobody gives an inch in round ${C.round + 1}`;
  say(`👑 Round ${C.round + 1} against ${C.foe!.name}: ${won.length ? `you gain on ${names(won)}` : "you gain nowhere"}${lost.length ? `, and lose on ${names(lost)}` : ""}.`, net > 0 ? "good" : net < 0 ? "bad" : "neutral", story(C, head, `${won.length ? `Customers move to ${main(s).name} (${names(won)}).` : `${C.foe!.company} keeps its customers.`}${lost.length ? ` ${C.foe!.company} takes some back (${names(lost)}).` : ""}`, 94));
  C.round += 1;
  if (C.round < CROWN_ROUNDS) return newRound(s, C);
  C.phase = "vote"; C.due = s.week + VOTE_IN;
}

// ───────────────────────── The vote ─────────────────────────

/**
 * The chance that the shareholders of a front choose you. Whoever leads there has their votes: after five rounds nobody wants
 * to lose a front they won to a throw of the dice. Only where it is level nobody knows, and there your words count most.
 */
export const voteChance = (f: Front, speech?: FrontId): number => (f.at > 0 ? 1 : f.at === 0 ? (speech === f.id ? 0.75 : 0.5) : f.at === -1 && speech === f.id ? 0.3 : 0);
/** The chance that most of them do. */
export function winVote(C: CrownState, speech?: FrontId): number {
  let odds = [1];
  for (const f of C.fronts) { const p = voteChance(f, speech), next = Array<number>(odds.length + 1).fill(0); odds.forEach((x, i) => { next[i]! += x * (1 - p); next[i + 1]! += x * p; }); odds = next; }
  return odds.slice(Math.floor(C.fronts.length / 2) + 1).reduce((a, x) => a + x, 0);
}
export const crownVoteNow = (s: GameState): boolean => s.crown?.phase === "vote" && s.week > s.crown.due;
/** What is at stake: a part of their company, or the costs of losing. */
export function crownStakes(s: GameState): { part: number; worth: Cents; fee: Cents } {
  const C = s.crown, c = s.exchange?.companies[C?.foe?.listedId ?? ""], W = netWorth(s), cap = c ? c.price * c.shares : 0, want = Math.round(W * 0.06), free = c ? (c.holders.public ?? 0) / c.shares : 0, part = c && cap ? Math.min(0.05, free, want / cap) : 0;
  return { part, worth: c ? Math.round(part * cap) : nice(W * 0.03), fee: nice(Math.max(0, Math.min(groupMoney(s) * 0.35, W * 0.025))) };
}
function decide(s: GameState, C: CrownState, speech: FrontId | undefined, say: Say): void {
  const rng = rngOf(s, C, "vote"), stakes = crownStakes(s), e = main(s), foe = C.foe!;
  C.votes = C.fronts.map((f) => { const p = voteChance(f, speech); return { id: f.id, p, you: rng.chance(p) }; });
  if (speech) C.speech = speech;
  const yes = C.votes.filter((v) => v.you).length, won = yes > C.votes.length / 2, score = `${yes}–${C.votes.length - yes}`;
  C.phase = won ? "won" : "lost"; C.ended = s.week; C.from = s.week + AGAIN; C.fresh = true; delete C.recount;
  if (won) win(s, C, stakes, score, say);
  else {
    const fee = stakes.fee; if (fee > 0) { raiseCash(s, e.id, fee); expense(e, "fees", fee); noteMoney(s, `Lost the vote against ${foe.name}`, -fee); }
    C.prize = { fee };
    if (s.ownListing) s.ownListing.price = Math.max(1, Math.round(s.ownListing.price * 0.92));
    say(`👑 The shareholders choose ${foe.name}, ${C.votes.length - yes}–${yes}. It costs you ${fmtM(fee)}.`, "bad", story(C, `${foe.name} stays number one`, `The shareholders vote ${C.votes.length - yes}–${yes} for ${foe.company}. ${e.name} pays the costs, and goes home.`, 98));
  }
}
/** Number one: a part of their company, and nobody above you. */
function win(s: GameState, C: CrownState, stakes: ReturnType<typeof crownStakes>, score: string, say: Say): void {
  const e = main(s), foe = C.foe!;
  const c = s.exchange?.companies[foe.listedId ?? ""];
  if (c && stakes.part > 0) { const n = Math.round(c.shares * stakes.part); c.holders.public = (c.holders.public ?? 0) - n; c.holders[s.holdingId] = (c.holders[s.holdingId] ?? 0) + n; C.prize = { shares: n, part: stakes.part, cash: stakes.worth }; }
  else { post(e, [["cash", stakes.worth], ["other_income", -stakes.worth]]); noteMoney(s, `Won from ${foe.name}`, stakes.worth); C.prize = { cash: stakes.worth }; }
  // They step back, and sell most of what they had: for a good while they are not above anybody.
  const W = netWorth(s), fell = (C.fell ??= {});
  fell[foe.name] = Math.min(0.45, (W * 0.7) / Math.max(1, foeWorth(s)));
  // Whoever else was above you had put their money on them: number one is number one.
  for (const p of richList(s)) if (!p.rival && p.worth > W * 0.9) fell[p.name] = ((fell[p.name] ?? 1) * W * 0.9) / p.worth;
  for (const m of s.moguls?.list ?? []) m.worth = Math.min(m.worth, Math.round(W * [0.86, 0.9, 0.78][m.slot]!));
  remember(s, { kind: "crown", head: "Number one", sub: `${score} against ${foe.name}` });
  say(`👑 The shareholders choose you, ${score}. ${foe.name} steps back.`, "good", story(C, `${s.playerName || main(s).name} is number one`, `The shareholders vote ${score} for ${e.name}. ${foe.name} of ${foe.company} steps back, and shakes hands.`, 100));
}
/**
 * Before 0.85.1 every front threw its own dice, also where you led. Whoever led on most fronts and lost all the same gets
 * the votes counted again, and the costs back.
 */
function recount(s: GameState, C: CrownState, say: Say): boolean {
  const last = C.log.at(-1);
  if (C.phase !== "lost" || !C.votes || !last || C.fresh || last.rows.filter((r) => r.to > 0).length * 2 <= last.rows.length) return false;
  C.votes = last.rows.map((r) => { const p = r.to > 0 ? 1 : r.to < 0 ? 0 : 0.5; return { id: r.id, p, you: r.to > 0 || (r.to === 0 && !!C.votes!.find((v) => v.id === r.id)?.you) }; });
  const yes = C.votes.filter((v) => v.you).length, fee = C.prize?.fee ?? 0, e = main(s);
  if (fee > 0) { post(e, [["cash", fee], ["other_income", -fee]]); noteMoney(s, "The votes were counted again", fee); }
  C.phase = "won"; C.ended = s.week; C.fresh = true; C.recount = fee;
  win(s, C, crownStakes(s), `${yes}–${C.votes.length - yes}`, say); return true;
}

// ───────────────────────── What you do, and every week ─────────────────────────

export function applyCrown(s: GameState, d: CrownDecision, say: Say): string | null {
  const C = s.crown, e = main(s);
  if (!C) return "There is nobody to challenge.";
  const pay = (x: Cents): string | null => { const no = raiseCash(s, e.id, x); if (no) return no; expense(e, "marketing", x); return null; };
  switch (d.type) {
    case "crownAnswer": {
      if (C.phase !== "asked") return "Nobody asks you now.";
      if (!d.yes) { C.phase = "wait"; C.from = s.week + LATER; say(`👑 You tell ${C.foe!.name} to call again in half a year.`, "neutral"); return null; }
      C.phase = "on"; C.size = netWorth(s); C.you0 = C.size; C.foe!.start = foeWorth(s); C.round = 0; C.log = []; C.hots = []; C.extra = 0; C.bought = 0;
      delete C.votes; delete C.speech; delete C.prize; delete C.ended;
      // You begin level, except where they are at home: what they do themselves is a step theirs.
      const home: FrontId = ({ tech: "ai", telecom: "ai", hotels: "rooms", property: "rooms", coffee: "guests", food: "guests", retail: "shops", luxury: "shops", travel: "sky", mobility: "sky", industry: "works", energy: "works" } as Record<string, FrontId>)[s.exchange?.companies[C.foe!.listedId ?? ""]?.sector ?? ""] ?? "name";
      C.fronts = pickFronts(s).map((id) => ({ id, at: id === home ? -1 : 0 }));
      newRound(s, C); C.due -= 1;
      say(`👑 It is on: you against ${C.foe!.name}.`, "neutral", story(C, `${e.name} against ${C.foe!.company}`, `Two people want to be number one. Five rounds, and then the shareholders choose.`, 97));
      return null;
    }
    case "crownPlan": {
      if (C.phase !== "on") return "There is no round now.";
      const plan: Teams = {}; for (const f of C.fronts) { const n = Math.round(d.plan[f.id] ?? 0); if (n < 0 || n > CROWN_MOST) return `At most ${CROWN_MOST} teams in one place.`; if (n) plan[f.id] = n; }
      if (sum(plan) > yourTeams(C)) return `You have ${yourTeams(C)} teams.`;
      C.plan = plan; C.set = true; return null;
    }
    case "crownTeam": { const x = C.phase === "on" ? teamPrice(C) : null; if (x === null) return "There are no more people to hire."; const no = pay(x); if (no) return no; C.extra += 1; return null; }
    case "crownLook": { if (C.phase !== "on" || C.seen.includes(d.front) || !C.fronts.some((f) => f.id === d.front)) return "You know this already."; const no = pay(lookPrice(C)); if (no) return no; C.seen = [...C.seen, d.front]; return null; }
    case "crownVote": if (!crownVoteNow(s) || !C.fronts.some((f) => f.id === d.speech)) return "The vote is not today."; decide(s, C, d.speech, say); return null;
    case "crownSeen": delete C.fresh; return null;
    case "crownStop": if (C.phase !== "on" && C.phase !== "vote") return "There is nothing to stop."; C.phase = "wait"; C.from = s.week + AGAIN * 2; C.fronts = []; delete C.fresh; say(`🤝 You and ${C.foe!.name} call it a day. Nobody won.`, "neutral"); return null;
    case "crownAgain": if (C.phase !== "lost" || s.week < C.from || !crownReady(s)) return "Not yet."; { const was = C.foe?.name; meet(s, C); C.again = C.foe!.name === was; } C.phase = "asked"; C.due = s.week + 8; return null;
  }
}

export function tickCrown(s: GameState, { pnlFor, say }: FeatureCtx): void {
  const C = s.crown;
  if (!C) { if (crownReady(s)) s.crown = { phase: "wait", from: s.week + WAIT, size: 0, you0: 0, round: 0, due: 0, fronts: [], plan: {}, extra: 0, bought: 0, theirs: {}, seen: [], hot: "name", hots: [], log: [] }; return; }
  if (C.foe) C.foe.worth = foeWorth(s);
  const x = crownWeek(s), e = main(s);
  if (x) {
    if (x > 0) post(e, [["cash", x], ["other_income", -x]], pnlFor(e)); else expense(e, "fees", -x, pnlFor(e));
    noteMoney(s, x > 0 ? `Customers taken from ${C.foe!.company}` : `Customers lost to ${C.foe!.company}`, x, { gain: x });
  }
  if (recount(s, C, say)) return;
  if (C.phase === "wait" && s.week >= C.from && crownReady(s)) {
    meet(s, C); C.phase = "asked"; C.due = s.week + 8;
    say(`👑 ${C.foe!.name} of ${C.foe!.company} wants to talk to you.`, "neutral", story(C, `${first(C.foe!.name)} calls ${s.playerName || e.name}`, C.foe!.worth > netWorth(s) ? `${C.foe!.name} has seen the rich list, and does not like who comes closer.` : `${C.foe!.name} was number one once, and wants that place back.`, 96));
  } else if (C.phase === "asked" && s.week >= C.due) { C.phase = "wait"; C.from = s.week + LATER; }
  else if (C.phase === "on" && s.week >= C.due) fight(s, C, say);
  else if (C.phase === "vote" && s.week >= C.due + 6) decide(s, C, undefined, say);
}
/** You lost, the year is over and you are close enough: you can challenge them again. */
export const crownRematch = (s: GameState): boolean => s.crown?.phase === "lost" && s.week >= s.crown.from && crownReady(s);
/** Weeks until this round is decided, or until the vote. */
export const crownLeft = (s: GameState): number => Math.max(0, (s.crown?.due ?? 0) - s.week + 1);
/** Something here waits for you: a call, a round nobody planned, a result, the vote. */
export const crownWaits = (s: GameState): boolean => { const C = s.crown; return !!C && (C.phase === "asked" || !!C.fresh || (C.phase === "on" && !C.set) || crownVoteNow(s)); };
export { usualPlan as crownUsual };
