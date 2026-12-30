import type { MapObject } from "@b2b/city";
import { partOpen, politicsWaits, type PartId } from "@b2b/engine";
import { PRODUCTS, factoryIn, factorySpeed, industryMoment, AIR_WORKS, MEGA, cargoOf, megaMoment, openParts, projectOf, weeksLeft, type MegaPart, type MegaProject, PLANTS, energyMoment, plantsIn, runs, type PlantId, firstDay, liveryOf, airMoment, auctionOpen, perksNow, labMoment, storeMoment, labelOf, labels, KINDS, MONUMENTS, SECOND_FACTORY, casesToAnswer, chainDef, designCost, hotelDesignCost, isHotelLand, listingWaits, SPORTS, clubs, monumentsIn, myChains, myClubs, sportsIn, stadiumOf, startupsForSale, suitsToAnswer, urgentCount, waitsForYou, type Cents, type ChainKind, type CityId, type SportId, type GameState } from "@b2b/engine";
import type { LandmarkId, SiteId } from "@b2b/plan";
import { streetOf } from "../lib/format";
import type { Place } from "../store";
import type { IconName } from "../ui/Icon";
import { money, signed } from "./text";

const BALL: Record<SportId, IconName> = { football: "ball", basketball: "hoopball", gridiron: "ovalball", baseball: "baseball", rugby: "ovalball", cricket: "baseball", aussie: "ovalball" };
const CHAIN_LOOK: Record<ChainKind, { icon: IconName; color: string }> = { food: { icon: "cart", color: "#4d9a5b" }, beauty: { icon: "flask", color: "#c4577a" }, home: { icon: "sofa", color: "#3f7fae" } };

/** A spot on the map: a lot, a company site or a monument. */
export type At = { lot: string } | { site: SiteId } | { landmark: LandmarkId };

/** What a marker stands for: yours, on offer (to rent, to buy, land), a company site, a monument, a rival. */
export type PinKind = "mine" | "rent" | "buy" | "land" | "site" | "sight" | "rival";

/** A marker above a spot. */
export interface MapPin {
  key: string;
  at: At;
  kind: PinKind;
  icon: IconName;
  /** A company site or monument that belongs to you. */
  own?: boolean;
  /** One of the best spots in town. */
  prime?: boolean;
  /** First line next to the icon. */
  name: string;
  /** Second line: result, size, what happens here. */
  note?: string;
  /** Last week's result. */
  trend?: "up" | "down";
  /** Weeks until it opens or is finished. */
  weeks?: number;
  /** Number of things that need you. */
  badge?: number;
  /** Rivals: the colour and first letter of the chain. */
  color?: string;
  letter?: string;
  place: Place;
}

/** How far the works are, from the weeks left and the weeks the whole job takes. */
const built = (left: number, total: number) => Math.max(0.04, Math.min(0.98, 1 - left / Math.max(1, total, left)));
const weeksText = (n: number, what: string) => (n <= 1 ? `${what} next week` : `${what} in ${n} weeks`);
const many = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
/** Three weeks in the red: this place needs you. */
const bleeding = (h: readonly { profit: Cents }[]) => h.length >= 3 && h.slice(-3).every((k) => k.profit < 0);

/** So many weeks a new part of the game is called new. */
const NEW_WEEKS = 8;

