import { nameFrom } from "./data/names";
import { noteMoney } from "./moneyNotes";
import type { Cents } from "./money";
import { CITIES } from "./data/cities";
import { ACTIVISTS, BUYOUT_FIRMS, LATER, LISTED, LISTED_SECTORS, LISTED_SECTOR_IDS, NEW_KINDS, NEW_NAMES, SHORT_SELLERS, type CoInfo, type ListedSector } from "./data/listed";
import { ARCS, COMPANY_NEWS, MACRO_NEWS, MARKET_DATES, type ArcDef, type ArcEnd, type NewsDef, type SectorMoves } from "./data/marketNews";
import { CENTRAL_BANK, gapOf } from "./economy";
import { LISTED_SEAT_FROM, fairPrice, fmtListed as fmt, makeListed, marketCap, shock, storyOf, yourShares, yourStake, type CoStory, type Exchange, type ListedCo } from "./exchange";
import { payTaxNow } from "./finance";
import { fundSellAll } from "./funds";
import { post } from "./ledger";
import { Rng } from "./rng";
import { moveOil, oilAgreed } from "./world";
import { score, type Startup } from "./startups";
import type { EconomyPhase, GameState, NewsItem, RateArea, Story } from "./types";

type Say = (t: string, tone: NewsItem["tone"], story?: Story) => void;

/** About this many companies on the exchange; new ones come when others go. */
export const LISTED_TARGET = LISTED.length;
/** Nobody bids for a company you have this much of: you could say no. */
export const SAFE_STAKE = 0.25;
/** Your own bank can be the Ashford Bank, so that one stays. */
const KEEPS = new Set(["ASHB"]);
const RUNNING_STORIES = 11;

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const all = (s: GameState) => Object.values(s.exchange!.companies);

// ───────────────────────── Telling it ─────────────────────────

export interface TellOpts { icon?: string; chip?: Story["chip"]; kind?: Story["kind"]; badge?: Story["badge"]; /** The company is gone, so there is nothing to open. */ gone?: boolean }
/**
 * Puts news about one company in the paper, on its own page and in the list of headlines.
 * `move` is what it did to the price, `extra` makes it more or less important.
 */
export function tell(s: GameState, say: Say, c: ListedCo, head: string, body: string, move: number, extra = 0, keep = true, o: TellOpts = {}): void {
  const mine = yourShares(s, c) > 0, cap = marketCap(c) / 100, size = clamp((Math.log10(Math.max(1e8, cap)) - 8) * 3.2, 0, 8);
  if (keep) c.news.unshift({ week: s.week, text: head, move });
  s.exchange!.headlines.unshift({ week: s.week, head, body, move, sector: c.sector, logo: c.logo, ...(o.gone ? {} : { listedId: c.id }) });
  const icon = o.icon ?? (move >= 0 ? "📈" : "📉"), story = storyOf(s, c, { headline: head, body, move, importance: Math.min(90, 20 + Math.min(40, Math.abs(move) * 170) + size + extra + (mine ? 12 : 0)), ...(o.chip ? { chip: o.chip } : {}), ...(o.kind ? { kind: o.kind } : {}), ...(o.badge ? { badge: o.badge } : {}) });
  if (o.gone) delete story.listedId;
  say(`${icon} ${head}.${mine && move ? ` (${move > 0 ? "+" : "−"}${Math.abs(move * 100).toFixed(1)}%)` : ""}`, mine ? (move > 0.005 ? "good" : move < -0.005 ? "bad" : "neutral") : "neutral", story);
}

function tellAll(s: GameState, say: Say, head: string, body: string, market: number, sectors: SectorMoves, tag = "The market"): void {
  const biggest = LISTED_SECTOR_IDS.map((k) => ({ k, x: sectors[k] ?? 0 })).sort((a, b) => Math.abs(b.x) - Math.abs(a.x))[0]!, weight = Math.max(Math.abs(biggest.x), Math.abs(market) * 2.2);
  const one = Math.abs(biggest.x) > Math.abs(market) * 1.6, move = one ? biggest.x + market * LISTED_SECTORS[biggest.k].beta : market;
  s.exchange!.headlines.unshift({ week: s.week, head, body, ...(one ? { sector: biggest.k } : {}), ...(weight ? { move } : {}) });
  say(`🌍 ${head}.`, "neutral", { headline: head, body, section: "markets", kind: "market", tag: one ? LISTED_SECTORS[biggest.k].label : tag, market: true, ...(weight ? { move } : {}), importance: Math.min(88, 34 + weight * 420) });
}

