import type { GameState } from "./types";

/** Everybody who has a job with a name on the door, or could get one now: a new person never has the same name. */
export function known(s: GameState): Set<string> {
  const out = new Set<string>(), add = (x: { name: string } | null | undefined) => { if (x) out.add(x.name); };
  for (const x of Object.values(s.executives ?? {})) add(x);
  for (const x of s.execCandidates ?? []) add(x);
  add(s.growthOfficer);
  for (const g of [s.storeGroup, s.air, s.mega, s.industry, s.energy]) add(g?.boss);
  for (const l of s.storeGroup?.labels ?? []) add(l.ceo);
  add(s.hotelGroup?.care?.boss);
  add(s.property?.care?.boss);
  for (const c of Object.values(s.clubs ?? {})) add(c.chair);
  for (const m of s.moguls?.list ?? []) add(m);
  const a = s.ai;
  if (a) { add(a.scientist); for (const x of [...(a.chiefs ?? []), ...(a.researchers ?? []), ...(a.candidates ?? [])]) add(x); }
  return out;
}
