import { PRODUCTS, factoriesOf, haltText, waitsFor, type GameState, type OwnDeal } from "@b2b/engine";
import { useApp, type Place } from "../store";
import { PRODUCT_LOOK } from "../ui/FactoryArt";
import { Item, plural, usdShort, type Alert } from "./parts";
import "../css/industry.css";

/** On everything you build or order: what your own factories take off the price and the weeks. */
export function OwnLine({ deal }: { deal: OwnDeal | undefined }) {
  if (!deal?.parts.length) return null;
  const names = deal.parts.map((p) => PRODUCTS[p.product].name.toLowerCase()).join(" and "), all = deal.parts.every((p) => p.got >= p.of * 0.85);
  return <div className="card lines in-own"><Item icon="factory" tone="green" title={<>Your own factories: <span className="pos nowrap">−{usdShort(deal.save)}</span></>} sub={`${names[0]!.toUpperCase()}${names.slice(1)}${all ? "" : ", as much as they can make"}${deal.sooner > 0 ? `. Ready ${plural(deal.sooner, "week")} sooner` : ""}. When they stand still, this waits`} /></div>;
}
/** A site that stands still because your own factory does. */
export function waitAlert(game: GameState, id: string, go: () => void): Alert | false {
  const p = waitsFor(game, id), halt = p && factoriesOf(game, p).map((f) => haltText(game, f)).find(Boolean);
  return !!p && { icon: PRODUCT_LOOK[p].icon, tone: "neg", title: `Waits for ${PRODUCTS[p].name.toLowerCase()}`, sub: `Your own factory stands still${halt ? `. ${halt}` : ""}`, go };
}
export function WaitNote({ id }: { id: string }) {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), a = waitAlert(game, id, () => open({ kind: "industry" }));
  return a ? <div className="card lines"><Item icon={a.icon} tone={a.tone} title={a.title} sub={a.sub} onClick={a.go} /></div> : null;
}
/** The page of the site that something from your factory is for. */
export function siteLink(game: GameState, id: string): Place {
  if (id.startsWith("mega:")) return { kind: "mega", project: id.split(":")[1] as "rail" };
  if (game.hotels?.[id]) return { kind: "hotel", hotelId: id };
  if (game.buildings?.[id]) return { kind: "building", buildingId: id };
  if (/^f\d+\.\d$/.test(id)) { const f = game.industry?.factories.find((x) => id.startsWith(`${x.id}.`)); if (f) return { kind: "factory", city: f.city }; }
  return game.ai?.datacenters.some((d) => d.id === id) ? { kind: "ai", tab: "compute" } : { kind: "air", tab: "planes" };
}