/** Moves the whole market and its sectors; the prices follow later in the same week. */
function push(ex: Exchange, market: number, sectors: SectorMoves, fear = 0, size = 1): void {
  ex.mult = clamp(ex.mult + market * size, -0.8, 0.5);
  for (const [k, x] of Object.entries(sectors) as [ListedSector, number][]) ex.sectors[k] = clamp((ex.sectors[k] ?? 0) + x * size, -0.5, 0.5);
  ex.fear = clamp(ex.fear + fear * size, 0, 1);
}

/** Fills in a text. What is in `known` stays the same in a later text of the same story. */
function fill(t: string, s: GameState, c: ListedCo, rng: Rng, known: Record<string, string>): string {
  const pick = (key: string): string => {
    const range = /^([nm])(\d+)-(\d+)$/.exec(key);
    if (range) {
      const x = rng.int(+range[2]!, +range[3]!);
      if (range[1] === "n") return String(x);
      // Money as a share of a year's sales, in round numbers.
      const m = Math.max(1e8, (c.revenueQ * 4 * x) / 100), step = 10 ** Math.max(6, Math.floor(Math.log10(m)) - 1);
      return fmt(Math.round(m / step) * step).replace(".0", "");
    }
    switch (key) {
      case "co": return c.name;
      case "boss": return c.directors[0]?.name ?? "The boss";
      case "rival": { const peers = all(s).filter((x) => x.sector === c.sector && x !== c); return peers.length ? rng.pick(peers).name : "a rival"; }
      case "city": return rng.pick(Object.values(CITIES)).name;
      case "activist": return rng.pick(ACTIVISTS);
      case "short": return rng.pick(SHORT_SELLERS);
      default: return key;
    }
  };
  return t.replace(/\{([^}]+)\}/g, (_, key: string) => (known[key] ??= pick(key)));
}

function newBoss(c: ListedCo, rng: Rng): void {
  const d = c.directors[0];
  if (d) d.name = nameFrom(rng.next(), "london", c.directors.map((x) => x.name), { away: 1 });
}

// ───────────────────────── The week ─────────────────────────

export function marketWeek(s: GameState, say: Say, report: (c: ListedCo, rng: Rng) => void): void {
  const ex = s.exchange!, rng = Rng.fromSeed(s.seed, `news:${s.week}`);
  economyNews(s, say);
  worldNews(s, rng, say);
  for (const c of all(s)) if (c.story && c.story.due <= s.week) endStory(s, c, Rng.fromSeed(s.seed, `end:${c.id}:${s.week}`), say);
  for (const c of all(s)) if (s.week % 13 === c.reportsAt && c.listedWeek !== s.week) report(c, Rng.fromSeed(s.seed, `rep:${c.id}:${s.week}`));
  listings(s, rng, say);
  startStories(s, rng, say);
  companyNews(s, rng, say);
  for (const [k, w] of Object.entries(ex.last)) if (w < s.week - 120) delete ex.last[k];
}

// ───────────────────────── The economy and the world ─────────────────────────

const PHASE_NEWS: Record<EconomyPhase, [market: number, fear: number, sectors: SectorMoves, head: string, body: string]> = {
  recession: [-0.075, 0.45, { luxury: -0.04, travel: -0.05, industry: -0.04, food: 0.03, telecom: 0.02 }, "It is official: a recession", "Companies sell less and people hold on to their money. Investors flee to food, telecom and other things nobody can do without."],
  slowdown: [-0.03, 0.15, { industry: -0.025, travel: -0.02, luxury: -0.02 }, "The economy runs out of breath", "Factories get fewer orders. Investors get careful."],
  recovery: [0.06, -0.15, { industry: 0.03, travel: 0.035, finance: 0.02 }, "The worst is over", "The economy grows again. Whoever bought when everyone was afraid now smiles."],
  expansion: [0.03, -0.1, { luxury: 0.02, travel: 0.02, tech: 0.015 }, "The economy runs at full speed", "Almost everyone who wants a job has one, and spends."],
};

