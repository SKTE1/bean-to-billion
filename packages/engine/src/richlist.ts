import { netWorth } from "./boards";
import { marketCap, type ListedCo } from "./exchange";
import { cents, type Cents } from "./money";
import type { Say } from "./features";
import { passSomebody } from "./shows";
import type { GameState } from "./types";
import { partOpen } from "./unlockdata";

/**
 * The 500 richest people of the world. Most fortunes go up and down by themselves, always the same way
 * in the same game; the founders of companies on the exchange are as rich as their shares.
 */
export const RICH_SIZE = 500;
const MONTH = 4;

export interface RichPerson { name: string; worth: Cents; /** Where the money comes from. */ from: string; listedId?: string; /** One of your rivals. */ rival?: string; you?: boolean }
export interface RichState { /** Your place at the last list (null: not on it), and your best ever. */ rank: number | null; best: number | null; week: number }

const FIRST = ["Aurelio", "Bettina", "Cyrus", "Dagny", "Emeric", "Fenna", "Gideon", "Hollis", "Imara", "Jules", "Katya", "Lorcan", "Mireille", "Nikolai", "Odile", "Pascal", "Quinn", "Rosalind", "Soren", "Tamsin", "Ulrike", "Viggo", "Wilhelmina", "Xavier", "Yasmin", "Zoltan", "Amadou", "Beatrix"];
const LAST = ["Achterberg", "Blackwood", "Castellane", "Drummond", "Esterling", "Falkenrath", "Greystone", "Harrow", "Ivarsson", "Juniper", "Kestrel", "Lindqvist", "Montclair", "Northcote", "Ostrander", "Pemberton", "Quillfeather", "Ravenscroft", "Silverlake", "Thornbury", "Umberto", "Vandermeer", "Winterbourne", "Yarrow", "Zellweg"];
const FROM = ["ships", "steel", "software", "medicine", "fashion", "land", "banks", "oil", "toys", "phones", "food", "cars", "games", "cement", "wine", "airlines", "hotels", "paper", "salt", "music"];

