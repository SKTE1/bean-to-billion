import type { MapObject } from "@b2b/city";
import { MONUMENTS, chainDef, monumentsIn, urgentCount, type CityId, type GameState } from "@b2b/engine";
import type { LandmarkId, SiteId } from "@b2b/plan";
import type { Place } from "../store";
import type { IconName } from "../ui/Icon";

/** A spot on the map: a lot, a company site or a monument. */
export type At = { lot: string } | { site: SiteId } | { landmark: LandmarkId };

/** A marker above a spot. */
export interface MapPin {
  key: string;
  at: At;
  icon: IconName;
  /** mine = yours, open = for you to use, offer = to rent or buy, gold = a prime offer, sight = monument, rival. */
  tone: "mine" | "open" | "offer" | "gold" | "sight" | "rival";
  color?: string;
  letter?: string;
  badge?: number;
  label?: string;
  place: Place;
}

/** Everything of the game that shows on the map of one city. Pure. */
export function mapScene(game: GameState, city: CityId): { objects: MapObject[]; pins: MapPin[] } {
  const objects: MapObject[] = [], pins: MapPin[] = [];
  const put = (o: Omit<MapObject, "lot"> & { lot?: string }, pin?: Omit<MapPin, "key" | "at">) => {
    if (!o.lot) return;
    objects.push({ ...o, lot: o.lot });
    if (pin) pins.push({ key: o.id, at: { lot: o.lot }, ...pin });
  };
  for (const s of Object.values(game.shops)) if (s.city === city && s.status !== "closed") {
    const k = s.history.at(-1);
    const issues = (k && k.stockoutRate > 0.05 ? 1 : 0) + (k && k.utilization > 0.95 ? 1 : 0) + (s.staff.some((b) => b.morale < 0.4) ? 1 : 0);
    put({ id: s.id, lot: s.lot, model: "cafe", look: s.look?.outside, progress: s.status === "open" ? undefined : Math.max(0.15, 1 - s.weeksUntilOpen / 3) },
      { icon: "cup", tone: "mine", badge: issues || undefined, label: s.status === "open" ? undefined : "soon", place: { kind: "shop", shopId: s.id } });
  }
  for (const r of Object.values(game.restaurants ?? {})) if (r.city === city && r.status !== "closed") {
    const k = r.history.at(-1);
    put({ id: r.id, lot: r.lot, model: "restaurant", look: r.concept }, { icon: "restaurant", tone: "mine", badge: k && k.profit < 0 ? 1 : undefined, label: r.status === "open" ? undefined : "soon", place: { kind: "restaurant", restaurantId: r.id } });
  }
  for (const b of Object.values(game.buildings ?? {})) if (b.city === city && b.status !== "sold" && b.status !== "premises") {
    const wip = b.status === "building";
    put({ id: b.id, lot: b.lot, model: b.status === "land" ? "land" : "building", look: b.kind, floors: b.floors, progress: wip ? 1 - (b.works?.weeksLeft ?? 0) / Math.max(1, (b.works?.weeksLeft ?? 0) + 12) : undefined },
      { icon: b.status === "land" || wip ? "crane" : b.kind === "office" ? "building" : b.kind === "mall" ? "mall" : "homes", tone: "mine", label: wip ? "building" : b.forSale ? "for sale" : undefined, place: { kind: "building", buildingId: b.id } });
  }
  for (const h of Object.values(game.hotels ?? {})) if (h.city === city && h.status !== "closed") {
    const k = h.history.at(-1);
    put({ id: h.id, lot: h.lot, model: h.status === "land" ? "land" : "hotel", look: `${h.stars}`, floors: h.floors, progress: h.status === "building" ? 0.5 : undefined },
      { icon: h.status === "open" ? "hotel" : "crane", tone: "mine", badge: k && k.profit < 0 ? 1 : undefined, label: h.status === "building" ? "building" : h.status === "land" ? "design" : undefined, place: { kind: "hotel", hotelId: h.id } });
  }
  for (const l of game.property?.listings ?? []) if (l.city === city) put({ id: l.id, lot: l.lot, model: "for_sale", look: l.kind, floors: l.floors }, { icon: "tag", tone: "offer", place: { kind: "buildingListing", listingId: l.id } });
  for (const l of game.listings) if (l.city === city) put({ id: l.id, lot: l.lot, model: "to_let" }, { icon: "key", tone: l.prime ? "gold" : "offer", place: { kind: "lease", listingId: l.id } });
  for (const p of game.landPlots) if (p.city === city) put({ id: p.id, lot: p.lot, model: "land" }, { icon: "land", tone: "offer", place: { kind: "plot", plotId: p.id } });
  for (const c of Object.values(game.rivalChains ?? {})) if (c.status === "active") for (const st of c.stores) if (st.city === city) {
    const color = chainDef(c.id)?.color ?? "#777";
    put({ id: st.id, lot: st.lot, model: "rival", accent: color }, { icon: "cup", tone: "rival", color, letter: c.name[0]!, place: { kind: "office", dept: "market" } });
  }

  const site = (id: SiteId, pin: Omit<MapPin, "key" | "at">) => pins.push({ key: `site:${id}`, at: { site: id }, ...pin });
  const hq = game.hqCity ?? game.startCity;
  const seat = (companyId?: string) => (companyId ? game.entities[companyId]?.hqCity ?? city : hq) === city;
  const bids = (kind: string) => (game.bids ?? []).filter((b) => b.kind === kind).length;
  const rented = (game.offices?.[city]?.floors.length ?? 0) > 0;
  site("office", { icon: "building", tone: rented ? "mine" : "open", badge: game.pendingEvents.length + urgentCount(game) + (game.proposals?.length ?? 0) || undefined, label: rented ? (city === hq ? "Head office" : "Regional office") : "Offices to let", place: { kind: "office", dept: rented || city === hq ? "desk" : "floors" } });
  site("bank", { icon: "bank", tone: "open", label: "Bank", place: { kind: "bank" } });
  site("exchange", { icon: "exchange", tone: "open", label: "Exchange", place: { kind: "exchange" } });
  site("hub", { icon: "hub", tone: "open", label: "Startup hub", badge: Object.values(game.startups ?? {}).filter((x) => x.status === "active" && x.board.meeting && (x.shareholders[game.holdingId] ?? 0) / x.sharesOutstanding >= 0.1).length || undefined, place: { kind: "hub" } });
  if (!game.fundHouse || game.fundHouse.city === city) site("fund", { icon: "fund", tone: game.fundHouse ? "mine" : "open", label: game.fundHouse ? "Fund house" : "Fund offices", place: { kind: "funds" } });
  if (seat(game.dining?.companyId)) site("dining", { icon: "dining", tone: game.dining ? "mine" : "open", badge: bids("dining") || undefined, label: game.dining ? "Restaurant group" : "Restaurants", place: { kind: "dining" } });
  if (seat(game.property?.companyId)) site("property", { icon: "property", tone: game.property ? "mine" : "open", badge: bids("property") || undefined, label: game.property ? "Properties" : "Property", place: { kind: "property" } });
  if (seat(game.hotelGroup?.companyId)) site("hotels", { icon: "hotel", tone: game.hotelGroup ? "mine" : "open", badge: bids("hotels") || undefined, label: game.hotelGroup ? "Hotel group" : "Hotels", place: { kind: "hotels" } });
  if (seat(game.ai?.companyId)) site("ai", { icon: "ai", tone: game.ai ? "mine" : "open", badge: (game.ai ? game.ai.deals.filter((d) => d.status === "offer").length : 0) + bids("ai") || undefined, label: game.ai ? "AI lab" : "AI", place: { kind: "ai" } });
  if (city === hq) site("law", { icon: "law", tone: "open", badge: (game.legal?.suits ?? []).filter((s) => s.status === "open").length || undefined, label: "Law & insurance", place: { kind: "law" } });
  for (const m of monumentsIn(city)) pins.push({ key: `sight:${m.id}`, at: { landmark: m.id }, icon: "monument", tone: "sight", label: m.name, place: { kind: "monument", id: m.id } });
  return { objects, pins };
}