/** The exchange looks at the real economy of the game: a turn, or a central bank that moves its rate. */
function economyNews(s: GameState, say: Say): void {
  const ex = s.exchange!, e = s.economy, seen = ex.seen;
  if (!e) return;
  ex.seen = { phase: e.phase, rates: { ...e.rates } };
  if (!seen) return;
  if (seen.phase !== e.phase) {
    const [market, fear, sectors, head, body] = PHASE_NEWS[e.phase];
    push(ex, market, sectors, fear);
    tellAll(s, say, head, body, market, sectors, "The economy");
  }
  const areas: [RateArea, number][] = [["USD", 0.5], ["EUR", 0.3], ["GBP", 0.12], ["JPY", 0.08]];
  const total = areas.reduce((a, [k, w]) => a + (e.rates[k] - seen.rates[k]) * w, 0), [area] = areas.reduce((a, b) => (Math.abs(e.rates[b[0]] - seen.rates[b[0]]) * b[1] > Math.abs(e.rates[a[0]] - seen.rates[a[0]]) * a[1] ? b : a));
  if (Math.abs(total) < 0.0006) return;
  const k = clamp(total / 0.0025, -1.6, 1.6), sectors: SectorMoves = { property: -0.035 * k, tech: -0.018 * k, finance: 0.025 * k, energy: -0.01 * k }, higher = e.rates[area] > seen.rates[area];
  push(ex, -0.014 * k, sectors, k > 0 ? 0.06 : 0);
  tellAll(s, say, `The ${CENTRAL_BANK[area]} ${higher ? "raises" : "cuts"} its rate to ${(e.rates[area] * 100).toFixed(2)}%`,
    higher ? "Loans get dearer. That hurts whoever builds or grows on borrowed money, and helps banks." : "Loans get cheaper. Good for builders and young companies, a bit less for banks.", -0.014 * k, sectors, "Interest");
}

/** News about oil comes when the price of oil jumps, never by itself. */
const OIL_NEWS = ["oil_up", "oil_down"];
function oilNews(s: GameState, say: Say): void {
  const j = s.oil?.jump, ends = MARKET_DATES.find((x) => x.id === "oil_meeting")!.ends;
  if (!j || j.week !== s.week) return;
  const def = j.why ? ends[j.why === "meet" ? 0 : 1]! : MACRO_NEWS.find((x) => x.id === (j.x > 0 ? "oil_up" : "oil_down"))!, k = clamp(Math.abs(j.x) / 0.35, 0.6, 1.4);
  push(s.exchange!, def.market, def.sectors, def.fear, k);
  tellAll(s, say, def.head, def.body, def.market * k, scale(def.sectors, k));
}

function worldNews(s: GameState, rng: Rng, say: Say): void {
  const ex = s.exchange!, gap = gapOf(s, "new_york"), size = () => rng.range(0.75, 1.3);
  oilNews(s, say);
  for (const d of ex.dates.filter((x) => x.due <= s.week)) {
    const def = MARKET_DATES.find((x) => x.id === d.id), oil = d.id === "oil_meeting", less = oil && oilAgreed(s, rng), end = def && (oil ? def.ends[less ? 0 : 1]! : rng.pick(def.ends)), k = size();
    if (!end) continue;
    if (oil) moveOil(s, (less ? 0.24 : -0.2) * k);
    push(ex, end.market, end.sectors, end.fear, k);
    tellAll(s, say, end.head, end.body, end.market * k, scale(end.sectors, k));
  }
  ex.dates = ex.dates.filter((x) => x.due > s.week);
  if (rng.chance(0.27)) {
    // Bad news comes more in bad times, and the same story never twice in a year.
    const pool = MACRO_NEWS.filter((x) => !OIL_NEWS.includes(x.id) && (ex.last[`w:${x.id}`] ?? -999) < s.week - 60), good = (x: (typeof pool)[number]) => x.market * 3 + Object.values(x.sectors).reduce((a, b) => a + b, 0) >= 0;
    const def = weighted(pool, (x) => x.weight * clamp(1 + (good(x) ? 0.5 : -0.5) * gap, 0.4, 1.6), rng);
    if (def) {
      const k = size();
      ex.last[`w:${def.id}`] = s.week;
      push(ex, def.market, def.sectors, def.fear, k);
      tellAll(s, say, def.head, def.body, def.market * k, scale(def.sectors, k));
    }
  }
  if (ex.dates.length < 2 && rng.chance(0.13)) {
    const pool = MARKET_DATES.filter((x) => (ex.last[`d:${x.id}`] ?? -999) < s.week - 50);
    if (!pool.length) return;
    const def = rng.pick(pool), due = s.week + rng.int(def.weeks[0], def.weeks[1]);
    ex.last[`d:${def.id}`] = s.week;
    ex.dates.push({ id: def.id, due, label: def.waits });
    tellAll(s, say, def.start.head, def.start.body, 0, {});
  }
}
const scale = (m: SectorMoves, k: number) => Object.fromEntries(Object.entries(m).map(([a, x]) => [a, x * k])) as SectorMoves;

function weighted<T>(xs: readonly T[], w: (x: T) => number, rng: Rng): T | null {
  const ws = xs.map(w), total = ws.reduce((a, b) => a + b, 0);
  if (total <= 0) return null;
  let r = rng.range(0, total), i = 0;
  while (i < xs.length - 1 && r >= ws[i]!) r -= ws[i++]!;
  return xs[i]!;
}

