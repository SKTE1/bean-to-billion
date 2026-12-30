import { feel } from "./links";
import { friendsHelp } from "./politics";
import type { Cents } from "./money";
import { Rng } from "./rng";
import { expense, post } from "./ledger";
import { payTaxNow } from "./finance";
import { CHIPS_PER_MW, CITY_POWER, PLANTS, PLANT_IDS, POWER_USUAL, USUAL_OIL, oilPrice, type PlantId } from "./energydata";
import { energyStory, type EnergyState, type Pnl } from "./energy";
import { clamp, fmtM } from "./sisters";
import { CITIES } from "./data/cities";
import type { Say } from "./features";
import type { CityId, Entity, GameState } from "./types";

/**
 * Power for the cities. Sun and wind earn a little in every week of twenty-five years; a nuclear plant takes years, and the
 * city has to agree first. What your AI halls in a city need comes from your own plants there, and the grid has room again.
 */
export interface Plant { id: string; city: CityId; kind: PlantId; mw: number; paid: Cents; worn: Cents; /** The week it opens. */ ready: number; since: number; /** Later than promised, in weeks. */ late?: number; /** It stands still until this week. */ shut?: number; last?: { sales: Cents; profit: Cents }; total?: Cents }
/** People in a city vote about a nuclear plant. */
export interface Vote { until: number; odds: number; /** Yes, or no and you may ask again later. */ yes?: true; again?: number }
export type PlantDecision = { type: "buildPlant"; city: CityId; kind: PlantId } | { type: "sellPlant"; id: string } | { type: "askAtom"; city: CityId; /** 0 = just ask, 1 = a campaign, 2 = presents for the city. */ how: 0 | 1 | 2 };

const money = (x: number): Cents => Math.round(x * 100), HOURS = 24 * 365;
export const ASKING = [{ label: "Just ask", cost: 4e6, plus: 0 }, { label: "Explain it to everybody", cost: 45e6, plus: 0.14 }, { label: "A new pool and a hospital", cost: 160e6, plus: 0.27 }] as const;
export const VOTE_WEEKS = 8, ASK_AGAIN = 78;

export const plantsIn = (a: EnergyState, city: CityId, kind?: PlantId): Plant[] => a.plants.filter((p) => p.city === city && (!kind || p.kind === kind));
export const runs = (s: GameState, p: Plant): boolean => p.ready <= s.week;
/** Room for one more in this city? */
export const plantRoom = (a: EnergyState, city: CityId, kind: PlantId): number => CITY_POWER[city].fit[kind] - plantsIn(a, city, kind).length;
export const plantCost = (city: CityId, kind: PlantId): Cents => Math.round((PLANTS[kind].mw * PLANTS[kind].price * (0.7 + 0.3 * CITIES[city].constructionIndex)) / 1e7) * 1e9;
/** Dollars for a megawatt hour: dear power follows dear oil a little. */
const USUAL = { oil: { price: USUAL_OIL, past: [] } };
export const powerPrice = (s: Pick<GameState, "oil">, city: CityId): number => POWER_USUAL * CITY_POWER[city].price * (0.75 + 0.25 * oilPrice(s));
/** Megawatts it makes on average, day and night. */
export const plantPower = (city: CityId, kind: PlantId, mw = PLANTS[kind].mw): number => mw * CITY_POWER[city][kind];
export interface PlantWeek { sales: Cents; run: Cents; wear: Cents; profit: Cents }
/** An ordinary week. */
export function plantWeek(s: GameState, city: CityId, kind: PlantId, x = 1, paid = plantCost(city, kind)): PlantWeek {
  const T = PLANTS[kind], sales = money((plantPower(city, kind) * HOURS * powerPrice(s, city) * x) / 52), run = money((T.mw * T.run) / 52), wear = Math.round(paid / (T.years * 52));
  return { sales, run, wear, profit: sales - run - wear };
}
export interface PlantPlan { kind: PlantId; cost: Cents; weeks: number; week: Cents; /** A year, against what it costs. */ back: number; room: number; chips: number; homes: number }
export function plantPlan(s: GameState, city: CityId, kind: PlantId): PlantPlan {
  const cost = plantCost(city, kind), w = plantWeek({ ...s, oil: undefined }, city, kind), mw = plantPower(city, kind);
  return { kind, cost, weeks: PLANTS[kind].weeks, week: w.profit, back: (w.profit * 52) / cost, room: s.energy ? plantRoom(s.energy, city, kind) : CITY_POWER[city].fit[kind], chips: Math.round((mw * CHIPS_PER_MW) / 1000) * 1000, homes: Math.round((mw * HOURS) / 4 / 1000) * 1000 };
}
/** The best places for sun and wind, the best first. */
export const plantIdeas = (s: GameState): (PlantPlan & { city: CityId })[] => (Object.keys(CITY_POWER) as CityId[]).flatMap((city) => (["sun", "wind"] as const).map((k) => ({ city, ...plantPlan(s, city, k) }))).filter((p) => p.room > 0).sort((a, b) => b.back - a.back);
export const voteOdds = (s: GameState, city: CityId, how: 0 | 1 | 2): number => clamp(CITY_POWER[city].likes + ASKING[how].plus + ((s.energy?.image ?? 0.55) - 0.55) * 0.5 + friendsHelp(s, city), 0.04, 0.96);
/** What a buyer pays: years of profit, and never much more than a new one costs. */
export const plantWorth = (s: GameState, p: Plant): Cents => {
  const left = p.paid - p.worn;
  if (!runs(s, p)) return Math.round(p.paid * 0.8);
  const w = plantWeek({ ...s, oil: undefined }, p.city, p.kind, 1, p.paid);
  return Math.round(clamp((w.sales - w.run) * 52 * Math.min(11, (left / p.paid) * PLANTS[p.kind].years * 0.75), left * 0.6, left * 1.15));
};