const hash = (seed: number, n: number): number => {
  let h = (seed ^ Math.imul(n + 1, 0x9e3779b9)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** 700 names of the 700 pairs, each once, in an order that looks like none. */
const nameOf = (i: number) => { const k = (i * 317 + 41) % (FIRST.length * LAST.length); return `${FIRST[k % FIRST.length]} ${LAST[Math.floor(k / FIRST.length)]}`; };

/** The founder still owns a part of the company. */
const founderOf = (s: Pick<GameState, "seed">, c: ListedCo) => {
  let n = 0;
  for (const ch of c.id) n = (n * 31 + ch.charCodeAt(0)) >>> 0;
  return { name: nameOf(520 + (n % 180)), part: 0.12 + 0.2 * hash(s.seed, n) };
};

/** The list in a given week, the richest first. Without you. */
export function richList(s: GameState, week = s.week): RichPerson[] {
  const month = Math.floor(week / MONTH), out: RichPerson[] = [];
  for (let i = 0; i < 520; i++) {
    const a = hash(s.seed, i * 3), b = hash(s.seed, i * 3 + 1), t = month / 13;
    // Slow good years and bad years, and a little shake every month.
    const move = 0.22 * Math.sin(t * (0.7 + a) + b * 6.28) + 0.1 * Math.sin(t * (2.1 + 1.7 * b) + a * 6.28) + 0.03 * (hash(s.seed + month, i) - 0.5);
    out.push({ name: nameOf(i), from: FROM[Math.floor(b * FROM.length)]!, worth: cents(80e9 * Math.pow(i + 1, -1.0756) * Math.pow(1.03, week / 52) * Math.exp(move)) });
  }
  const back = s.week - week, used = new Set<string>();
  for (const m of s.moguls?.list ?? []) out.push({ name: m.name, from: m.from, rival: m.id, worth: back > 0 ? m.history.at(-1 - back) ?? m.history[0] ?? m.worth : m.worth });
  for (const c of Object.values(s.exchange?.companies ?? {})) {
    const f = founderOf(s, c), price = back > 0 ? c.history.at(-1 - back) ?? c.history[0] ?? c.price : c.price;
    if (used.has(f.name)) continue;
    used.add(f.name);
    out.push({ name: f.name, from: c.name, listedId: c.id, worth: Math.round(marketCap(c) * (price / Math.max(1, c.price)) * f.part) });
  }
  // Somebody who lost the last chapter sold most of what they had.
  const fell = s.crown?.fell;
  if (fell) for (const p of out) if (fell[p.name] !== undefined && !p.rival) p.worth = Math.round(p.worth * fell[p.name]!);
  return out.sort((x, y) => y.worth - x.worth).slice(0, RICH_SIZE);
}

/** Your place on a list, or null. */
export const rankOn = (list: RichPerson[], worth: Cents): number | null => { const i = list.findIndex((p) => worth > p.worth); return i < 0 ? null : i + 1; };

/** Everything the page shows: the list with you in it, your place, and who moved since last month. */
export function richView(s: GameState) {
  const worth = netWorth(s), list = richList(s), rank = rankOn(list, worth), was = s.rich?.rank ?? null;
  const before = new Map(richList(s, Math.max(0, s.week - MONTH)).map((p, i) => [p.name, { rank: i + 1, worth: p.worth }]));
  const full: (RichPerson & { rank: number; up: number })[] = [...list.slice(0, (rank ?? RICH_SIZE + 1) - 1), ...(rank ? [{ name: s.playerName || "You", worth, from: s.companyName, you: true }] : []), ...list.slice((rank ?? RICH_SIZE + 1) - 1)].slice(0, RICH_SIZE)
    .map((p, i) => ({ ...p, rank: i + 1, up: p.you ? (was ? was - (i + 1) : 0) : (before.get(p.name)?.rank ?? RICH_SIZE + 1) - (i + 1) }));
  const above = rank ? full[rank - 2] : full.at(-1);
  return { worth, rank, was, best: s.rich?.best ?? null, full, above, gap: above ? Math.max(0, above.worth - worth) : 0 };
}

const usd = (c: Cents) => { const d = c / 100; return d >= 1e12 ? `$${(d / 1e12).toFixed(1).replace(".0", "")} trillion` : d >= 1e9 ? `$${(d / 1e9).toFixed(1).replace(".0", "")} billion` : `$${Math.round(d / 1e6)} million`; };

/** Once a month the paper prints the new list. */
export function tickRich(s: GameState, say: Say): void {
  if (s.week % MONTH !== MONTH - 1) return;
  const list = richList(s), old = richList(s, Math.max(0, s.week - MONTH)), worth = netWorth(s), rank = rankOn(list, worth), was = s.rich?.rank ?? null, best = s.rich?.best ?? null;
  const top = `At the top: ${list[0]!.name} with ${usd(list[0]!.worth)}.`, above = rank ? list[rank - 2] : undefined;
  const you = rank === 1 ? "Nobody has more than you." : rank ? `You are number ${rank}${above ? `, right behind ${above.name} (${above.from})` : ""}.` : worth >= cents(5_000_000) ? `You need ${usd(list.at(-1)!.worth - worth)} more to get on it.` : "";
  const mark = rank && [1, 10, 50, 100, 250, RICH_SIZE].find((m) => rank <= m && (best === null || best > m));
  const story = { section: "world" as const, kind: "market" as const, tag: "Rich list", company: s.companyName };
  if (mark) {
    const head = mark === 1 ? `${s.playerName || "You"} is the richest person in the world` : mark === RICH_SIZE ? `New on the rich list: ${s.playerName || "you"}, number ${rank}` : `${s.playerName || "You"} is one of the ${mark} richest people in the world`;
    say(`👑 Rich list: you are number ${rank}.`, "good", { ...story, headline: head, body: `${usd(worth)}, made with coffee. ${top}`, badge: "you", importance: mark <= 100 ? 95 : 91, logo: { icon: "👑", color: "#c8873a" }, chip: { label: "Your worth", amount: worth } });
  } else if (partOpen(s, "exchange")) {
    // Otherwise the most remarkable move near the top, best of all of someone behind a listed company.
    const places = new Map(old.map((p, i) => [p.name, i + 1]));
    const moves = list.slice(0, 60).map((p, i) => ({ p, to: i + 1, by: (places.get(p.name) ?? RICH_SIZE + 1) - (i + 1) })).filter((m) => m.by !== 0).sort((a, b) => Math.abs(b.by) / Math.sqrt(b.to) * (b.p.listedId ? 2 : 1) - Math.abs(a.by) / Math.sqrt(a.to) * (a.p.listedId ? 2 : 1));
    const m = moves[0], first = old[0]?.name !== list[0]!.name;
    const head = first ? `${list[0]!.name} is now the richest person in the world` : m ? `Rich list: ${m.p.name} ${m.by > 0 ? "climbs to" : "drops to"} number ${m.to}` : "The rich list hardly moves this month";
    const why = !first && m ? `${m.p.listedId ? `Shares of ${m.p.from} ${m.by > 0 ? "did well" : "fell"}` : `The money comes from ${m.p.from}`}. ` : "";
    say("👑 The new rich list is out.", "neutral", { ...story, headline: head, body: `${why}${top} ${you}`.trim(), importance: first ? 74 : 60, logo: { icon: "👑", color: "#c8873a" }, ...(!first && m?.p.listedId ? { listedId: m.p.listedId } : {}) });
  }
  passSomebody(s, list, old, rank, was, best, worth);
  s.rich = { rank, best: rank && (best === null || rank < best) ? rank : best, week: s.week };
}