// ───────────────────────── One company ─────────────────────────

const fits = (x: { tags?: readonly string[] }, c: ListedCo) => !x.tags || x.tags.some((t) => (c.tags as string[]).includes(t));
/** Small companies jump higher and fall deeper. */
const wild = (c: ListedCo) => clamp(1.75 - (Math.log10(Math.max(1e8, marketCap(c) / 100)) - 8) * 0.36, 0.75, 1.4);

function companyNews(s: GameState, rng: Rng, say: Say): void {
  const ex = s.exchange!, gap = gapOf(s, "new_york");
  const free = all(s).filter((c) => !c.story && (c.news[0]?.week ?? -99) < s.week - 2 && c.listedWeek !== s.week);
  for (let n = rng.int(3, 7); n > 0 && free.length; n--) {
    const c = weighted(free, (x) => (yourShares(s, x) > 0 ? 1.7 : 1), rng)!;
    free.splice(free.indexOf(c), 1);
    const tone = rng.chance(clamp(0.5 + (c.quality - 0.5) * 0.25 + gap * 0.05, 0.3, 0.7)) ? 1 : -1, cap = marketCap(c);
    const ok = (d: NewsDef) => d.tone === tone && fits(d, c) && (ex.last[d.id] ?? -999) < s.week - (d.tags ? 9 : 5) && !c.news.some((x) => x.week > s.week - 40 && ex.last[`${d.id}:${c.id}`] === x.week)
      && (d.need === "cash" ? c.cash > c.revenueQ * 0.6 : d.need === "poor" ? c.cash < c.revenueQ * 0.3 : d.need === "small" ? cap < 2e11 : true);
    const def = weighted(COMPANY_NEWS.filter(ok), (d) => (d.weight ?? 1) * (d.tags ? 2.4 : 1), rng);
    if (!def) continue;
    ex.last[def.id] = ex.last[`${def.id}:${c.id}`] = s.week;
    const known: Record<string, string> = {}, head = fill(def.head, s, c, rng, known), jump = def.tone * rng.range(def.jump[0], def.jump[1]) * wild(c);
    let body = fill(def.body, s, c, rng, known), chip: Story["chip"];
    if (def.extra) {
      // Paid out of the company's cash, so each share is worth that much less.
      const each = Math.round(c.price * def.extra), mine = yourShares(s, c), got = Math.round(each * mine);
      c.cash -= each * c.shares;
      if (got > 0) { post(s.entities[s.mainCompanyId]!, [["cash", got], ["other_income", -got]]); c.yourDividends += got; noteMoney(s, "Dividends from your shares", got); body += ` You get ${fmt(got)}.`; chip = { label: "Dividend", amount: got }; }
    }
    shock(s, c, jump, def.bump, def.fades);
    if (def.newBoss) newBoss(c, rng);
    tell(s, say, c, head, body, jump, 0, true, chip ? { chip } : {});
  }
}

// ───────────────────────── Stories ─────────────────────────

function begin(s: GameState, c: ListedCo, def: ArcDef, rng: Rng, known: Record<string, string>): void {
  c.story = { kind: def.kind, week: s.week, due: s.week + rng.int(def.weeks[0], def.weeks[1]), label: fill(def.waits, s, c, rng, known), data: known };
}