export function applyPlants(s: GameState, a: EnergyState, e: Entity, d: PlantDecision, say: Say): string | null {
  switch (d.type) {
    case "askAtom": {
      const H = ASKING[d.how], v = a.votes[d.city];
      if (!H || !CITY_POWER[d.city]) return "How do you want to ask?";
      if (v?.yes) return "The city said yes already.";
      if (v?.until && v.until > s.week) return "The people are still voting.";
      if (v?.again && v.again > s.week) return `They said no. You can ask again in ${v.again - s.week} weeks.`;
      if (e.ledger.cash < money(H.cost)) return `This costs ${fmtM(money(H.cost))}.`;
      expense(e, "marketing", money(H.cost)); a.votes[d.city] = { until: s.week + VOTE_WEEKS, odds: voteOdds(s, d.city, d.how) };
      say(`🗳️ ${CITIES[d.city].name} votes about a nuclear plant in ${VOTE_WEEKS} weeks.`, "neutral");
      return null;
    }
    case "buildPlant": {
      const T = PLANTS[d.kind];
      if (!T || !CITY_POWER[d.city]) return "What do you want to build?";
      if (plantRoom(a, d.city, d.kind) < 1) return `There is no place left for this around ${CITIES[d.city].name}.`;
      if (d.kind === "atom" && !a.votes[d.city]?.yes) return "The city has to agree first.";
      const cost = plantCost(d.city, d.kind);
      if (e.ledger.cash < cost) return `This costs ${fmtM(cost)}.`;
      post(e, [["fixed_assets", cost], ["cash", -cost]]);
      a.plants.push({ id: `p${a.n++}`, city: d.city, kind: d.kind, mw: T.mw, paid: cost, worn: 0, since: s.week, ready: s.week + T.weeks });
      say(`🏗️ ${CITIES[d.city].name} gets ${T.one}: ready in ${T.weeks} weeks${d.kind === "atom" ? ", they say" : ""}.`, "good", d.kind === "atom" ? energyStory(s, `${CITIES[d.city].name} goes nuclear`, `${e.name} starts on a plant for half a century. ${fmtM(cost)}, and ready in ${T.weeks} weeks. The last one anybody built was four years late.`, 88) : undefined);
      return null;
    }
    case "sellPlant": {
      const p = a.plants.find((x) => x.id === d.id);
      if (!p) return "This plant is not yours.";
      const price = plantWorth(s, p), book = p.paid - p.worn;
      post(e, [["cash", price], ["fixed_assets", -p.paid], ["accum_depreciation", p.worn], ["other_income", book - price]]); payTaxNow(e);
      a.plants = a.plants.filter((x) => x !== p); if (p.kind === "atom") delete a.votes[p.city];
      say(`💰 The ${PLANTS[p.kind].name.toLowerCase()} in ${CITIES[p.city].name} is sold for ${fmtM(price)}.`, "neutral");
      return null;
    }
  }
}

