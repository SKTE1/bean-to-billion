import { partOpen, EXEC_ROLES, RESEARCH, execLocked, franchiseBlocked, partnerCafes, hasDept, inboxItems, stakeOf, trophies, wishNow, type GameState } from "@b2b/engine";
import { groupMoney } from "@b2b/engine";
import type { Department } from "../../store";
import { pct, usdShort } from "../../lib/format";

export interface Room { id: Department; label: string; icon: string; about: string; /** One short live line. */ fact: string; waits: number; locked: boolean; /** People to draw. */ n: number }
export interface Floor { id: string; name: string; line: string; rooms: Room[]; waits: number; /** Nothing works here yet. */ bare: boolean }

const some = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

/** The head office from the top floor down: every floor is a group of departments. */
export function floorsOf(g: GameState): Floor[] {
  const shops = Object.values(g.shops), co = g.entities[g.mainCompanyId]!, items = inboxItems(g).filter((i) => i.priority !== "info");
  const waits = (d: Department) => items.filter((i) => i.link?.kind === "office" && i.link.dept === d).length;
  const room = (id: Department, label: string, icon: string, about: string, fact: string, n = 1, locked = false): Room => ({ id, label, icon, about, fact, n, locked, waits: locked ? 0 : waits(id) });
  const size = (d: string) => Object.values(g.offices ?? {}).reduce((a, o) => a + (o?.floors.filter((f) => f.dept === d).reduce((b, f) => b + (f.team ? f.team.size - f.team.away : 1), 0) ?? 0), 0);
  const team = (d: "finance" | "marketing" | "hr", label: string, icon: string, about: string, fact: string) => { const has = hasDept(g, d); return room(d, label, icon, about, has ? fact : "Needs a team", size(d), !has); };
  const chiefs = EXEC_ROLES.filter((r) => g.executives?.[r]).length, noExec = execLocked(g), cur = g.research?.current, staff = shops.reduce((a, s) => a + s.staff.length, 0);
  const markets = Object.values(g.market ?? {}), total = markets.reduce((a, m) => a + (m?.totalPerDay ?? 0), 0), mine = markets.reduce((a, m) => a + (m?.playerPerDay ?? 0), 0);
  const follow = shops.filter((s) => s.manager && s.followTemplate).length, teams = size("finance") + size("marketing") + size("hr"), last = g.stats?.at(-1), plans = g.proposals.length;
  const prizes = trophies(g), cups = prizes.filter((t) => t.kind === "cup").length, wish = wishNow(g);
  const today = g.pendingEvents.length + items.length;
  const floor = (id: string, name: string, line: string, rooms: Room[]): Floor => ({ id, name, line, rooms, waits: rooms.reduce((a, r) => a + r.waits, 0), bare: rooms.every((r) => r.locked) });
  const execFact = !noExec ? some(chiefs, "chief") : noExec.includes("office") ? "Needs an office" : "Opens with 3 cafés";
  return [
    { ...floor("desk", "Your desk", today ? `${some(today, "thing")} wait${today === 1 ? "s" : ""} for you` : shops.length ? "All quiet today" : "Find your first café", [room("today", "Your desk", "clipboard", "What needs you today", "", today)]), waits: today },
    floor("trophies", "Trophy room", prizes.length ? `${prizes.length} ${prizes.length === 1 ? "thing" : "things"} to be proud of` : "The shelves are waiting", [room("trophies", "Trophy room", "trophy", wish ? `${wish.year}: ${wish.goal.label.replace(/^[A-Z](?=[a-z])/, (x) => x.toLowerCase())}` : "What you won and lived through", some(cups, "cup"), Math.min(9, cups + 1))]),
    floor("people", "People", noExec && !hasDept(g, "hr") ? execFact : chiefs ? `${some(chiefs, "chief")}, ${some(staff, "barista")}` : `${some(staff, "barista")}, no chiefs yet`, [
      room("csuite", "C-suite", "suit", "The chiefs who take work off your hands", execFact, chiefs, !!noExec), team("hr", "HR", "team", "Everyone who works for you", some(staff, "barista")),
      room("franchise", "Franchise", "handshake", "Others who run cafés under your name", g.franchise ? some(partnerCafes(g), "café") : franchiseBlocked(g) ? "Opens with 10 cafés" : "Ready to start", g.franchise ? 2 : 1, !g.franchise && !!franchiseBlocked(g))]),
    floor("growth", "Growth", plans ? `${some(plans, "plan")} wait${plans === 1 ? "s" : ""} for you` : g.growthOfficer ? "Your scout is out" : "Hire an advisor", [
      room("growth", "Plans", "map", "New places, found by your advisor", plans ? some(plans, "plan") : g.growthOfficer ? "Scouting" : "No advisor", g.growthOfficer ? 1 : 0),
      room("rnd", "R&D", "flask", "What your company learns", cur ? `${some(cur.weeksLeft, "week")} to go` : `${Object.keys(g.research?.done ?? {}).length} of ${Object.keys(RESEARCH).length} done`),
      room("market", "Rivals", "swords", "Who sells the coffee in your cities", total ? `You have ${pct(mine / total)}` : "Who is here?")]),
    floor("cafes", "Cafés", shops.length ? (follow === shops.length ? `All ${some(follow, "café")} in step` : `${follow} of ${shops.length} follow your rules`) : "The rules for your cafés", [
      room("chain", "Standards", "clipboard", "The same rules for every café", shops.length ? `${follow} of ${shops.length} cafés` : "Ready to set"),
      room("supply", "Supply", "beans", "Coffee, from the farm to the cup", g.supply?.roastery ? (g.supply.roastery.last ? `Roastery ${g.supply.roastery.last.net < 0 ? "−" : "+"}${usdShort(Math.abs(g.supply.roastery.last.net))} a week` : "Own roastery") : "Beans bought"),
      team("marketing", "Marketing", "megaphone", "How many people know you", `${usdShort(shops.reduce((a, s) => a + s.marketingPerWeek, 0))} a week`)]),
    floor("money", "Money", last ? `${last.profit < 0 ? "−" : "+"}${usdShort(Math.abs(last.profit))} last week` : `${usdShort(groupMoney(g))} in cash`, [
      team("finance", "Finance", "chart", "Results, cash and the balance", last ? `${last.profit < 0 ? "−" : "+"}${usdShort(Math.abs(last.profit))}` : "The books"),
      room("owners", "Owners", "handshake", "Who owns the company, and its worth", `${pct(stakeOf(co, g.holdingId))} yours`)]),
    floor("teams", "Office teams", teams ? `${some(teams, "person", "people")} at work` : "Rent your first floor", [room("floors", "Office teams", "door", "Rent floors and hire specialists", "", teams, !teams)]),
  ];
}

/** The building grows with the company: what you need now, and scaffolding for the rest. */
export function smallHouse(g: GameState): { floors: string[]; soon: string } | null {
  const n = Object.values(g.shops).filter((s) => s.status !== "closed").length, teams = Object.values(g.offices ?? {}).some((o) => o?.floors.length);
  if (!Object.keys(g.shops).length) return { floors: ["desk", "growth", "teams"], soon: "More floors come with your first café" };
  // Only for whoever started with the step by step game; somebody with chiefs or an own office has them all.
  if (!g.parts || n >= 3 || partOpen(g, "roastery") || teams || Object.keys(g.executives ?? {}).length) return null;
  return n < 2 ? { floors: ["desk", "growth", "money"], soon: "The next floor comes with your second café" } : { floors: ["desk", "growth", "cafes", "money"], soon: "The rest of the building comes with your third café" };
}