function startStories(s: GameState, rng: Rng, say: Say): void {
  const ex = s.exchange!, running = all(s).filter((c) => c.story).length;
  const free = all(s).filter((c) => !c.story && (c.news[0]?.week ?? -99) < s.week - 3 && c.listedWeek !== s.week);
  const take = (list: ListedCo[], w: (c: ListedCo) => number = () => 1) => { const c = weighted(list, w, rng); if (c) free.splice(free.indexOf(c), 1); return c; };
  // Somebody wants to buy a company.
  if (rng.chance(0.085)) {
    const c = take(free.filter((x) => !KEEPS.has(x.ticker) && yourStake(s, x) < SAFE_STAKE && marketCap(x) < 2.5e12), (x) => (x.lift < 0 ? 1.6 : 1));
    if (c) { if (rng.chance(0.45)) offerFor(s, c, buyerOf(s, c, rng), rng.range(0.24, 0.45), rng, say); else talks(s, c, rng, say); }
  }
  // A company in trouble.
  if (rng.chance(0.045)) {
    const weak = (x: ListedCo) => (x.cash < 0 ? 4 : 0) + (x.margin < LISTED_SECTORS[x.sector].margin * 0.4 ? 3 : 0) + (x.lift < -0.6 ? 2 : 0) + (x.quality < 0.35 ? 1 : 0);
    const c = take(free.filter((x) => !KEEPS.has(x.ticker) && yourStake(s, x) < SAFE_STAKE && weak(x) > 0), weak);
    if (c) {
      const jump = -rng.range(0.28, 0.45);
      shock(s, c, jump);
      c.story = { kind: "rescue", week: s.week, due: s.week + rng.int(3, 6), label: `Does ${c.name} survive?`, data: {} };
      tell(s, say, c, `${c.name} cannot pay its bills`, "The banks give it a few weeks to find new money. If nobody helps, the shares are worth nothing.", jump, 8, true, { icon: "🚨" });
    }
  }
  for (let n = running >= RUNNING_STORIES ? 0 : rng.int(0, 2) + (running < 5 ? 1 : 0); n > 0; n--) {
    const c = take(free, (x) => (yourShares(s, x) > 0 ? 1.7 : 1));
    if (!c) return;
    const def = weighted(ARCS.filter((a) => a.weight > 0 && fits(a, c) && (ex.last[`${a.kind}:${c.id}`] ?? -999) < s.week - 52 && (ex.last[a.kind] ?? -999) < s.week - 2), (a) => a.weight, rng);
    if (!def) continue;
    ex.last[def.kind] = ex.last[`${def.kind}:${c.id}`] = s.week;
    const known: Record<string, string> = {}, [lo, hi] = def.start.jump, jump = rng.range(lo, hi) * wild(c);
    const head = fill(def.start.head, s, c, rng, known), body = fill(def.start.body, s, c, rng, known);
    shock(s, c, jump);
    begin(s, c, def, rng, known);
    tell(s, say, c, head, body, jump, 3);
  }
}

function endStory(s: GameState, c: ListedCo, rng: Rng, say: Say): void {
  const st = c.story!;
  c.story = null;
  if (st.kind === "talks") return endTalks(s, c, st, rng, say);
  if (st.kind === "bid") return endBid(s, c, st, rng, say);
  if (st.kind === "rescue") return endRescue(s, c, rng, say);
  const def = ARCS.find((a) => a.kind === st.kind);
  if (!def) return;
  let r = rng.next(), end: ArcEnd = def.ends.at(-1)!;
  for (const e of def.ends) { if (r < e.chance) { end = e; break; } r -= e.chance; }
  const known = { ...st.data, boss: c.directors[0]?.name ?? "" }, jump = clamp(rng.range(end.jump[0], end.jump[1]) * wild(c), -0.6, 0.7);
  const head = fill(end.head, s, c, rng, known), body = fill(end.body, s, c, rng, known);
  shock(s, c, jump, end.bump);
  if (end.newBoss) newBoss(c, rng);
  const next = end.then && ARCS.find((a) => a.kind === end.then);
  if (next) begin(s, c, next, rng, known);
  tell(s, say, c, head, body, jump, 7);
}

// ───────────────────────── Takeovers, rescues and new companies ─────────────────────────

type Buyer = { name: string; id?: string };
/** A bigger company from the same world, or an investor that buys whole companies. */
function buyerOf(s: GameState, c: ListedCo, rng: Rng, not?: string): Buyer {
  const big = all(s).filter((x) => x !== c && !x.story && x.sector === c.sector && marketCap(x) > marketCap(c) * 1.4 && x.name !== not);
  if (big.length && rng.chance(0.65)) { const b = rng.pick(big); return { name: b.name, id: b.id }; }
  return { name: rng.pick(BUYOUT_FIRMS.filter((x) => x !== not)) };
}

function talks(s: GameState, c: ListedCo, rng: Rng, say: Say): void {
  const b = buyerOf(s, c, rng), jump = rng.range(0.07, 0.14);
  shock(s, c, jump);
  c.story = { kind: "talks", week: s.week, due: s.week + rng.int(1, 3), label: `Will ${b.name} bid for ${c.name}?`, data: { buyer: b.name }, ...(b.id ? { buyerId: b.id } : {}) };
  tell(s, say, c, `${b.name} may want to buy ${c.name}`, "Two people close to the talks say so. Both companies keep silent, and the share jumps.", jump, 6, true, { icon: "🤝" });
}
function endTalks(s: GameState, c: ListedCo, st: CoStory, rng: Rng, say: Say): void {
  const name = st.data.buyer ?? "The buyer";
  if (rng.chance(0.5) && yourStake(s, c) < SAFE_STAKE) return offerFor(s, c, { name, ...(st.buyerId && s.exchange!.companies[st.buyerId] ? { id: st.buyerId } : {}) }, rng.range(0.12, 0.27), rng, say);
  const jump = -rng.range(0.08, 0.15);
  shock(s, c, jump);
  tell(s, say, c, `No deal: ${name} walks away from ${c.name}`, "They could not agree on the price. Whoever bought on the rumour loses money.", jump, 4);
}

