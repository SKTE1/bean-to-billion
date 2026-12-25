import type { GameState } from "./types";

/** Places that keep a list of their past weeks. */
const WITH_PAST = ["shops", "restaurants", "hotels", "buildings"] as const;

/**
 * A copy of the game to work on. What happened in past weeks never changes, so those weeks are shared, not copied:
 * in a big game they are nine tenths of everything, and every button press makes a copy.
 */
export function copyState(prev: GameState): GameState {
  const light = { ...prev } as unknown as Record<string, Record<string, { history: unknown[] }>>;
  for (const k of WITH_PAST) if (prev[k]) light[k] = Object.fromEntries(Object.entries(prev[k]).map(([id, x]) => [id, x.history ? { ...x, history: [] } : x]));
  const next = structuredClone(light);
  for (const k of WITH_PAST) for (const [id, x] of Object.entries(prev[k] ?? {})) if (x.history) next[k]![id]!.history = [...x.history];
  return next as unknown as GameState;
}
