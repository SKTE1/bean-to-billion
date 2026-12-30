import { Rng } from "./rng";
import { clamp } from "./sisters";
import type { Say } from "./features";
import { oilPull, oilSpell } from "./energydata";
import type { GameState } from "./types";

/** What happens in the world, whoever you are: the price of oil. */

/** Oil drifts, comes back, and jumps now and then: more often up when it is cheap, more often down when it is dear. Everybody who burns it or sells it feels it. */
export function tickOil(s: GameState, say: Say): void {
  const o = (s.oil ??= { price: s.air?.fuel ?? 1, past: [] }), rng = Rng.fromSeed(s.seed, `fuel:${s.week}`), was = o.price;
  const { to, part } = oilPull(s), away = Math.sign(oilSpell(s)), up = away < 0 ? 1.6 : away > 0 ? 0.5 : 1, down = away < 0 ? 0.5 : away > 0 ? 1.6 : 1;
  let l = Math.log(o.price) + (Math.log(to) - Math.log(o.price)) * part + rng.normal(0, 0.031);
  if (o.held && o.held.until <= s.week) delete o.held;
  if (o.held) l += (Math.log(o.held.at) - l) * 0.2;
  else if (rng.chance(0.012 * up)) l += rng.range(0.28, 0.55); else if (rng.chance(0.009 * down)) l -= rng.range(0.2, 0.35);
  o.price = Math.round(clamp(Math.exp(l), 0.45, 2.6) * 100) / 100; o.past = [...o.past, o.price].slice(-104);
  if (s.air) { s.air.fuel = o.price; s.air.fuelPast = o.past; }
  if (!s.air && !s.energy) return;
  const pct = Math.round(Math.abs(o.price / was - 1) * 100);
  if (o.price > was * 1.22) say(`🛢️ Oil is suddenly ${pct}% dearer.${s.air && !s.energy ? (s.air.fixed ? " Your planes don't feel it: their price is fixed." : " Your planes feel it at once.") : ""}`, s.energy ? "good" : s.air?.fixed ? "neutral" : "bad", { headline: "Oil price jumps overnight", body: "A closed strait and an empty storage tank: who sells oil smiles, and who flies or drives pays the bill.", company: "World markets", logo: { icon: "🛢️", color: "#5b4636" }, tag: "Oil", section: "markets", importance: 84, kind: "other" });
  else if (o.price < was * 0.85) say(`🛢️ Oil is suddenly ${pct}% cheaper.`, s.energy ? "bad" : "good");
}