/** Where on the map a page belongs: the map shows that spot above the page. Null = the page has no spot. */
export function spotOf(game: GameState, place: Place | null, viewCity: CityId): { key: string; city: CityId; at: At } | null {
  if (!place) return null;
  const lot = (id: string, p?: { city: CityId; lot?: string }) => (p?.lot ? { key: id, city: p.city, at: { lot: p.lot } } : null);
  const site = (s: SiteId, companyId?: string) => ({ key: `site:${s}`, city: (companyId ? game.entities[companyId]?.hqCity : undefined) ?? viewCity, at: { site: s } });
  switch (place.kind) {
    case "shop": case "restyle": return lot(place.shopId, game.shops[place.shopId]);
    case "restaurant": return lot(place.restaurantId, game.restaurants?.[place.restaurantId]);
    case "hotel": return lot(place.hotelId, game.hotels?.[place.hotelId]);
    case "building": return lot(place.buildingId, game.buildings?.[place.buildingId]);
    case "lease": case "newRestaurant": return lot(place.listingId, game.listings.find((l) => l.id === place.listingId));
    case "buildingListing": return lot(place.listingId, game.property?.listings.find((l) => l.id === place.listingId));
    case "plot": return lot(place.plotId, game.landPlots.find((l) => l.id === place.plotId));
    case "monument": return { key: `sight:${place.id}`, city: MONUMENTS[place.id].city, at: { landmark: place.id } };
    case "office": case "bank": case "exchange": case "hub": case "law": return site(place.kind);
    case "listed": return site("exchange");
    case "startup": return site("hub");
    case "agency": case "land": return site("property");
    case "funds": return game.fundHouse ? { ...site("fund"), city: game.fundHouse.city } : site("fund");
    case "dining": return site("dining", game.dining?.companyId);
    case "property": return site("property", game.property?.companyId);
    case "hotels": return site("hotels", game.hotelGroup?.companyId);
    case "ai": return site("ai", game.ai?.companyId);
  }
}
