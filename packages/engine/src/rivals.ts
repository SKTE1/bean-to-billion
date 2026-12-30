import { clubFame } from "./clubs";
import { cents, type Cents } from "./money";
import { Rng } from "./rng";
import { CITIES } from "./data/cities";
import { DISTRICT_TEMPLATES } from "./data/districts";
import { SEGMENTS, SEGMENT_IDS } from "./data/segments";
import { RIVAL_CHAINS, type RivalChainDef } from "./data/rivals";
import { monthOf } from "./calendar";
import { economyDemand } from "./economy";
import type { CityId, CityMarket, DistrictState, GameState, NewsItem, RivalChain, RivalStore, SegmentId, Shop } from "./types";

const DEF = Object.fromEntries(RIVAL_CHAINS.map((d) => [d.id, d])) as Record<string, RivalChainDef>;
export const chainDef = (id: string) => DEF[id];

/** Gross margin a chain keeps on each sale after ingredients. */
const CHAIN_GROSS_MARGIN = 0.68;
/** Stores are opened so that they earn ~22% over their fixed costs at first. */
const FIXED_SHARE_AT_OPEN = 0.78;
const MAX_STORES_PER_DISTRICT = 2;

// ───────────────────────── Demand helpers ─────────────────────────

const LOCAL_SEASON = [1.05, 1.03, 1.0, 0.99, 0.97, 0.95, 0.92, 0.88, 1.0, 1.03, 1.04, 1.06];
const TOURIST_SEASON = [0.7, 0.75, 0.9, 1.0, 1.1, 1.25, 1.4, 1.4, 1.15, 0.95, 0.8, 0.9];

/** Coffee occasions per day in a district for a segment (an average spot, no noise). */
export function districtOccasions(state: Pick<GameState, "week" | "economy">, d: DistrictState, s: SegmentId): number {
  const city = CITIES[d.city];
  let m = monthOf(state.week);
  if (city.hemisphere === "south") m = (m + 6) % 12;
  const season = s === "tourists" ? TOURIST_SEASON[m]! : LOCAL_SEASON[m]!;
  const culture = 0.7 + 0.4 * city.coffeeCulture;
  return d.footfall * 0.9 * DISTRICT_TEMPLATES[d.kind].segmentMix[s] * SEGMENTS[s].occasionRate * culture * season * economyDemand(state, d.city, s);
}

export function chainPriceIndex(chain: RivalChain, city: CityId): number {
  return chain.basePriceIndex * (chain.priceCuts[city]?.factor ?? 1);
}

/** Pull of one chain store for a segment, relative to an independent café (= 1). */
export function chainStoreWeight(chain: RivalChain, d: DistrictState, s: SegmentId): number {
  const seg = SEGMENTS[s];
  const brand = chain.brand[d.city] ?? 0.4;
  const raw =
    seg.qualityWeight * (chain.quality - d.competitorQuality) * 4 -
    seg.priceSensitivity * Math.log(chainPriceIndex(chain, d.city) / d.competitorPriceIndex) * 5 +
    1.2 * (brand - 0.5);
  return Math.exp(1.4 * Math.tanh(raw / 2.2));
}

/** Total pull of all rival cafés in a district for a segment (independents count 1 each). */
export function rivalWeight(state: Pick<GameState, "rivalChains">, d: DistrictState, s: SegmentId): number {
  let w = d.competitors;
  for (const chain of Object.values(state.rivalChains ?? {})) {
    if (chain.status !== "active") continue;
    for (const st of chain.stores) if (st.districtId === d.id) w += chainStoreWeight(chain, d, s);
  }
  return w;
}

/** Named chain stores in a district. */
export function chainStoresIn(state: Pick<GameState, "rivalChains">, districtId: string): { chain: RivalChain; count: number }[] {
  const out: { chain: RivalChain; count: number }[] = [];
  for (const chain of Object.values(state.rivalChains ?? {})) {
    if (chain.status !== "active") continue;
    const count = chain.stores.filter((s) => s.districtId === districtId).length;
    if (count) out.push({ chain, count });
  }
  return out;
}

