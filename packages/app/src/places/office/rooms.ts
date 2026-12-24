import { DEPARTMENTS, EXEC_ROLES, RESEARCH, execLocked, hasDept, inboxItems, researched, stakeOf, valuation, type GameState } from "@b2b/engine";
import type { Department } from "../../store";
import type { Tone } from "../../ui/Icon";
import { pct, usdShort } from "../../lib/format";

export interface Room { id: Department; label: string; icon: string; /** What goes on there, in two or three words. */ fact: string; about: string; waits: number; locked: boolean }
export interface Storey { name: string; tone: Tone; rooms: Room[] }

/** The head office as a building: every storey is a group of departments. */
export function storeys(g: GameState): Storey[] {
  const shops = Object.values(g.shops), staff = shops.flatMap((s) => s.staff), co = g.entities[g.mainCompanyId]!;
  const waits = (d: Department) => inboxItems(g).filter((i) => i.priority !== "info" && i.link?.kind === "office" && i.link.dept === d).length;
  const room = (id: Department, label: string, icon: string, about: string, fact: string, locked = false): Room => ({ id, label, icon, about, fact: locked && !fact ? "Needs a team" : fact, waits: locked ? 0 : waits(id), locked });
  const team = (d: "finance" | "marketing" | "hr", about: string, fact: string) => (hasDept(g, d) ? room(d, DEPARTMENTS[d].label, d === "hr" ? "team" : d === "finance" ? "chart" : "megaphone", about, fact) : room(d, DEPARTMENTS[d].label, d === "hr" ? "team" : d === "finance" ? "chart" : "megaphone", about, "", true));
  const chiefs = EXEC_ROLES.filter((r) => g.executives?.[r]).length, noExec = execLocked(g), cur = g.research?.current;
  const markets = Object.values(g.market ?? {}), total = markets.reduce((a, m) => a + (m?.totalPerDay ?? 0), 0), mine = markets.reduce((a, m) => a + (m?.playerPerDay ?? 0), 0);
  const managed = shops.filter((s) => s.manager && s.followTemplate).length, teams = Object.values(g.offices ?? {}).reduce((a, o) => a + (o?.floors.length ?? 0), 0);
  const last = g.stats?.at(-1), ads = shops.reduce((a, s) => a + s.marketingPerWeek, 0), roaster = g.supply?.roastery;
  return [
    { name: "People", tone: "violet", rooms: [
      room("csuite", "C-suite", "suit", "The chiefs who take work off your hands", noExec ? (noExec.includes("office") ? "Needs an office" : "From 3 cafés") : `${chiefs} of ${EXEC_ROLES.length} chiefs`, !!noExec),
      team("hr", "Everyone who works for you", `${staff.length} people`)] },
    { name: "Growth", tone: "green", rooms: [
      room("growth", "Growth", "🚀", "New places, found by your advisor", g.growthOfficer ? (g.proposals.length ? `${g.proposals.length} plan${g.proposals.length === 1 ? "" : "s"}` : "Scouting") : "No advisor"),
      room("rnd", "R&D", "flask", "What your company learns", cur ? `${RESEARCH[cur.id].label.split(" ")[0]}: ${cur.weeksLeft} wk` : `${Object.keys(g.research?.done ?? {}).length} of ${Object.keys(RESEARCH).length} done`),
      room("supply", "Supply", "beans", "Coffee, from the farm to the cup", roaster ? "Own roastery" : researched(g, "roasting") ? "Can roast" : "Buying beans")] },
    { name: "Money", tone: "gold", rooms: [
      team("finance", "Results, cash and the balance", last ? `${last.profit < 0 ? "−" : "+"}${usdShort(Math.abs(last.profit))} a week` : "The books"),
      room("owners", "Owners", "handshake", "Who owns the company, and its worth", shops.length ? `${pct(stakeOf(co, g.holdingId))} of ${usdShort(valuation(g).equity)}` : `${pct(stakeOf(co, g.holdingId))} yours`)] },
    { name: "Market", tone: "teal", rooms: [
      room("chain", "Standards", "clipboard", "The same rules for every café", shops.length ? `${managed} of ${shops.length} cafés` : "Ready to set"),
      room("market", "Rivals", "swords", "Who sells the coffee in your cities", total ? `${pct(mine / total)} share` : "Who is here"),
      team("marketing", "How many people know you", `${usdShort(ads)} a week`)] },
    { name: "Ground floor", tone: "accent", rooms: [room("floors", "Office teams", "door", "Rent floors and hire specialists", teams ? `${teams} team${teams === 1 ? "" : "s"} at work` : "Rent your first floor")] },
  ];
}
