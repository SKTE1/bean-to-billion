import { cents } from "./money";
import type { Rng } from "./rng";
import { CITIES } from "./data/cities";
import type { GameState, NewsItem, PoachOffer } from "./types";

export const STAR_BIOS = [
  "Turned around six failing cafés for a global chain.",
  "Former head barista at a national champion roastery.",
  "Built a neighbourhood café into a 40-store brand.",
  "Ran the busiest station café in the country for eight years.",
  "Opened twelve stores on time and on budget for a rival chain.",
  "Known for the lowest staff turnover in the business.",
];

/** What a manager of this skill could earn elsewhere, as a multiple of the barista wage. */
export const marketWageMult = (skill: number, star = false) => 1.1 + skill * 0.4 + (star ? 0.4 : 0);

/**
 * Rival chains try to hire away good managers — especially stars and anyone
 * paid below the market. You can match the raise or let them go.
 */
export function tickPoaching(state: GameState, rng: Rng, say: (t: string, tone: NewsItem["tone"]) => void): void {
  // Offers that ran out: the manager leaves.
  for (const o of state.poachOffers) o.weeksLeft -= 1;
  for (const o of state.poachOffers.filter((x) => x.weeksLeft <= 0)) {
    const shop = state.shops[o.shopId];
    if (shop?.manager?.name === o.managerName) {
      shop.managerLeftSkill = shop.manager.skill;
      shop.manager = null;
      shop.followTemplate = false;
      say(`${o.managerName} left ${shop.name} for ${o.chainName} — you didn't answer their offer.`, "bad");
    }
  }
  state.poachOffers = state.poachOffers.filter((x) => x.weeksLeft > 0);

  for (const shop of Object.values(state.shops)) {
    const m = shop.manager;
    if (!m || shop.status !== "open" || m.weeksEmployed < 12 || m.skill < 0.6) continue;
    if (state.poachOffers.some((o) => o.shopId === shop.id)) continue;
    const chains = Object.values(state.rivalChains ?? {}).filter((c) => c.status === "active" && c.stores.some((s) => s.city === shop.city));
    if (!chains.length) continue;
    const wage = CITIES[shop.city].baristaWageHourly;
    const market = cents(wage * marketWageMult(m.skill, m.star));
    const underpaid = m.hourlyWage < market;
    // Paid well above the market: rivals can't beat it.
    if (m.hourlyWage >= market * 1.12) continue;
    const p = 0.008 * m.skill * (underpaid ? 2.5 : 1) * (m.star ? 2 : 1);
    if (!rng.chance(p)) continue;
    const chain = rng.pick(chains);
    const offer: PoachOffer = {
      id: `poach${state.nextId++}`, shopId: shop.id, managerName: m.name, chainName: chain.name,
      raise: Math.round(rng.range(0.12, 0.25) * 100) / 100, weeksLeft: 2,
    };
    state.poachOffers.push(offer);
    say(`📨 ${chain.name} offered ${m.name} (Café Manager of ${shop.name}) a job at +${Math.round(offer.raise * 100)}% pay. Match it or lose them.`, "bad");
  }
}

export function answerPoach(state: GameState, offerId: string, match: boolean): string | null {
  const o = state.poachOffers.find((x) => x.id === offerId);
  if (!o) return "That offer is no longer open.";
  state.poachOffers = state.poachOffers.filter((x) => x !== o);
  const shop = state.shops[o.shopId];
  if (!shop?.manager || shop.manager.name !== o.managerName) return "That manager no longer works for you.";
  if (match) {
    // Rivals bid over the market rate, so matching never compounds past it.
    const market = cents(CITIES[shop.city].baristaWageHourly * marketWageMult(shop.manager.skill, shop.manager.star));
    shop.manager.hourlyWage = Math.max(shop.manager.hourlyWage, Math.round(Math.max(market, shop.manager.hourlyWage * 0.9) * (1 + o.raise)));
    return null;
  }
  shop.managerLeftSkill = shop.manager.skill;
  shop.manager = null;
  shop.followTemplate = false;
  return null;
}
