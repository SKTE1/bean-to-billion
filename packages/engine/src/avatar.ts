import type { GameState } from "./types";

/** How you look: numbers that stand for a skin, a haircut, clothes. The screens know what each of them is. */
export interface Avatar { skin: number; hair: number; tone: number; beard: number; glasses: number; clothes: number; color: number; back: number }
/** How many there are to choose from. */
export const AVATAR_PARTS: Record<keyof Avatar, number> = { skin: 7, hair: 15, tone: 14, beard: 5, glasses: 3, clothes: 8, color: 8, back: 8 };
export type AvatarDecision = { type: "setAvatar"; look: Avatar };
export const okAvatar = (x: Avatar | undefined): x is Avatar => !!x && (Object.keys(AVATAR_PARTS) as (keyof Avatar)[]).every((k) => Number.isInteger(x[k]) && x[k] >= 0 && x[k] < AVATAR_PARTS[k]);
export function applyAvatar(s: GameState, d: AvatarDecision): string | null {
  if (!okAvatar(d.look)) return "That face doesn't exist.";
  s.avatar = Object.fromEntries((Object.keys(AVATAR_PARTS) as (keyof Avatar)[]).map((k) => [k, d.look[k]])) as unknown as Avatar;
  return null;
}