function offerFor(s: GameState, c: ListedCo, b: Buyer, premium: number, rng: Rng, say: Say): void {
  const offer = Math.round(c.price * (1 + premium)), weeks = rng.int(3, 6), jump = (offer * (1 - 0.007 * weeks - 0.008)) / c.price - 1, mine = yourShares(s, c);
  shock(s, c, jump);
  c.story = { kind: "bid", week: s.week, due: s.week + weeks, label: `Is ${c.name} sold to ${b.name}?`, data: { buyer: b.name }, offer, ...(b.id ? { buyerId: b.id } : {}) };
  tell(s, say, c, `${b.name} bids ${fmt(offer * c.shares)} for ${c.name}`, `It offers ${fmt(offer)} a share, ${Math.round(premium * 100)}% above last week's price. The owners and the competition office still have to agree.${mine ? ` For your shares you would get ${fmt(offer * mine)}.` : ""}`, jump, 10, true, { icon: "🤝", kind: "sale" });
}

function endBid(s: GameState, c: ListedCo, st: CoStory, rng: Rng, say: Say): void {
  const offer = st.offer!, buyer = st.buyerId ? s.exchange!.companies[st.buyerId] : undefined, name = st.data.buyer ?? "The buyer", r = rng.next();
  if (r < 0.14 && !st.raised) {
    // A second buyer shows up and pays more.
    const b = buyerOf(s, c, rng, name), more = Math.round(offer * rng.range(1.07, 1.16)), jump = (more * 0.971) / c.price - 1;
    shock(s, c, jump);
    c.story = { ...st, due: s.week + 3, offer: more, raised: true, label: `Who gets ${c.name}?`, data: { buyer: b.name } };
    delete c.story.buyerId;
    if (b.id) c.story.buyerId = b.id;
    return tell(s, say, c, `Bidding war: ${b.name} wants ${c.name} too`, `It pays ${fmt(more)} a share. ${name} has to think again.`, jump, 12, true, { icon: "🤝", kind: "sale" });
  }
  if (r < 0.27 || yourStake(s, c) >= SAFE_STAKE) {
    const jump = -rng.range(0.15, 0.25);
    shock(s, c, jump);
    return tell(s, say, c, `${name} may not buy ${c.name}`, rng.chance(0.5) ? "The competition office says no: together they would be too powerful." : "Too few owners want to sell. The bid is off.", jump, 8, true, { icon: "⛔" });
  }
  const mine = yourShares(s, c), got = Math.round(offer * mine), gain = got - c.yourCost, share = yourStake(s, c), total = offer * c.shares;
  let paid = "";
  if (mine > 0) {
    const co = s.entities[s.mainCompanyId]!;
    post(co, [["cash", got], ["investments", -c.yourCost], ["other_income", c.yourCost - got]]);
    const tax = payTaxNow(co);
    noteMoney(s, `${c.name} was bought: your shares`, got - tax);
    paid = ` You get ${fmt(got)} for your ${share >= 0.001 ? `${(share * 100).toFixed(1)}%` : "shares"}, ${gain >= 0 ? `${fmt(gain)} more` : `${fmt(-gain)} less`} than you paid.${tax ? ` ${fmt(tax)} of that goes to tax.` : ""}`;
  }
  fundSellAll(s, c, offer);
  tell(s, say, c, `${c.name} is sold to ${name}`, `${fmt(total)} for the whole company. It leaves the exchange.${paid}`, offer / c.price - 1, mine ? 30 : 12, false, { icon: "🤝", kind: "sale", gone: true, ...(got ? { chip: { label: "You get", amount: got } } : {}) });
  if (buyer) absorb(s, buyer, c, total);
  remove(s, c);
}

/** The buyer pays with its cash and with new shares, and from now on books the sales of what it bought. */
function absorb(s: GameState, b: ListedCo, c: ListedCo, price: Cents): void {
  const before = fairPrice(s, b), cash = Math.round(clamp(b.cash * 0.6, 0, price)), n = Math.round((price - cash) / b.price), profit = b.revenueQ * b.margin + c.revenueQ * c.margin;
  b.cash += c.cash - cash;
  b.shares += n;
  b.holders.public = (b.holders.public ?? 0) + n;
  b.revenueQ += c.revenueQ;
  b.margin = clamp(profit / b.revenueQ, -0.05, 0.45);
  b.expectedEps = Math.round((b.revenueQ * b.margin * (1 + b.growth / 4)) / b.shares);
  b.lift = clamp(b.lift + Math.log(before / fairPrice(s, b)), -1.8, 1.8);
}