/** Independents + chain stores in a district. */
export function rivalCount(state: Pick<GameState, "rivalChains" | "districts">, districtId: string): number {
  const d = state.districts[districtId];
  if (!d) return 0;
  return d.competitors + chainStoresIn(state, districtId).reduce((a, x) => a + x.count, 0);
}

/** Starting awareness of a new café: your brand in that city gives it a head start. */
export function openingAwareness(state: Pick<GameState, "brand">, shop: Pick<Shop, "city" | "visibility">): number {
  const base = 0.06 + 0.12 * shop.visibility;
  return Math.max(base, (state.brand?.[shop.city] ?? 0) * 0.55);
}

// ───────────────────────── Seeding ─────────────────────────

function newChain(def: RivalChainDef): RivalChain {
  return {
    id: def.id, name: def.name, archetype: def.archetype, quality: def.quality, basePriceIndex: def.priceIndex,
    cash: 0, brand: {}, stores: [], priceCuts: {}, warCooldownUntil: 0, lastWeekProfit: 0, status: "active",
  };
}

const openCost = (city: CityId): Cents => cents(55000 * CITIES[city].constructionIndex);

function pickDistrict(state: GameState, chain: RivalChain, city: CityId, rng: Rng, preferPlayer: boolean): DistrictState | null {
  const def = DEF[chain.id]!;
  const ds = Object.values(state.districts).filter((d) => d.city === city);
  const scored = ds
    .filter((d) => chain.stores.filter((s) => s.districtId === d.id).length < MAX_STORES_PER_DISTRICT)
    .map((d) => {
      const total = rivalCount(state, d.id) + Object.values(state.shops).filter((s) => s.districtId === d.id && s.status !== "closed").length;
      const occ = SEGMENT_IDS.reduce((a, s) => a + districtOccasions(state, d, s), 0);
      const players = Object.values(state.shops).filter((s) => s.districtId === d.id && s.status === "open").length;
      let score = occ / (total + 1);
      if (def.likes.includes(d.kind)) score *= 1.5 - def.likes.indexOf(d.kind) * 0.12;
      if (preferPlayer && players > 0) score *= 1.8;
      return { d, score: score * rng.range(0.8, 1.2) };
    })
    .sort((a, b) => b.score - a.score);
  return scored[0]?.d ?? null;
}

/**
 * Places the named chains present in a city. Each store replaces an
 * independent, so the total number of rivals per district stays the same.
 */
export function seedChains(state: GameState, city: CityId): void {
  const rng = Rng.fromSeed(state.seed, `chains:${city}`);
  state.rivalChains ??= {};
  const c = CITIES[city];
  for (const def of RIVAL_CHAINS) {
    if (!def.cities.includes(city)) continue;
    const chain = (state.rivalChains[def.id] ??= newChain(def));
    if (chain.stores.some((s) => s.city === city)) continue;
    chain.brand[city] = Math.min(0.95, Math.max(0.2, def.brand + rng.range(-0.06, 0.06)));
    const n = Math.max(1, Math.round(def.storesPerCity * c.sizeFactor));
    for (let i = 0; i < n; i++) {
      const d = pickDistrict(state, chain, city, rng, false);
      if (!d || d.competitors <= 1) continue;
      d.competitors -= 1;
      d.baseCompetitors = Math.max(1, d.baseCompetitors - 1);
      chain.stores.push({ id: `rs${state.nextId++}`, city, districtId: d.id, openedWeek: state.week - rng.int(20, 300), visitsPerDay: 0, fixedWeek: 0, weeksLoss: 0 });
    }
    chain.cash += cents(n * 22000 * c.constructionIndex);
  }
}

// ───────────────────────── Weekly market ─────────────────────────

