import type { Cents } from "./money";

/** How many questions a company remembers. */
const KEEP = 24;
/** What was not asked lately: everything that never came up, or else the half that was asked longest ago. So nothing comes back soon. */
export function notLately<T extends { k: string }>(list: T[], had: readonly string[] = []): T[] {
  const never = list.filter((x) => !had.includes(x.k));
  return never.length * 2 >= list.length ? never : [...list].sort((a, b) => had.lastIndexOf(a.k) - had.lastIndexOf(b.k)).slice(0, Math.ceil(list.length / 2));
}
export const noteAsked = <K extends string>(had: K[] | undefined, k: K): K[] => [...(had ?? []).filter((x) => x !== k), k].slice(-KEEP);

/** Something came up, and there are two or three ways to go: what each one costs and does. Used by the store chains and the AI lab. */
export interface Choice { label: string; sub: string; /** What you give up with it, in red. */ warn?: string; cost?: Cents; /** You can't choose this now; `sub` says why. */ off?: boolean; run: () => void }
export interface Dilemma { icon: string; title: string; text: string; options: Choice[]; /** What the person in charge does when you say nothing. */ quiet: number }