function remove(s: GameState, c: ListedCo): void {
  c.board.meeting = null;
  delete s.exchange!.companies[c.id];
}

function endRescue(s: GameState, c: ListedCo, rng: Rng, say: Say): void {
  if (rng.chance(0.24) && yourStake(s, c) < SAFE_STAKE) {
    const mine = yourShares(s, c), lost = c.yourCost;
    if (mine > 0) post(s.entities[s.mainCompanyId]!, [["investments", -lost], ["other_income", lost]]);
    fundSellAll(s, c, 0);
    tell(s, say, c, `${c.name} goes under`, `Nobody came to help. The shares are worth nothing.${mine ? ` You lose the ${fmt(lost)} you paid for yours.` : " Other companies buy what is left for next to nothing."}`, -1, mine ? 20 : 4, false, { icon: "🚨", gone: true });
    return remove(s, c);
  }
  const fresh = rng.chance(0.6), jump = rng.range(0.18, 0.42);
  shock(s, c, jump, { quality: 0.12, margin: LISTED_SECTORS[c.sector].margin * 0.3, ...(fresh ? { issue: 0.25 } : { cashQ: 0.4 }) });
  c.cash = Math.max(c.cash, Math.round(c.revenueQ * 0.3));
  if (!fresh) newBoss(c, rng);
  tell(s, say, c, `${c.name} is saved`, fresh ? "It sells new shares, so every old one is a smaller part. But the bills are paid." : "The banks give up part of what they are owed. A new boss may try again.", jump, 6, true, { icon: "🎉" });
}

const STARTUP_SECTOR: Record<string, [ListedSector, CoInfo[4]]> = {
  food: ["food", ["food"]], fintech: ["finance", ["payments", "online"]], health: ["health", ["labs"]], climate: ["energy", ["renewable"]], ai: ["tech", ["ai", "software"]],
  logistics: ["mobility", ["shipping"]], consumer: ["retail", ["online"]], proptech: ["property", ["homes"]],
};

function add(s: GameState, info: CoInfo, cap: Cents): ListedCo {
  const ex = s.exchange!, c = makeListed(s, info, { id: `lc${ex.nextNo++}`, cap, fresh: true });
  ex.companies[c.id] = c;
  return c;
}
const letters = (name: string) => (name.replace(/[^A-Za-z]/g, "").toUpperCase() + "XXXX").slice(0, 4);
/** A name nobody has used on this exchange. */
function nextInfo(ex: Exchange, rng: Rng): CoInfo | null {
  const known = LATER.filter((x) => !ex.used.includes(x[1]));
  if (known.length) return rng.pick(known);
  for (let i = 0; i < 40; i++) {
    const sector = rng.pick(LISTED_SECTOR_IDS), [end, about, tags] = rng.pick(NEW_KINDS[sector]), first = rng.pick(NEW_NAMES), name = `${first} ${end}`, ticker = (letters(first).slice(0, 3) + end[0]!).toUpperCase();
    if (!ex.used.includes(ticker)) return [sector, ticker, name, about, tags];
  }
  return null;
}

function firstDay(s: GameState, c: ListedCo, rng: Rng, say: Say, body: string): void {
  const jump = clamp(rng.normal(0.07, 0.13), -0.22, 0.55), offer = c.price;
  shock(s, c, jump);
  c.history = [offer];
  tell(s, say, c, `${c.name} is on the exchange: ${jump > 0.12 ? "a flying start" : jump > 0 ? "a good first day" : "a bad first day"}`, `${body} The first shares cost ${fmt(offer)}, by the evening ${fmt(c.price)}.`, jump, 9, true, { icon: "🔔" });
}