/** Part of a quarter that never comes to you, not even with a café on every corner. */
const OTHERS_KEEP = 0.1;
/** Splits each district's café customers between you, independents and chain stores. */
export function tickMarket(state: GameState, cities: CityId[]): void {
  state.market ??= {};
  state.brand ??= {};
  const totals: Partial<Record<CityId, Omit<CityMarket, "history" | "week">>> = {};
  for (const d of Object.values(state.districts)) {
    if (!cities.includes(d.city)) continue;
    const t = (totals[d.city] ??= { totalPerDay: 0, playerPerDay: 0, independentsPerDay: 0, chains: {} });
    const occ = SEGMENT_IDS.map((s) => districtOccasions(state, d, s));
    const occTotal = occ.reduce((a, b) => a + b, 0);
    const player = Object.values(state.shops)
      .filter((s) => s.districtId === d.id && s.status === "open")
      .reduce((a, s) => a + (s.history.at(-1)?.visits ?? 0) / 7, 0);
    // However many cafés you have: one in ten people goes to the place around the corner.
    const restFrac = occTotal > 0 ? Math.max(OTHERS_KEEP, 1 - player / occTotal) : 0;
    t.totalPerDay += player + occTotal * restFrac;
    t.playerPerDay += player;
    const stores: { chain: RivalChain; st: RivalStore }[] = [];
    for (const chain of Object.values(state.rivalChains)) {
      if (chain.status !== "active") continue;
      for (const st of chain.stores) if (st.districtId === d.id) { st.visitsPerDay = 0; stores.push({ chain, st }); }
    }
    SEGMENT_IDS.forEach((s, i) => {
      const rest = occ[i]! * restFrac;
      const ws = stores.map((x) => chainStoreWeight(x.chain, d, s));
      const W = d.competitors + ws.reduce((a, b) => a + b, 0);
      if (W <= 0) return;
      t.independentsPerDay += (rest * d.competitors) / W;
      stores.forEach((x, j) => { x.st.visitsPerDay += (rest * ws[j]!) / W; });
    });
    for (const x of stores) t.chains[x.chain.id] = (t.chains[x.chain.id] ?? 0) + x.st.visitsPerDay;
  }
  for (const city of cities) {
    const t = totals[city];
    if (!t) continue;
    const prev = state.market[city];
    const share = t.totalPerDay > 0 ? t.playerPerDay / t.totalPerDay : 0;
    const history = [...(prev?.history ?? []), { week: state.week, share: Math.round(share * 10000) / 10000 }].slice(-52);
    state.market[city] = { week: state.week, ...t, history };
    tickBrand(state, city);
  }
}

/** Your city brand grows with the number of cafés people know, plus marketing. */
function tickBrand(state: GameState, city: CityId): void {
  const open = Object.values(state.shops).filter((s) => s.city === city && s.status === "open");
  const cur = state.brand[city] ?? 0;
  if (!open.length) { state.brand[city] = Math.round(cur * 0.98 * 1000) / 1000; return; }
  const avgAw = open.reduce((a, s) => a + s.awareness, 0) / open.length;
  const priceLevel = CITIES[city].cappuccinoPrice / 4;
  const mkt = open.reduce((a, s) => a + s.marketingPerWeek, 0) / 100 / (100 * priceLevel);
  const target = Math.min(0.92, avgAw * (1 - Math.exp(-open.length / 2.5)) + 0.12 * Math.min(1, Math.log1p(mkt) / 3) + (state.supply?.shelves?.[city] ? 0.05 : 0) + clubFame(state, city)); // your bags in every supermarket help a little
  state.brand[city] = Math.round((cur + (target - cur) * 0.08) * 1000) / 1000;
}

// ───────────────────────── Chain AI ─────────────────────────

/** A new store costs what the chain’s other stores in the city cost (rent and staff don’t care how busy it gets). */
function typicalFixed(chain: RivalChain, city: CityId): Cents {
  const xs = chain.stores.filter((s) => s.city === city && s.fixedWeek > 0).map((s) => s.fixedWeek).sort((a, b) => a - b);
  return xs.length ? xs[Math.floor(xs.length / 2)]! : 0;
}