/** Chips that your own plants in a city can carry, for the AI lab. */
export const chipsOn = (s: GameState, city: CityId): number => Math.round(((s.energy?.plants ?? []).reduce((x, p) => x + (p.city === city && runs(s, p) ? plantPower(city, p.kind, p.mw) : 0), 0) * CHIPS_PER_MW) / 1000) * 1000;
/** Tells the AI lab in which cities it has power of its own. */
export function feedChips(s: GameState): void {
  if (!s.ai) return;
  const grid = Object.fromEntries(([...new Set((s.energy?.plants ?? []).map((p) => p.city))]).map((c) => [c, chipsOn(s, c)] as const).filter(([, n]) => n > 0));
  if (Object.keys(grid).length) s.ai.grid = grid; else delete s.ai.grid;
}

export function runPlants(s: GameState, a: EnergyState, e: Entity, pnl: Pnl, say: Say): { sales: Cents; profit: Cents } {
  let sales = 0, profit = 0;
  for (const [city, v] of Object.entries(a.votes) as [CityId, Vote][]) if (v.until && v.until <= s.week && !v.yes && !v.again) {
    const yes = Rng.fromSeed(s.seed, `vote:${city}:${v.until}`).chance(v.odds);
    a.votes[city] = yes ? { ...v, yes: true } : { ...v, again: s.week + ASK_AGAIN };
    say(`🗳️ ${CITIES[city].name} says ${yes ? "yes" : "no"} to a nuclear plant.`, yes ? "good" : "bad", energyStory(s, `${CITIES[city].name} says ${yes ? "yes" : "no"}`, yes ? `A nuclear plant may come. ${e.name} promises that nobody will hear it.` : "Not here, say the people. They voted until the pencils were finished.", 80));
  } else if (v.again && v.again <= s.week) delete a.votes[city];
  const winter = a.cheap !== undefined && a.cheap > s.week ? 0.7 : 1;
  for (const p of a.plants) {
    if (p.ready > s.week) continue;
    const T = PLANTS[p.kind], rng = Rng.fromSeed(s.seed, `plant:${p.id}:${s.week}`), south = CITIES[p.city].id === "sydney" ? -1 : 1, summer = Math.cos((((s.week % 52) - 26) / 52) * 2 * Math.PI) * south;
    if (p.ready === s.week) say(`⚡ The ${T.name.toLowerCase()} in ${CITIES[p.city].name} makes its first power.`, "good", p.kind === "atom" ? energyStory(s, `The lights of ${CITIES[p.city].name}`, `The nuclear plant of ${e.name} is open${p.late ? `, ${p.late} weeks late` : ""}. A million kettles boil on it.`, 90) : undefined);
    if (p.shut !== undefined && p.shut <= s.week) delete p.shut;
    const x = p.shut !== undefined ? 0 : p.kind === "sun" ? (1 + 0.38 * summer) * clamp(rng.normal(1, 0.1), 0.6, 1.3) : p.kind === "wind" ? (1 - 0.2 * summer) * clamp(rng.normal(1, 0.2), 0.3, 1.6) : clamp(rng.normal(1, 0.01), 0.95, 1.03);
    const w = plantWeek(s, p.city, p.kind, x * winter, p.paid), wear = Math.min(w.wear, p.paid - p.worn);
    if (w.sales) post(e, [["cash", w.sales], ["revenue", -w.sales]], pnl);
    feel(s, "oil", "energy", w.sales * (1 - powerPrice(USUAL, p.city) / powerPrice(s, p.city)));
    expense(e, "maintenance", w.run, pnl);
    if (wear > 0) { post(e, [["depreciation", wear], ["accum_depreciation", -wear]], pnl); p.worn += wear; }
    p.last = { sales: w.sales, profit: w.sales - w.run - wear }; p.total = (p.total ?? 0) + w.sales - w.run; sales += w.sales; profit += w.sales - w.run - wear;
  }
  feedChips(s);
  return { sales, profit };
}
export { PLANT_IDS };
