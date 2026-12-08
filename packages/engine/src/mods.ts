import type { GameState, ModKind, Modifier, Shop } from "./types";

type ModState = Pick<GameState, "modifiers">;

const applies = (m: Modifier, shop: Pick<Shop, "id" | "districtId" | "city">) =>
  (m.shopId === undefined || m.shopId === shop.id) &&
  (m.districtId === undefined || m.districtId === shop.districtId) &&
  (m.city === undefined || m.city === shop.city);

/** Product of all multiplicative modifiers of a kind that touch this shop. */
export function modProduct(state: ModState | undefined, shop: Pick<Shop, "id" | "districtId" | "city">, kind: ModKind): number {
  if (!state?.modifiers) return 1;
  let v = 1;
  for (const m of state.modifiers) if (m.kind === kind && applies(m, shop)) v *= m.value;
  return v;
}

/** Sum of additive modifiers (e.g. quality). */
export function modSum(state: ModState | undefined, shop: Pick<Shop, "id" | "districtId" | "city">, kind: ModKind): number {
  if (!state?.modifiers) return 0;
  let v = 0;
  for (const m of state.modifiers) if (m.kind === kind && applies(m, shop)) v += m.value;
  return v;
}

export function tickModifiers(state: GameState): void {
  state.modifiers = state.modifiers.filter((m) => (m.weeksLeft -= 1) > 0);
}
