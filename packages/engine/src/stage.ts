import { aiCo, type AiModel, type AiState } from "./ai";
import { myClubs } from "./clubs";
import { CITIES } from "./data/cities";
import type { Say } from "./features";
import { expense } from "./ledger";
import type { Cents } from "./money";
import type { Outcome } from "./phone";
import { Rng } from "./rng";
import { groupWeek } from "./scale";
import { free, open } from "./shows";
import { remember } from "./trophies";
import type { CityId, GameState } from "./types";

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const round = (x: number) => Math.round(x * 100) / 100;

// ───────────────────────── A new model on a stage ─────────────────────────

export interface LaunchShow { id: string; lab: string; name: string; score: number; was?: number; /** Its place among all labs, and who is right above it, or below when nobody is. */ rank: number; of: number; next?: { name: string; score: number }; /** How likely it is that a demo works, and that questions from the hall go well. */ demo: number; ask: number }
/** What each way of showing it does to your customers: part more or less, and for how many weeks. */
export const LAUNCHES = [
  { id: "film", good: [0.02, 10], bad: [0.02, 10] }, { id: "demo", good: [0.05, 10], bad: [-0.03, 6] }, { id: "ask", good: [0.09, 10], bad: [-0.06, 8] },
] as const;
/** The new model is ready. Every now and then you show it to the world yourself. */
export function launchModel(s: GameState, a: AiState, m: AiModel, lab: string): void {
  const above = a.rivals.filter((r) => r.score > m.score).sort((x, y) => x.score - y.score)[0], below = [...a.rivals].sort((x, y) => y.score - x.score)[0], rank = 1 + a.rivals.filter((r) => r.score > m.score).length, next = above ?? below;
  if (rank === 1 && !s.shelf?.some((t) => t.kind === "model")) remember(s, { kind: "model", head: m.name, sub: "Your first model at number one" });
  if (rank > 5 || !free(s, "launch")) return;
  // A demo goes well when the model is really good, and careful.
  const lead = m.score - Math.max(...a.rivals.map((r) => r.score)), care = m.safety - 0.5;
  open(s, { kind: "launch", l: { id: m.id, lab, name: m.name, score: m.score, ...(m.was !== undefined ? { was: m.was } : {}), rank, of: a.rivals.length + 1, ...(next ? { next: { name: next.name, score: next.score } } : {}), demo: round(clamp(0.68 + lead * 0.02 + care * 0.1, 0.45, 0.88)), ask: round(clamp(0.44 + lead * 0.02 + care * 0.25, 0.2, 0.7)) } });
}
const DEMO_GOOD = ["It planned a whole wedding, and nobody cried.", "It wrote a song about the audience. They sang along.", "It fixed the lights of the hall during the show.", "It found somebody's lost glasses. They were on his head.", "It taught nine hundred people to fold a swan.", "It answered in the language of the cleaner. She got the longest applause."], DEMO_BAD = ["It thought about it. For four minutes.", "It ordered 900 pizzas. They are on their way.", "It called you \"Mum\". Twice.", "It read out your notes, also the ones in the margin.", "It wanted to show something first. It was a slideshow of cats.", "It said goodbye before you said hello."];
const ASK_GOOD = ["Somebody asked if it dreams. The answer went around the world.", "A child asked the hardest question, and got the best answer.", "They stood up and clapped. One of them cried.", "A professor tried to catch it out. They are friends now.", "Somebody asked for a joke. It took a while before the room was quiet again.", "It said \"I don't know\" once. People liked that most of all."], ASK_BAD = ["Somebody asked who the best boss is. It named another one.", "It told a joke about the people in the front row.", "It said it was tired, and stopped.", "It asked a question back. Nobody knew the answer, and it was still waiting.", "It gave the phone number of the man in row four.", "It said that the question was better the last time."];
export function present(s: GameState, l: LaunchShow, pick: number, say?: Say): Outcome | string {
  const a = s.ai, way = LAUNCHES[pick];
  if (!way) return "A film, a demo or questions.";
  if (!a || !aiCo(s)) return "There is no lab any more.";
  const rng = Rng.fromSeed(s.seed, `launch:${l.id}:${way.id}`), good = pick === 0 || rng.chance(pick === 1 ? l.demo : l.ask), [x, weeks] = good ? way.good : way.bad;
  (a.moods ??= []).push({ what: good ? `The launch of ${l.name}` : `The launch of ${l.name} that went wrong`, x, until: s.week + weeks });
  const text = pick === 0 ? "Nice music, nice pictures. People nod." : rng.pick(pick === 1 ? (good ? DEMO_GOOD : DEMO_BAD) : good ? ASK_GOOD : ASK_BAD);
  if (pick) say?.(good ? `🎤 The show of ${l.name} was a hit. ${text}` : `🎤 The show of ${l.name} went wrong. ${text}`, good ? "good" : "bad");
  return { good: pick === 0 ? null : good, head: pick === 0 ? "A tidy show" : good ? "They loved it" : "Oh no", text: `${text} ${Math.round(Math.abs(x) * 100)}% ${x > 0 ? "more" : "fewer"} customers for ${weeks} weeks.` };
}

