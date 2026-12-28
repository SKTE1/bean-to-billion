import type { Cents } from "./money";

/** Something came up, and there are two or three ways to go: what each one costs and does. Used by the store chains and the AI lab. */
export interface Choice { label: string; sub: string; /** What you give up with it, in red. */ warn?: string; cost?: Cents; /** You can't choose this now; `sub` says why. */ off?: boolean; run: () => void }
export interface Dilemma { icon: string; title: string; text: string; options: Choice[]; /** What the person in charge does when you say nothing. */ quiet: number }
