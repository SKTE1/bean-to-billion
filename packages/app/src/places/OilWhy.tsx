import { crisisName, crisisNow, CRISES, oilSpell, type GameState } from "@b2b/engine";
import { plural } from "./parts";

/** Why oil costs what it costs, and where it goes from here. */
export function oilWhy(s: GameState): string | null {
  const c = crisisNow(s), n = oilSpell(s), weeks = plural(Math.abs(n), "week");
  if (s.oil?.held) return "Ships with oil lie still, so everybody pays more for what is left. It gets cheaper when they sail again.";
  if (c && CRISES[c.kind].burns && n <= 0) return `Because of ${crisisName(c.kind)} the world burns less oil. It gets dearer again when that is over.`;
  if (n <= -6) return `Cheap for ${weeks}. Wells that earn nothing close now, so it slowly gets dearer.`;
  if (n >= 6) return `Dear for ${weeks}. New wells open everywhere, so it slowly gets cheaper.`;
  return null;
}