// ───────────────────────── The ribbon ─────────────────────────

export type OpeningKind = "hotel" | "building" | "stadium" | "hall" | "factory";
export interface Opening { what: OpeningKind; id: string; name: string; city: CityId; /** How big, in rooms, square metres, seats or chips, and in words. */ size: number; line: string; /** What it cost to make. */ cost: Cents; /** The biggest one you had already. */ best: number; companyId: string; /** To draw it. */ look?: { kind: "hotel" | "residential" | "office" | "mall"; floors: number; level: number; extras: string[]; stars?: number; color?: string; sport?: string } }
export interface RibbonShow extends Omit<Opening, "best"> { /** Nothing of this kind was ever as big. */ record: boolean; /** What a star asks for an evening. */ star: Cents }
/** Only the biggest ones get a ribbon: nearly as big as your biggest, and something that counts for a group of this size. */
export function cutRibbon(s: GameState, o: Opening): void {
  if (!free(s, "ribbon") || o.size < o.best * 0.75 || o.cost < Math.max(3_000_000_00, groupWeek(s) * 0.05)) return;
  const { best, ...rest } = o;
  open(s, { kind: "ribbon", r: { ...rest, record: o.size > best, star: Math.round(clamp(o.cost * 0.002, 20_000_00, 2_000_000_00) / 1000_00) * 1000_00 } });
}
/** More people come to this place from the first day on. */
function fill(s: GameState, r: RibbonShow, x: number): void {
  if (r.what === "hotel") { const h = s.hotels?.[r.id]; if (h) h.awareness = Math.min(1, h.awareness + 0.3 * x); }
  else if (r.what === "building") { const b = s.buildings?.[r.id]; if (b) b.occupancy = Math.min(0.95, b.occupancy + 0.2 * x); }
  else if (r.what === "stadium") { const c = myClubs(s).find((k) => k.id === r.id); if (c) c.fans = Math.min(0.97, c.fans + 0.03 * x); }
  else if (r.what === "factory") { const f = s.industry?.factories.find((k) => k.id === r.id); if (f) f.mood = Math.min(1, f.mood + 0.2 * x); }
  else if (s.ai) (s.ai.moods ??= []).push({ what: `The opening in ${CITIES[r.city].name}`, x: round(0.03 * x), until: s.week + 8 });
}
const know = (s: GameState, city: CityId, x: number) => { if (s.brand[city] !== undefined) s.brand[city] = Math.round(Math.min(0.95, s.brand[city]! + x) * 1000) / 1000; };
const FULLER: Record<OpeningKind, string> = { hotel: "The first weeks are booked faster.", building: "The first tenants come at once.", stadium: "The city loves the club a bit more.", hall: "A few more companies ask for your AI.", factory: "The people who work there are proud of it." };
export function snip(s: GameState, r: RibbonShow, pick: number): (Outcome & { sum?: Cents }) | string {
  if (pick !== 0 && pick !== 1 && pick !== 2) return "Who cuts the ribbon?";
  const rng = Rng.fromSeed(s.seed, `ribbon:${r.id}:${s.week}`), city = CITIES[r.city].name;
  if (pick === 2) { const e = s.entities[r.companyId]; if (!e || e.bankrupt) return "This company is gone."; expense(e, "marketing", r.star); }
  remember(s, { kind: "ribbon", head: r.name, sub: `${r.line} in ${city}` });
  if (pick === 0) { know(s, r.city, 0.02); return { good: true, head: "Snip!", text: `Your face is on every phone in ${city}. More people there know your name.` }; }
  if (pick === 1) { fill(s, r, 0.5); return { good: true, head: "Snip!", text: `The child from number 12 needed three tries. Everybody clapped. ${FULLER[r.what]}` }; }
  if (rng.chance(0.3)) return { good: false, head: "Two hours late", text: "The star came two hours late, cut the wrong ribbon and left. The bill is right, though.", sum: -r.star };
  know(s, r.city, 0.015); fill(s, r, 1);
  return { good: true, head: "What a night", text: `The whole street was full. ${FULLER[r.what]}`, sum: -r.star };
}