const EXPAND_CHANCE: Record<RivalChain["archetype"], number> = { giant: 0.03, aggressive: 0.035, budget: 0.025, premium: 0.015, specialty: 0.02 };

function storeTicket(chain: RivalChain, city: CityId): number {
  const c = CITIES[city];
  return (c.cappuccinoPrice * 1.1 * chainPriceIndex(chain, city)) / (1 + c.salesTaxFoodService);
}

/**
 * Rival chains trade, react and grow: price wars against a fast-growing
 * player, brand campaigns, new stores, buying independents and closing losers.
 */
export function tickChains(state: GameState, cities: CityId[], rng: Rng): void {
  const say = (text: string, tone: NewsItem["tone"]) => state.news.push({ week: state.week, scope: "world", tone, text });
  const cityName = (c: CityId) => CITIES[c].name;
  for (const chain of Object.values(state.rivalChains ?? {})) {
    if (chain.status !== "active") continue;
    const def = DEF[chain.id]!;

    // ── Trading ──
    let profit = 0;
    for (const st of chain.stores) {
      if (!cities.includes(st.city)) continue;
      const margin = cents(st.visitsPerDay * 7 * storeTicket(chain, st.city) * CHAIN_GROSS_MARGIN);
      if (st.fixedWeek === 0) {
        const normal = cents(st.visitsPerDay * 7 * (storeTicket(chain, st.city) / (chain.priceCuts[st.city]?.factor ?? 1)) * CHAIN_GROSS_MARGIN);
        st.fixedWeek = Math.round(normal * FIXED_SHARE_AT_OPEN);
      }
      const p = margin - st.fixedWeek;
      st.weeksLoss = p < 0 ? st.weeksLoss + 1 : Math.max(0, st.weeksLoss - 1);
      profit += p;
    }
    chain.lastWeekProfit = profit;
    // Owners take most of the profit out; only ~40% is reinvested.
    chain.cash += profit > 0 ? Math.round(profit * 0.4) : profit;

    // ── Price cuts wind down ──
    for (const [city, cut] of Object.entries(chain.priceCuts) as [CityId, { factor: number; weeksLeft: number }][]) {
      cut.weeksLeft -= 1;
      if (cut.weeksLeft <= 0) {
        delete chain.priceCuts[city];
        say(`${chain.name} ends its price war in ${cityName(city)} — prices are back to normal.`, "good");
      }
    }

    // ── Brand drifts back to its natural level; campaigns push it up ──
    for (const city of cities) {
      if (chain.brand[city] === undefined) continue;
      const n = chain.stores.filter((s) => s.city === city).length;
      const natural = Math.min(0.9, def.brand + 0.02 * n);
      chain.brand[city] = Math.round((chain.brand[city]! + (natural - chain.brand[city]!) * 0.03) * 1000) / 1000;
    }

    const activeCities = cities.filter((c) => chain.stores.some((s) => s.city === c));

    // ── React to you: aggressive chains fight back on price ──
    if (state.week >= chain.warCooldownUntil && (chain.archetype === "aggressive" || chain.archetype === "giant")) {
      for (const city of activeCities) {
        if (chain.priceCuts[city]) continue;
        const m = state.market[city];
        const share = m && m.totalPerDay > 0 ? m.playerPerDay / m.totalPerDay : 0;
        const prevShare = m?.history.at(-9)?.share ?? share;
        const mine = m && m.totalPerDay > 0 ? (m.chains[chain.id] ?? 0) / m.totalPerDay : 0;
        const threat = share > 0.04 && share > prevShare * 1.25 && share > mine * 0.6;
        const p = chain.archetype === "aggressive" ? 0.2 : 0.06;
        if (threat && rng.chance(p)) {
          const factor = chain.archetype === "aggressive" ? 0.82 : 0.9;
          chain.priceCuts[city] = { factor, weeksLeft: rng.int(8, 14) };
          chain.warCooldownUntil = state.week + 30;
          say(`⚔️ ${chain.name} slashes prices ${Math.round((1 - factor) * 100)}% across ${cityName(city)} to win customers back from you.`, "bad");
          break;
        }
      }
    }

    // ── Campaigns ──
    if (chain.archetype !== "budget" && chain.cash > openCost(activeCities[0] ?? state.startCity) && activeCities.length) {
      const city = rng.pick(activeCities);
      if (rng.chance(0.025)) {
        const cost = cents(9000 * (CITIES[city].cappuccinoPrice / 4));
        chain.cash -= cost;
        chain.brand[city] = Math.min(0.95, (chain.brand[city] ?? def.brand) + 0.12);
        say(`📣 ${chain.name} launches a big ad campaign in ${cityName(city)}.`, "neutral");
      }
    }

    // ── Expansion & acquisitions ──
    const homeCities = cities.filter((c) => def.cities.includes(c));
    if (homeCities.length) {
      const city = rng.pick(homeCities);
      const cost = openCost(city);
      const lossMakers = chain.stores.filter((s) => s.weeksLoss > 6).length;
      if (chain.cash > cost * 2 && lossMakers === 0 && rng.chance(EXPAND_CHANCE[chain.archetype])) {
        const d = pickDistrict(state, chain, city, rng, chain.archetype === "aggressive");
        const base = d ? DISTRICT_TEMPLATES[d.kind].competitors * CITIES[city].sizeFactor : 0;
        if (d && rivalCount(state, d.id) < base * 1.2) {
          chain.cash -= cost;
          if (chain.brand[city] === undefined) chain.brand[city] = def.brand * 0.8;
          chain.stores.push({ id: `rs${state.nextId++}`, city, districtId: d.id, openedWeek: state.week, visitsPerDay: 0, fixedWeek: typicalFixed(chain, city), weeksLoss: 0 });
          const n = chain.stores.filter((s) => s.city === city).length;
          const near = Object.values(state.shops).some((s) => s.districtId === d.id && s.status !== "closed");
          say(`${chain.name} opens a new café in ${d.name}${near ? " — right next to yours" : ""} (${n} in ${cityName(city)}).`, near ? "bad" : "neutral");
        }
      } else if (chain.cash > cost && rng.chance(0.012)) {
        const options = Object.values(state.districts).filter((d) => d.city === city && d.competitors > 2 && chain.stores.filter((s) => s.districtId === d.id).length < MAX_STORES_PER_DISTRICT);
        if (options.length) {
          const d = rng.pick(options);
          chain.cash -= Math.round(cost * 0.6);
          d.competitors -= 1;
          d.baseCompetitors = Math.max(1, d.baseCompetitors - 1);
          chain.stores.push({ id: `rs${state.nextId++}`, city, districtId: d.id, openedWeek: state.week, visitsPerDay: 0, fixedWeek: typicalFixed(chain, city), weeksLoss: 0 });
          say(`${chain.name} bought an independent café in ${d.name} and rebranded it.`, "neutral");
        }
      }
    }

    // ── Closures & failure ──
    const closing = chain.stores.filter((s) => s.weeksLoss >= 16 || (chain.cash < 0 && s.weeksLoss >= 4));
    for (const st of closing.slice(0, 1)) {
      chain.stores = chain.stores.filter((s) => s !== st);
      const d = state.districts[st.districtId];
      const near = Object.values(state.shops).some((s) => s.districtId === st.districtId && s.status === "open");
      say(`${chain.name} closes its café in ${d?.name ?? "town"}${near ? " — you won that street" : ""}.`, near ? "good" : "neutral");
    }
    if ((chain.stores.length === 0 && chain.cash <= 0) || (chain.cash < -cents(30000) * Math.max(1, chain.stores.length / 4))) {
      chain.status = "defunct";
      chain.stores = [];
      say(`💥 ${chain.name} has gone out of business.`, "good");
    }
  }
}
