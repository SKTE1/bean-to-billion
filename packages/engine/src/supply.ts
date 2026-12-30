import { HAULED, oilyX } from "./links";
import { Rng } from "./rng";
import { researched } from "./research";
import type { BeanTier, GameState } from "./types";

// ───────────────────────── Green coffee market ─────────────────────────

/** Green (unroasted) coffee, $/kg delivered to your roastery, at index 1. */
export const GREEN_PRICE: Record<BeanTier, number> = { commodity: 3.8, specialty: 7, single_origin: 12 };
export const ROAST_LOSS = 1.18;          // 18% weight lost in roasting
export const SHIPPING_PER_KG = 0.6;      // roastery → cafés in other cities

/** World price shocks (harvest failures, bumper crops) as a multiplier. */
export function worldBeanMod(s: Pick<GameState, "modifiers">): number {
  let v = 1;
  for (const m of s.modifiers ?? []) if (m.kind === "beanCost" && !m.shopId && !m.districtId && !m.city) v *= m.value;
  return v;
}

/** Beans come by ship, and ships burn oil. */
export const greenPrice = (s: GameState, tier: BeanTier) =>
  GREEN_PRICE[tier] * oilyX(s, HAULED.beans) * (s.supply?.greenIndex ?? 1) * worldBeanMod(s) * (researched(s, "direct_trade") ? 0.92 : 1);

/** Slow random walk of the green coffee price around 1. */
export function tickGreenMarket(s: GameState): void {
  const rng = Rng.fromSeed(s.seed, `green:${s.week}`);
  const g = s.supply.greenIndex;
  s.supply.greenIndex = Math.round(Math.min(1.6, Math.max(0.7, g + (1 - g) * 0.03 + rng.normal(0, 0.012))) * 1000) / 1000;
}

export function newSupply(): GameState["supply"] {
  return { roastery: null, farms: [], forSale: [], greenIndex: 1, green: { commodity: 0, specialty: 0, single_origin: 0 }, coverage: 0, ownShare: { commodity: 0, specialty: 0, single_origin: 0 } };
}