/** Everything of the game that shows on the map of one city. Pure. */
export function mapScene(game: GameState, city: CityId): { objects: MapObject[]; pins: MapPin[] } {
  const objects: MapObject[] = [], pins: MapPin[] = [];
  // A new player sees cafés; the rest of the town gets its signs when there is something to do with it.
  const on = (id: PartId) => partOpen(game, id), rivalsShow = !game.parts || Object.keys(game.shops).length > 0;
  const put = (o: Omit<MapObject, "lot"> & { lot?: string }, pin: Omit<MapPin, "key" | "at">) => {
    if (!o.lot) return;
    objects.push({ ...o, lot: o.lot });
    pins.push({ key: o.id, at: { lot: o.lot }, ...pin });
  };
  const result = (profit: Cents | undefined) => (profit === undefined ? { note: "first week" } : { note: `${signed(profit)} last week`, trend: profit < 0 ? ("down" as const) : ("up" as const) });
  // Many cafés carry the same name: the street tells them apart.
  const twins = new Map<string, number>();
  for (const s of Object.values(game.shops)) twins.set(s.name, (twins.get(s.name) ?? 0) + 1);
  // …and with more of them in one street, the house number.
  const street = new Map<string, number>();
  for (const x of Object.values(game.shops)) if (x.city === city && x.status !== "closed") street.set(streetOf(x.address), (street.get(streetOf(x.address)) ?? 0) + 1);
  const short = (x: { name: string; address: string }) => (x.name.includes(" · ") ? x.name.split(" · ").at(-1)! : (twins.get(x.name) ?? 0) < 2 ? x.name : (street.get(streetOf(x.address)) ?? 0) > 1 ? x.address.split(",")[0]! : streetOf(x.address));

  for (const s of Object.values(game.shops)) if (s.city === city && s.status !== "closed") {
    const k = s.history.at(-1), open = s.status === "open", weeks = Math.max(1, s.weeksUntilOpen);
    const issues = (k && k.stockoutRate > 0.05 ? 1 : 0) + (k && k.utilization > 0.95 ? 1 : 0) + (s.staff.some((b) => b.morale < 0.4) ? 1 : 0) + (bleeding(s.history) ? 1 : 0);
    put({ id: s.id, lot: s.lot, model: "cafe", look: s.look?.outside, progress: open ? undefined : Math.max(0.15, 1 - s.weeksUntilOpen / 3) },
      { kind: "mine", icon: "cup", name: short(s), badge: issues || undefined, place: { kind: "shop", shopId: s.id }, ...(open ? result(k?.profit) : { weeks, note: s.weeksUntilOpen > 0 ? weeksText(weeks, "opens") : "opens this week" }) });
  }
  for (const r of Object.values(game.restaurants ?? {})) if (r.city === city && r.status !== "closed") {
    const open = r.status === "open", weeks = Math.max(1, r.weeksUntilOpen);
    put({ id: r.id, lot: r.lot, model: "restaurant", look: r.concept },
      { kind: "mine", icon: "restaurant", name: short(r), badge: (open && !r.chef ? 1 : 0) + (bleeding(r.history) ? 1 : 0) || undefined, place: { kind: "restaurant", restaurantId: r.id }, ...(open ? result(r.history.at(-1)?.profit) : { weeks, note: weeksText(weeks, "opens") }) });
  }
  for (const b of Object.values(game.buildings ?? {})) if (b.city === city && b.status !== "sold" && b.status !== "premises") {
    const wip = b.status === "building", land = b.status === "land", weeks = b.works?.weeksLeft ?? 0;
    put({ id: b.id, lot: b.lot, model: land ? "land" : "building", look: b.kind, floors: b.floors, progress: wip && b.kind !== "retail" ? built(weeks, designCost(b.city, b.landM2, { ...b, kind: b.kind }).weeks) : undefined },
      { kind: "mine", icon: land || wip ? "crane" : b.works ? "hammer" : b.kind === "office" ? "building" : b.kind === "mall" ? "mall" : "homes", name: b.name, badge: b.status === "let" && b.occupancy < 0.5 ? 1 : undefined, place: { kind: "building", buildingId: b.id },
        ...(wip ? { weeks: Math.max(1, weeks), note: weeksText(weeks, "ready") } : land ? { note: "your plot" } : b.forSale ? { note: "for sale" } : result(b.history.at(-1)?.noi)) });
  }
  for (const h of Object.values(game.hotels ?? {})) if (h.city === city && h.status !== "closed") {
    const wip = h.status === "building", weeks = h.works?.weeksLeft ?? 0;
    put({ id: h.id, lot: h.lot, model: h.status === "land" ? "land" : "hotel", look: `${h.stars}`, floors: h.floors, progress: wip ? built(weeks, hotelDesignCost(h.city, h.landM2, h).weeks) : undefined },
      { kind: "mine", icon: h.status === "open" ? "hotel" : "crane", name: short(h), badge: bleeding(h.history) ? 1 : undefined, place: { kind: "hotel", hotelId: h.id },
        ...(wip ? { weeks: Math.max(1, weeks), note: weeksText(weeks, "opens") } : h.status === "land" ? { note: "ready to design" } : result(h.history.at(-1)?.profit)) });
  }
  for (const l of game.property?.listings ?? []) if (l.city === city) put({ id: l.id, lot: l.lot, model: "for_sale", look: l.kind, floors: l.floors },
    { kind: "buy", icon: "tag", name: money(l.price), note: `${KINDS[l.kind].label}, ${many(l.floors, "floor")}`, place: { kind: "buildingListing", listingId: l.id } });
  // Every sport of the city has its stadium. With a club of yours it wears the colour of the club and grows with its seats.
  for (const sport of sportsIn(city)) {
    const lot = stadiumOf(city, sport), c = myClubs(game).find((x) => x.city === city && x.sport === sport), n = clubs(game).filter((x) => x.city === city && x.sport === sport).length, wip = c?.works?.what === "seats" ? c.works.weeksLeft : 0;
    if (c) put({ id: c.id, lot, model: "stadium", accent: c.color, look: sport, floors: Math.max(2, Math.min(6, Math.round(1.5 + c.seats / 12_000))) },
      { kind: "mine", icon: BALL[sport], name: c.name, place: { kind: "club", clubId: c.id, ground: true }, ...(wip ? { weeks: Math.max(1, wip), note: weeksText(wip, "bigger") } : result(c.history.at(-1)?.profit)) });
    else if (!on("sports")) { if (lot) objects.push({ id: `arena:${sport}`, lot, model: "stadium", look: sport }); }
    else put({ id: `arena:${sport}`, lot, model: "stadium", look: sport }, { kind: "sight", icon: BALL[sport], name: `${SPORTS[sport].label} stadium`, note: many(n, "club"), place: { kind: "sports", at: { city, sport } } });
  }
  for (const c of myChains(game)) if (c.city === city) put({ id: c.id, lot: c.lot, model: "stores", accent: labelOf(game, c.label)?.color ?? CHAIN_LOOK[c.kind].color, floors: 4 },
    { kind: "mine", icon: CHAIN_LOOK[c.kind].icon, name: c.name, badge: bleeding(c.history) ? 1 : undefined, place: { kind: "chain", chainId: c.id }, ...result(c.history.at(-1)?.profit) });
  for (const l of game.brokers?.hotels ?? []) if (l.city === city) put({ id: l.id, lot: l.lot, model: "hotel", look: `${l.stars}`, floors: l.floors },
    { kind: "buy", icon: "hotel", name: money(l.price), note: `${l.name}, ${many(l.rooms, "room")}`, place: { kind: "hotelListing", listingId: l.id } });
  for (const l of game.listings) if (l.city === city) put({ id: l.id, lot: l.lot, model: "to_let" },
    { kind: "rent", icon: "key", prime: l.prime || undefined, name: `${money(l.rentPerWeek)} a week`, note: `${l.sizeM2} m²${l.prime ? ", prime spot" : " to rent"}`, place: { kind: "lease", listingId: l.id } });
  for (const p of game.landPlots) if (p.city === city && on("property")) put({ id: p.id, lot: p.lot, model: "land" },
    { kind: "land", icon: "land", color: isHotelLand(p) ? "var(--violet)" : undefined, name: money(p.price), note: `${p.sizeM2.toLocaleString("en-US")} m² ${isHotelLand(p) ? "for a hotel" : "to build on"}`, place: { kind: "plot", plotId: p.id } });
  for (const c of Object.values(game.rivalChains ?? {})) if (c.status === "active" && rivalsShow) for (const st of c.stores) if (st.city === city) {
    const color = chainDef(c.id)?.color ?? "#777";
    put({ id: st.id, lot: st.lot, model: "rival", accent: color }, { kind: "rival", icon: "cup", color, letter: c.name[0]!, name: c.name, note: `${Math.round(st.visitsPerDay)} guests a day`, place: { kind: "office", dept: "market" } });
  }

  const site = (id: SiteId, pin: Omit<MapPin, "key" | "at" | "kind">) => pins.push({ key: `site:${id}`, at: { site: id }, kind: "site", ...pin });
  /** The sign of a part of the game: once it appeared, and called new for a while. */
  const part = (id: PartId, at: SiteId, pin: Omit<MapPin, "key" | "at" | "kind">) => { if (!on(id)) return; const since = game.parts?.[id]; site(at, { ...(!pin.own && !pin.note && since !== undefined && since > 0 && game.week - since < NEW_WEEKS ? { note: "new" } : {}), ...pin }); };
  const hq = game.hqCity ?? game.startCity;
  // The seats of your companies stand together with your head office, and move along with it.
  const seat = city === hq;
  const bids = (kind: string) => (game.bids ?? []).filter((b) => b.kind === kind).length;
  const rented = (game.offices?.[city]?.floors.length ?? 0) > 0;
  site("office", { icon: "building", own: rented || undefined, badge: city === hq ? game.pendingEvents.length + urgentCount(game) + (game.proposals?.length ?? 0) || undefined : undefined, name: city === hq ? (rented ? "Head office" : "Your office") : rented ? "Office" : "Offices to let", place: { kind: "office", dept: city === hq ? "desk" : "floors" } });
  site("bank", { icon: "bank", name: "Bank", place: { kind: "bank" } });
  part("exchange", "exchange", { icon: "exchange", name: "Exchange", place: { kind: "exchange" } });
  part("hub", "hub", { icon: "hub", name: "Startup hub", badge: Object.values(game.startups ?? {}).filter((x) => x.status === "active" && waitsForYou(game, x.board) && (x.shareholders[game.holdingId] ?? 0) / x.sharesOutstanding >= 0.1).length + startupsForSale(game).length + Object.values(game.startups ?? {}).filter((x) => listingWaits(game, x)).length || undefined, place: { kind: "hub" } });
  if (seat) part("funds", "fund", { icon: "fund", own: !!game.fundHouse || undefined, name: game.fundHouse ? "Fund house" : "Funds", place: { kind: "funds" } });
  if (seat) part("dining", "dining", { icon: "dining", own: !!game.dining || undefined, badge: bids("dining") || undefined, name: game.dining ? "Restaurant group" : "Restaurants", place: { kind: "dining" } });
  if (seat) part("property", "property", { icon: "property", own: !!game.property || undefined, badge: bids("property") || undefined, name: game.property ? "Properties" : "Property", place: { kind: "property" } });
  if (seat) part("hotels", "hotels", { icon: "hotel", own: !!game.hotelGroup || undefined, badge: bids("hotels") || undefined, name: game.hotelGroup ? "Hotel group" : "Hotels", place: { kind: "hotels" } });
  if (seat) part("sports", "sports", { icon: "trophy", own: !!game.sportGroup || undefined, badge: bids("sports") || undefined, name: "Sports", place: { kind: "sports" } });
  // The airport lies outside the city. Yours wears your colour, and shows what you built.
  { const p = game.air?.airports[city], f = p ?? firstDay(city), w = p?.works, c = game.air && liveryOf(game.air).a, sale = game.air?.auction?.city === city, last = p?.history.at(-1);
    objects.push({ id: "site:airport", lot: "site.airport", model: "airport", accent: c, progress: w && built(w.weeksLeft, AIR_WORKS[w.what].weeks), look: [city, f.halls, f.runways, f.tower ? 1 : 0, p?.shops ? 1 : 0, f.train ? 1 : 0, p ? 1 : 0, w?.what ?? ""].join(".") });
    objects.push({ id: "site:air", lot: "site.air", model: "air", accent: seat && c ? c : "#7d8a99" });
    if (game.air) site("airport", { icon: sale ? "gavel" : "tower", own: !!p || undefined, badge: sale && auctionOpen(game) ? 1 : undefined, name: p ? "Your airport" : sale ? "Airport for sale" : "Airport", place: { kind: "airport", city }, ...(w ? { weeks: w.weeksLeft, note: weeksText(w.weeksLeft, "ready") } : p ? result(last?.profit) : {}) }); }
  // The power field outside the city: your panels, windmills and towers, and what is going up.
  { const a = game.energy, l = a ? plantsIn(a, city) : [], n = (k: PlantId, on: boolean) => l.filter((p) => p.kind === k && runs(game, p) === on).length, busy = l.filter((p) => !runs(game, p)).sort((x, y) => x.ready - y.ready), next = busy[0], w = l.reduce((x, p) => x + (p.last?.profit ?? 0), 0);
    objects.push({ id: "site:energy", lot: "site.energy", model: "energy", accent: l.length || (seat && a) ? "#2f7d6b" : undefined, progress: next && built(next.ready - game.week, PLANTS[next.kind].weeks + (next.late ?? 0)), look: [n("sun", true), n("wind", true), n("atom", true), n("sun", false), n("wind", false), n("atom", false), l.length || (seat && a) ? 1 : 0].join(".") });
    if (seat) part("energy", "energy", { icon: "bolt", own: !!a || undefined, badge: bids("energy") + (energyMoment(game) ? 1 : 0) + (a?.blocks.filter((b) => b.state === "look" || b.state === "found").length ?? 0) || undefined, name: "Energy", place: { kind: "energy" }, ...(next ? { weeks: next.ready - game.week, note: weeksText(next.ready - game.week, "ready") } : {}) });
    else if (l.length) site("energy", { icon: "bolt", own: true, name: "Your power", place: { kind: "plants", city }, ...(next ? { weeks: next.ready - game.week, note: weeksText(next.ready - game.week, "ready") } : result(w)) }); }
  // The field for big plans: sticks and strings in your own city, later a station or a spaceport. And an island in the sea.
  { const m = game.mega, rail = projectOf(game, "rail"), space = projectOf(game, "space"), isle = projectOf(game, "isle"), stop = MEGA.rail.places.indexOf(city), stage = (p: MegaProject, id: string) => { const q = p.parts.find((x) => x.id === id); return !q ? 0 : q.opened === undefined ? 1 : 2; };
    const legs = stop < 0 || !rail ? [] : MEGA.rail.parts.filter((_, i) => i === stop - 1 || i === stop).map((d) => rail.parts.find((q) => q.id === d.id)).filter((q) => !!q), here = space?.city === city ? space : undefined, sea = isle?.city === city ? isle : undefined, soon = (l: MegaPart[]) => l.filter((q) => q.opened === undefined).sort((a, b) => weeksLeft(a) - weeksLeft(b))[0];
    const next = legs.length ? soon(legs) : here && soon(here.parts), l = here?.space?.launch, up = l && l.week <= game.week, asks = m && megaMoment(game) ? 1 : 0, lead = next && { weeks: weeksLeft(next), note: next.paused || next.dry ? "work stopped" : weeksText(weeksLeft(next), "ready") };
    const look = legs.length ? ["rail", legs.some((q) => q.opened !== undefined) ? Math.max(1, openParts(rail).length) : 0, next ? 1 : 0].join(".") : here ? ["space", stage(here, "ground"), stage(here, "halls"), stage(here, "rocket"), stage(here, "big"), up ? (cargoOf(l).big ? 2 : 1) : 0].join(".") : seat && on("mega") ? "plan" : "", accent = "#7a4d8f";
    if (look) objects.push({ id: "site:mega", lot: "site.mega", model: "mega", accent: m ? accent : undefined, progress: next && built(weeksLeft(next), next.weeks), look });
    if (seat) part("mega", "mega", { icon: "crane", own: !!m || undefined, badge: bids("mega") + asks + ((projectOf(game, "space")?.space?.launch?.week ?? Infinity) <= game.week ? 1 : 0) || undefined, name: m ? "Big works" : "Big plans", place: { kind: "mega" }, ...lead });
    else if (legs.length) site("mega", { icon: "train", own: true, name: "Your railway", place: { kind: "mega", project: "rail", city }, ...(lead ?? result(rail!.last?.profit)) });
    else if (here) site("mega", { icon: "rocket", own: true, badge: up ? 1 : undefined, name: "Your spaceport", place: { kind: "mega", project: "space" }, ...(lead ?? result(here.last?.profit)) });
    if (sea) { const n = soon(sea.parts); objects.push({ id: "site:isle", lot: "site.isle", model: "isle", accent, progress: n && built(weeksLeft(n), n.weeks), look: [sea.style ?? "port", ...MEGA.isle.parts.map((d) => stage(sea, d.id))].join(".") }); site("isle", { icon: "island", own: true, name: "Your island", place: { kind: "mega", project: "isle" }, ...(n ? { weeks: weeksLeft(n), note: n.paused || n.dry ? "work stopped" : weeksText(weeksLeft(n), "ready") } : result(sea.last?.profit)) }); } }
  // The field for a factory: grass and a sign where you could build one, and a part more with every size.
  { const a = game.industry, f = factoryIn(game, city), w = f?.works, runs = !!f && factorySpeed(game, f) > 0, asks = (a?.offers.length ?? 0) + (industryMoment(game) ? 1 : 0);
    if (f || (seat && on("industry"))) objects.push({ id: "site:industry", lot: "site.industry", model: "industry", accent: a ? "#8a5a3c" : undefined, progress: w && built(w.weeksLeft, w.weeks), look: f ? [f.product, f.level, w ? 1 : 0, runs ? 1 : 0].join(".") : "plan" });
    const lead = w ? { weeks: w.weeksLeft, note: w.paused ? "work stopped" : weeksText(w.weeksLeft, "ready") } : f && !runs ? { note: "stands still" } : {};
    if (seat) part("industry", "industry", { icon: "factory", own: !!a || undefined, badge: bids("industry") + asks || undefined, name: "Factories", place: { kind: "industry" }, ...lead });
    else if (f) site("industry", { icon: "factory", own: true, name: `Your ${PRODUCTS[f.product].one.toLowerCase()}`, place: { kind: "factory", city }, ...lead }); }
  if (seat) part("air", "air", { icon: "plane", own: !!game.air || undefined, badge: bids("air") + (airMoment(game) ? 1 : 0) + (auctionOpen(game) ? 1 : 0) || undefined, name: game.air ? "Airline" : "Fly", place: { kind: "air" } });
  if (seat) part("stores", "stores", { icon: "cart", own: !!game.storeGroup || undefined, badge: bids("stores") + labels(game).filter((l) => l.ask).length + (storeMoment(game) ? 1 : 0) || undefined, name: "Stores", place: { kind: "stores" } });
  if (seat) part("ai", "ai", { icon: "ai", own: !!game.ai || undefined, badge: (game.ai ? game.ai.deals.filter((d) => d.status === "offer").length + (labMoment(game) ? 1 : 0) + (perksNow(game).free ? 1 : 0) : 0) + bids("ai") || undefined, name: game.ai ? "AI lab" : "AI", place: { kind: "ai" } });
  if (seat) part("law", "law", { icon: "law", badge: suitsToAnswer(game).length + casesToAnswer(game).length + politicsWaits(game) || undefined, name: game.politics ? "Law and governments" : "Law", place: { kind: "law" } });
  // The roastery stays where you built it. When the head office moved on, the second factory stands there.
  const roast = game.supply?.roastery, second = !!roast && roast.city !== city, has = !!roast && (!second || roast.size >= SECOND_FACTORY);
  if (seat || roast?.city === city) part("roastery", "roastery", { icon: "roastery", own: has || undefined, name: !roast ? "Roastery" : !second ? "Your roastery" : has ? "Your second factory" : roast.size === SECOND_FACTORY - 1 ? "Second factory to buy" : "Roastery", place: { kind: "office", dept: "supply" } });
  for (const m of monumentsIn(city)) if (on("property") || game.monuments?.owned[m.id]) pins.push({ key: `sight:${m.id}`, at: { landmark: m.id }, kind: "sight", icon: "monument", own: !!game.monuments?.owned[m.id] || undefined, name: m.name, place: { kind: "monument", id: m.id } });
  return { objects, pins };
}

