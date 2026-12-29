import { allStores, buildings, depotsWeek, debtOf, groupCoValue, groupCompanyId, hotels, monumentsResult, myChains, myClubs, clubYear, restaurants, GROUP_KINDS, type Cents, type GameState, type GroupKind, type WorthId } from "@b2b/engine";
import { plural } from "../places/parts";

/** Every part of your wealth has its own colour and picture, the same in the ring and in the list. */
export const WORTH: Record<WorthId, { icon: string; label: string }> = {
  coffee: { icon: "cup", label: "Coffee" }, dining: { icon: "restaurant", label: "Restaurants" }, hotels: { icon: "hotel", label: "Hotels" }, property: { icon: "building", label: "Property" }, ai: { icon: "ai", label: "AI lab" },
  stores: { icon: "cart", label: "Stores" }, sports: { icon: "trophy", label: "Clubs" }, air: { icon: "plane", label: "Airline" }, energy: { icon: "bolt", label: "Energy" }, mega: { icon: "crane", label: "Megaprojects" }, industry: { icon: "factory", label: "Factories" }, cash: { icon: "money", label: "Cash" },
  shares: { icon: "exchange", label: "Shares" }, startups: { icon: "hub", label: "Startups" }, funds: { icon: "fund", label: "Funds" }, group: { icon: "mall", label: "Group companies" }, wallet: { icon: "wallet", label: "Wallet" },
};

const sum = <T,>(list: T[], f: (x: T) => number | undefined): number => list.reduce((a, x) => a + (f(x) ?? 0), 0);
/** What a company of the group has and earned, as its own page shows it. */
function company(s: GameState, k: GroupKind): { has: string; week: Cents; over?: string } {
  if (k === "dining") { const l = restaurants(s).filter((r) => r.status !== "closed"); return { has: plural(l.length, "restaurant"), week: sum(l, (r) => r.history.at(-1)?.profit) }; }
  if (k === "hotels") { const l = hotels(s).filter((h) => h.status !== "closed"); return { has: plural(l.length, "hotel"), week: sum(l, (h) => h.history.at(-1)?.profit) }; }
  if (k === "property") { const l = buildings(s), m = Object.keys(s.monuments?.owned ?? {}).length; return { has: `${plural(l.length, "building")}${m ? `, ${plural(m, "monument")}` : ""}`, week: sum(l, (b) => b.history.at(-1)?.noi) + monumentsResult(s) }; }
  if (k === "ai") { const n = s.ai!.models.length; return { has: n ? plural(n, "model") : "No model yet", week: s.ai!.history.at(-1)?.profit ?? 0 }; }
  if (k === "stores") { const l = myChains(s); return { has: plural(sum(l, allStores), "store"), week: sum(l, (c) => c.history.at(-1)?.profit) - depotsWeek(s) }; }
  if (k === "air") { const n = s.air!.planes.length, m = Object.keys(s.air!.airports).length; return { has: `${plural(n, "plane")}${m ? `, ${plural(m, "airport")}` : ""}`, week: s.air!.history.at(-1)?.profit ?? 0 }; }
  if (k === "energy") { const a = s.energy!, n = a.blocks.filter((b) => b.paid > 0).length, m = a.plants.length; return { has: [n && plural(n, "oil field"), m && plural(m, "power plant")].filter(Boolean).join(", ") || "Nothing built yet", week: a.history.at(-1)?.profit ?? 0 }; }
  if (k === "mega") { const l = s.mega!.projects; return { has: l.map((p) => ({ rail: "railway", isle: "island", space: "spaceport" })[p.kind]).join(", ").replace(/^./, (x) => x.toUpperCase()) || "Nothing built", week: s.mega!.history.at(-1)?.profit ?? 0 }; }
  if (k === "industry") { const n = s.industry!.factories.length; return { has: n ? plural(n, "factory", "factories") : "Nothing built yet", week: s.industry!.history.at(-1)?.profit ?? 0 }; }
  const l = myClubs(s); return { has: plural(l.length, "club"), week: sum(l, (c) => { const y = clubYear(s, c); return Math.round(((y.sales - y.costs) * 100) / 52) - (c.chair?.salaryWeek ?? 0); }), over: "a week" };
}
/** The companies of the group with a page of their own, the biggest first. */
export const sisters = (s: GameState) => GROUP_KINDS.flatMap((k) => { const id = groupCompanyId(s, k), e = id && s.entities[id]; return e ? [{ kind: k, name: e.name, worth: groupCoValue(s, k), debt: debtOf(e), ...company(s, k) }] : []; }).sort((a, b) => b.worth - a.worth);
