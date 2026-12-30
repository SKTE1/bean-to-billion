import { crisisName, crisisNow, CRISES, USUAL_OIL, oilLean, oilPrice, type GameState } from "@b2b/engine";

/** Why oil costs what it costs, and where it goes from here. */
export function oilWhy(s: GameState): string | null {
  const c = crisisNow(s), lean = oilLean(s), now = oilPrice(s) / USUAL_OIL, year = (s.oil?.past ?? []).slice(-52), n = year.filter((x) => (lean < 0 ? x < USUAL_OIL : x > USUAL_OIL)).length;
  if (s.oil?.held) return "Ships with oil lie still, so everybody pays more for what is left. It gets cheaper when they sail again.";
  if (c && CRISES[c.kind].burns && now < 1) return `Because of ${crisisName(c.kind)} the world burns less oil. It gets dearer again when that is over.`;
  if (lean < -0.08) return now < 1 ? `Cheap in ${n} of the last ${year.length} weeks. Wells close and the oil countries want to pump less, so it gets dearer.` : "Many wells closed when oil was cheap. Now there is too little of it.";
  if (lean > 0.08) return now > 1 ? `Dear in ${n} of the last ${year.length} weeks. New wells open everywhere, so it gets cheaper.` : "Many wells opened when oil was dear. Now there is too much of it.";
  return null;
}