/** Everything you own that has a spot of its own: marker key → city. New ones are celebrated on the map. */
export function ownPlaces(game: GameState): Map<string, CityId> {
  const out = new Map<string, CityId>();
  for (const s of Object.values(game.shops)) if (s.status !== "closed") out.set(s.id, s.city);
  for (const r of Object.values(game.restaurants ?? {})) if (r.status !== "closed") out.set(r.id, r.city);
  for (const b of Object.values(game.buildings ?? {})) if (b.status !== "sold" && b.status !== "premises") out.set(b.id, b.city);
  for (const h of Object.values(game.hotels ?? {})) if (h.status !== "closed") out.set(h.id, h.city);
  for (const id of Object.keys(game.monuments?.owned ?? {}) as LandmarkId[]) out.set(`sight:${id}`, MONUMENTS[id].city);
  return out;
}

/** A place a page is about, and the city it is in. */
export interface Spot { key: string; city: CityId; at: At }

/** Where on the map a page belongs: the map shows that spot above the page. Null = the page has no spot. */
export function spotOf(game: GameState, place: Place | null, viewCity: CityId): Spot | null {
  if (!place) return null;
  const lot = (id: string, p?: { city: CityId; lot?: string }) => (p?.lot ? { key: id, city: p.city, at: { lot: p.lot } } : null);
  const site = (s: SiteId, city: CityId = viewCity) => ({ key: `site:${s}`, city, at: { site: s } }), hq = game.hqCity ?? game.startCity;
  switch (place.kind) {
    case "shop": case "restyle": return lot(place.shopId, game.shops[place.shopId]);
    case "restaurant": return lot(place.restaurantId, game.restaurants?.[place.restaurantId]);
    case "hotel": return lot(place.hotelId, game.hotels?.[place.hotelId]);
    case "building": return lot(place.buildingId, game.buildings?.[place.buildingId]);
    case "lease": case "newRestaurant": return lot(place.listingId, game.listings.find((l) => l.id === place.listingId));
    case "buildingListing": return lot(place.listingId, game.property?.listings.find((l) => l.id === place.listingId));
    case "hotelListing": return lot(place.listingId, game.brokers?.hotels.find((l) => l.id === place.listingId));
    case "package": return site(game.brokers?.packages.find((p) => p.id === place.packId)?.kind === "hotels" ? "hotels" : "property", hq);
    case "plot": return lot(place.plotId, game.landPlots.find((l) => l.id === place.plotId));
    case "monument": return { key: `sight:${place.id}`, city: MONUMENTS[place.id].city, at: { landmark: place.id } };
    case "office": if (place.dept === "supply") return site("roastery", viewCity === hq ? hq : game.supply?.roastery?.city ?? hq);
    // falls through
    case "bank": case "exchange": case "hub": case "law": return site(place.kind);
    case "politics": return site("law", hq);
    // The whole world has no spot in town: its page shows a picture.
    case "world": return null;
    case "listed": return site("exchange");
    case "startup": return site("hub");
    case "agency": case "land": return site("property");
    case "funds": return site("fund", hq);
    case "dining": return site("dining", hq);
    case "property": return site("property", hq);
    case "hotels": return site("hotels", hq);
    case "stores": case "region": case "label": case "newLabel": return site("stores", hq);
    case "air": case "airRoute": case "newRoute": return site("air", hq);
    // Your own airport, and the one of the city you look at. The others show a picture.
    case "airport": return game.air?.airports[place.city] || place.city === viewCity ? site("airport", place.city) : null;
    case "energy": case "block": return site("energy", hq);
    case "plants": return site("energy", place.city);
    case "industry": return site("industry", hq);
    case "factory": return site("industry", place.city);
    // The railway has a station in every city on the line.
    case "mega": { const p = place.project && projectOf(game, place.project); return p && p.kind === "isle" ? site("isle", p.city) : p && p.kind === "space" ? site("mega", p.city) : site("mega", p && place.city ? place.city : hq); }
    case "sports": return place.at ? { key: `arena:${place.at.sport}`, city: place.at.city, at: { lot: stadiumOf(place.at.city, place.at.sport)! } } : site("sports", hq);
    case "club": { const c = game.clubs?.[place.clubId]; return lot(c?.since === undefined ? `arena:${c?.sport}` : c.id, c) ?? site("sports", hq); }
    case "chain": return lot(place.chainId, game.chains?.[place.chainId]?.since !== undefined ? game.chains[place.chainId] : undefined) ?? site("stores", hq);
    case "ai": return site("ai", hq);
    case "rivals": case "crown": return null;
  }
}