/** A startup gets its page on the exchange. What you keep of it goes along: your shares, what you paid, and your seat. */
export function floatStartup(s: GameState, st: Startup, say: Say, yours: { part: number; cost: Cents; /** You said yourself that you keep it. */ chosen?: boolean } | null, rng = Rng.fromSeed(s.seed, `float:${st.id}`)): ListedCo | null {
  const ex = s.exchange!, kind = STARTUP_SECTOR[st.sector]!, no = st.id.replace(/\D/g, "");
  let ticker = letters(st.name).slice(0, 3) + no.slice(-2);
  if (ex.used.includes(ticker)) { if (!yours) return null; ticker = letters(st.name).slice(0, 3) + no; while (ex.used.includes(ticker)) ticker += "X"; }
  ex.used.push(ticker);
  const c = add(s, [kind[0], ticker, st.name, st.pitch, kind[1]], st.exit!.value);
  // A strong startup becomes a well-run company.
  c.quality = Math.round(Math.min(0.92, Math.max(0.1, 0.5 * c.quality + 0.5 * ((score(st) - 50) / 45))) * 100) / 100;
  if (yours) {
    if (yours.chosen) c.bought = s.week;
    const n = Math.min(c.shares, Math.round(c.shares * yours.part)), rest = c.shares - n, free = Math.round(rest * 0.7), funds = Math.round(rest * 0.2);
    c.holders = { public: free, funds, founders: rest - free - funds, [s.holdingId]: n };
    c.yourCost = yours.cost;
    c.seated = yours.part >= LISTED_SEAT_FROM;
    c.board.autoVote = st.board.autoVote;
    if (st.board.self) c.board.self = true;
  }
  firstDay(s, c, rng, say, st.pitch);
  return c;
}

function listings(s: GameState, rng: Rng, say: Say): void {
  const ex = s.exchange!;
  for (const x of ex.coming.filter((k) => k.due <= s.week)) firstDay(s, add(s, x.info, x.cap), rng, say, x.info[3]);
  ex.coming = ex.coming.filter((k) => k.due > s.week);
  // A startup that went public last week or this one can be bought by anyone from now on.
  for (const st of Object.values(s.startups ?? {})) if (st.status === "listed" && st.exit && st.exit.week >= s.week - 1 && !st.exit.kept && st.exit.value >= 5e9) floatStartup(s, st, say, null, rng);
  const missing = LISTED_TARGET - all(s).length - ex.coming.length;
  if (ex.coming.length < 2 && rng.chance(clamp(0.03 + missing * 0.06, 0.006, 0.4))) {
    const info = nextInfo(ex, rng);
    if (!info) return;
    ex.used.push(info[1]);
    const cap = Math.round(Math.exp(rng.range(Math.log(2.5e8), Math.log(6e9)))) * 100, due = s.week + rng.int(3, 6);
    ex.coming.push({ info, due, cap });
    const head = `${info[2]} comes to the exchange`, body = `${info[3]} The first shares are sold in ${due - s.week} weeks, at a value of about ${fmt(cap)}.`;
    ex.headlines.unshift({ week: s.week, head, body, sector: info[0] });
    say(`🔔 ${head}.`, "neutral", { headline: head, body, section: "markets", kind: "market", tag: LISTED_SECTORS[info[0]].label, importance: 30 });
  }
}

// ───────────────────────── What is coming ─────────────────────────

export interface Upcoming { week: number; title: string; text: string; icon: string; listedId?: string; /** You own shares of it. */ yours?: boolean }
/** What everyone on the exchange waits for, soonest first. */
export function comingUp(s: GameState, only?: string): Upcoming[] {
  const ex = s.exchange, out: Upcoming[] = [];
  if (!ex) return out;
  for (const c of all(s)) {
    if (only && c.id !== only) continue;
    const mine = yourShares(s, c), yours = mine > 0, st = c.story;
    if (st) out.push({ week: st.due, title: st.label, listedId: c.id, yours, icon: st.kind === "bid" || st.kind === "talks" ? "handshake" : st.kind === "rescue" ? "warning" : st.kind === "court" || st.kind === "probe" ? "law" : "hourglass",
      text: st.kind === "bid" ? `If it goes ahead, each share brings ${fmt(st.offer!)}.${mine ? ` That is ${fmt(st.offer! * mine)} for you.` : ""}` : st.kind === "rescue" ? "If nobody helps, the shares are worth nothing." : `${c.news.find((x) => x.week === st.week)?.text ?? c.name}. That day the share jumps or falls.` });
    if (yours || only) out.push({ week: nextResults(s, c), title: `${c.name} reports its results`, text: `The market expects ${fmt(Math.round(c.expectedEps * c.shares))} of profit.`, icon: "chart", listedId: c.id, yours });
  }
  if (!only) {
    for (const d of ex.dates) out.push({ week: d.due, title: d.label, text: MARKET_DATES.find((x) => x.id === d.id)?.start.body ?? "", icon: "world" });
    for (const x of ex.coming) out.push({ week: x.due, title: `${x.info[2]} comes to the exchange`, text: x.info[3], icon: "bell" });
  }
  return out.sort((a, b) => a.week - b.week || Number(!!b.yours) - Number(!!a.yours));
}
export const nextResults = (s: GameState, c: ListedCo) => s.week + ((c.reportsAt - (s.week % 13)) + 13) % 13;
