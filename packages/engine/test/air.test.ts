import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, AIRLINES, AIRPORTS, USUAL_OIL, usualFuel, AIR_MIN_VALUE, AIR_WORKS, airHas, airMax, airWorks, PLANES, PLANE_IDS, airBosses, airGuests, airMoment, airUpstream, airValue, LEAST, airChoice, flyLess, waiting, worthLess, airportLast, airportWeek, airportYear, airportWorth, applyInstant, auctionOpen, bestPrice, fuelFix, fuelNow, groupMoney, isFlown, kmBetween, migrateState, morePlanes, newGame, newRouteAhead, nextBid, planePrice, planesOn, post, resolveWeek,
  faresX, routeAhead, routeBlocked, routeCost, routeIdea, routeIdeas, runAir, slotsFor, slotsUsed, worldRank, type CityId, type Decision, type GameState, airPlan, FULL, PLANE_PAYS, inboxItems, nameGoal, styleAhead, ticketNow, usualFare, type AirStyle,
} from "../src/index";

const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);
const act = (s: GameState, ...d: Decision[]) => applyInstant(s, d);
const ok = (s: GameState, ...d: Decision[]) => { const r = act(s, ...d); expect(r.warnings).toEqual([]); expect(sum(r.state)).toBe(0); return r.state; };
const no = (s: GameState, d: Decision) => { const r = act(s, d); expect(r.warnings.length).toBe(1); return r.warnings[0]!; };
/** A company with money, and an airline. */
function started(money = 5_000_000_000_00): GameState {
  const s = resolveWeek(newGame({ seed: 11, startCity: "madrid", playerName: "T", companyName: "Bean" }), []).state;
  post(s.entities[s.mainCompanyId]!, [["cash", money], ["equity_capital", -money]]);
  return ok(s, { type: "foundAir", name: "Test Air" });
}
const route = { type: "openRoute", a: "madrid", b: "new_york", plane: "merlin", n: 3, how: "lease" } as const;
const flying = (money?: number) => { const s = started(money); s.air!.free.new_york = s.air!.free.madrid = 400; return ok(s, route); };
/** Only the weeks of the airline. */
const only = (s: GameState, n: number, each?: (s: GameState) => void) => { s = structuredClone(s); for (let i = 0; i < n; i++) { runAir(s, () => {}); each?.(s); s.week++; } return s; };
const calm = (s: GameState) => { s.air!.nextAsk = 1e6; s.air!.nextSale = 1e6; return s; };

describe("an airline", () => {
  it("is for a big company, and starts without planes", () => {
    const s = resolveWeek(newGame({ seed: 11, startCity: "madrid", playerName: "T", companyName: "Bean" }), []).state;
    expect(AIR_MIN_VALUE).toBeGreaterThanOrEqual(1_000_000_000_00);
    expect(act(s, { type: "foundAir", name: "x" }).warnings.length).toBe(1);
    const t = started(); expect(t.air).toMatchObject({ planes: [], routes: [], airports: {} });
    expect(no(t, { type: "foundAir", name: "Again" })).toBeTruthy(); expect(worldRank(t.air!)).toBe(AIRLINES.length + 1);
  });
  it("knows how far the cities are, and which plane gets there", () => {
    expect(kmBetween("madrid", "madrid")).toBe(0); expect(Math.abs(kmBetween("london", "new_york") - 5_570)).toBeLessThan(80); expect(kmBetween("sydney", "london")).toBe(kmBetween("london", "sydney"));
    for (const a of Object.keys(AIRPORTS) as CityId[]) for (const b of Object.keys(AIRPORTS) as CityId[]) if (a !== b) expect(PLANE_IDS.some((p) => PLANES[p].range >= kmBetween(a, b)), `${a} ${b}`).toBe(true);
    const s = started(); expect(no(s, { ...route, plane: "swift" })).toMatch(/at most/); expect(no(s, { ...route, a: "paris", b: "osaka" })).toBeTruthy();
  });
  it("pays for planes, places and posters, and the price on the page is the price you pay", () => {
    const s = started(), t = { ...route, how: "new" as const }, cost = routeCost(s, t), before = groupMoney(s), r = ok(s, t);
    expect(before - groupMoney(r)).toBe(cost.total); expect(cost.planes.cost).toBe(3 * planePrice("merlin", "new"));
    expect(planesOn(r.air!, r.air!.routes[0]!.id).length).toBe(3); expect(r.air!.planes.every((p) => p.since > r.week)).toBe(true);
    expect(isFlown(r, "new_york", "madrid")).toBeTruthy(); expect(routeBlocked(r, t)).toBeTruthy();
    expect(slotsUsed(r.air!, "madrid")).toBeLessThanOrEqual(r.air!.slots.madrid!);
    // Nothing can be bought without money.
    expect(no(started(1_200_000_000_00), { ...route, plane: "condor", n: 8, how: "new" })).toMatch(/cost|room|take-off/i);
  });
  it("earns what the page promised once people know the route", () => {
    let s = calm(flying()); s = only(s, 60, (x) => { x.air!.fuel = 1; x.air!.mood = 0.62; });
    const r = s.air!.routes[0]!, got = r.history.slice(-10).reduce((a, h) => a + h.profit, 0) / 10, want = routeAhead(s, r).profit;
    expect(r.known).toBeGreaterThan(0.95); expect(Math.abs(got - want)).toBeLessThan(Math.abs(want) * 0.35 + 60_000_00); expect(sum(s)).toBe(0);
  });
  it("makes the seats emptier when the ticket is dearer, and has a best price in between", () => {
    const s = started(), t = { ...route, how: "new" as const }, at = (price: number) => newRouteAhead(s, { ...t, price }), best = bestPrice((p) => at(p));
    expect(at(1.6).full).toBeLessThan(at(1).full); expect(at(1).full).toBeLessThanOrEqual(at(0.7).full);
    for (const p of [0.6, 0.8, 1, 1.3, 1.7]) expect(at(best).profit).toBeGreaterThanOrEqual(at(p).profit);
  });
  it("asks more for comfort and less for low fares, and moves every ticket when you change", () => {
    const s = calm(flying()), dress = (style: AirStyle, name = 0.8): GameState => ({ ...s, air: { ...s.air!, style, name } }), r = s.air!.routes[0]!, usual = usualFare(kmBetween(r.a, r.b)) * faresX(s), at = (style: AirStyle, price = 1, name?: number) => routeAhead(dress(style, name), r, { price });
    expect(at("normal").fare).toBeCloseTo(usual); expect(at("budget").fare).toBeCloseTo(usual * 0.8); expect(at("luxury").fare).toBeCloseTo(usual * 1.6);
    expect(at("luxury").seats).toBeLessThan(at("normal").seats); expect(at("normal").seats).toBeLessThan(at("budget").seats);
    // A dear ticket scares fewer people away from comfort.
    const kept = (style: AirStyle) => at(style, 1.6).pax / at(style, 1.3).pax; expect(kept("luxury")).toBeGreaterThan(kept("normal"));
    // But it needs a name and a long way: with a bad one, or nearby, an ordinary airline earns more.
    const top = (style: AirStyle, name: number, b: CityId = "sydney") => { const t = { a: "madrid" as CityId, b, plane: b === "sydney" ? "heron" as const : "merlin" as const, n: 2, how: "new" as const }, x = dress(style, name); return newRouteAhead(x, { ...t, price: bestPrice((price) => newRouteAhead(x, { ...t, price })) }).profit; };
    expect(top("luxury", 0.85)).toBeGreaterThan(top("normal", 0.85)); expect(top("luxury", 0.45)).toBeLessThan(top("normal", 0.45)); expect(top("luxury", 0.85, "london")).toBeLessThan(top("normal", 0.85, "london"));
    // Your own price is a part above or under the usual one, so it moves along.
    let t = ok(s, { type: "setRoute", routeId: r.id, price: 1.1 }); t = ok(t, { type: "setAir", style: "luxury" }); expect(t.air!.routes[0]).toMatchObject({ price: 1.1, mine: true });
    t = only(t, 1); const now = ticketNow(t)!; expect(now.others).toBeCloseTo(usual * (faresX(t) / faresX(s))); expect(now.mine).toBeCloseTo(usual * (faresX(t) / faresX(s)) * 1.6 * 1.1); expect(ticketNow(started())).toBeNull();
  });
  it("has a boss who sets all tickets at once for another kind of airline", () => {
    let s = calm(flying()); s = ok(s, { type: "hireAirBoss", bossId: airBosses(s)[0]!.id }); s.air!.routes[0]!.price = 0.6;
    const t = ok(s, { type: "setAir", style: "luxury" }); const r = t.air!.routes[0]!; expect(r.mine).toBeUndefined();
    // Nobody knows the name yet, and still the ticket is dearer than elsewhere.
    expect(r.price).toBeGreaterThanOrEqual(0.8); expect(routeAhead(t, r).fare).toBeGreaterThan(usualFare(kmBetween(r.a, r.b)) * 1.25);
    expect(only(t, 60).air!.routes[0]!.price).toBeGreaterThanOrEqual(0.8);
  });
  it("says what another kind of airline would bring in the end, without touching the game", () => {
    const s = calm(flying()), was = structuredClone(s), all = (["budget", "normal", "luxury"] as const).map((x) => styleAhead(s, x)); expect(s).toEqual(was);
    expect(new Set(all).size).toBe(3); expect(nameGoal(s.air!, "luxury")).toBeGreaterThan(nameGoal(s.air!)); expect(nameGoal(s.air!)).toBeGreaterThan(nameGoal(s.air!, "budget"));
    const r = s.air!.routes[0]!, t = { ...s, air: { ...s.air!, name: nameGoal(s.air!) } }; expect(all[1]).toBe(routeAhead(t, r, { price: bestPrice((price) => routeAhead(t, r, { price })) }).profit);
    expect(styleAhead(started(), "luxury")).toBe(0);
  });
  it("loses money when fuel gets very dear, unless the price was fixed", () => {
    const s = calm(flying()), r = s.air!.routes[0]!, at = (fuel: number) => routeAhead({ ...s, air: { ...s.air!, fuel } }, r).profit;
    expect(at(1)).toBeGreaterThan(at(1.5)); expect(at(1.5)).toBeGreaterThan(at(2.4)); expect(at(2.4)).toBeLessThan(0);
    const f = ok(s, { type: "fixFuel" }), price = f.air!.fixed!.price; f.air!.fuel = 2.4; expect(fuelNow(f)).toBe(price); expect(no(f, { type: "fixFuel" })).toBeTruthy();
    // Whoever sells it looks ahead: cheap fuel is not sold for a year at the price of today.
    expect(fuelFix({ ...s, air: { ...s.air!, fuel: 0.6 } })).toBeGreaterThan(0.7); expect(fuelFix({ ...s, air: { ...s.air!, fuel: 1.6 } })).toBeLessThan(1.6);
    expect(only(f, 60).air!.fixed).toBeUndefined();
  });
  it("burns fuel at the price of oil, week after week, and plans with the usual one", () => {
    let s = calm(flying()); const r0 = s.air!.routes[0]!, cost = (x: GameState) => routeAhead(x, r0).fuel;
    for (let i = 0; i < 30; i++) { s = only(s, 1); expect(s.air!.fuel).toBe(s.oil!.price); }
    const at = (price: number) => cost({ ...s, air: { ...s.air!, fuel: price, fixed: undefined, ownFuel: undefined } });
    expect(at(USUAL_OIL * 0.7) / at(USUAL_OIL)).toBeCloseTo(0.7, 3);
    expect(cost(usualFuel(s))).toBeCloseTo(at(USUAL_OIL), -2);
  });
  it("carries nobody during a strike, and pays half wages", () => {
    const s = calm(flying()), a = only(s, 3), b = structuredClone(a); b.air!.strike = b.week + 3; const x = only(b, 1).air!.routes[0]!.last!, y = only(a, 1).air!.routes[0]!.last!;
    expect(y.pax).toBeGreaterThan(0); expect(x.pax).toBe(0); expect(x.sales).toBe(0); expect(Math.abs(x.crew - y.crew / 2)).toBeLessThan(y.crew * 0.05); expect(x.profit).toBeLessThan(0);
    expect(only(b, 5).air!.strike).toBeUndefined();
  });
  it("gives your own price back after a price war", () => {
    let s = calm(only(calm(flying()), 30, (x) => { x.air!.fuel = 0.8; })); const id = s.air!.routes[0]!.id;
    s = ok(s, { type: "setRoute", routeId: id, price: 1.1 }); s.air!.ask = { kind: "war", week: s.week, until: s.week + 4, id };
    expect(airMoment(s)!.options.length).toBe(3); s = ok(s, { type: "answerAir", pick: 0 }); expect(s.air!.routes[0]!.price).toBeLessThan(1);
    s = only(s, 12); expect(s.air!.routes[0]!.price).toBe(1.1); expect(s.air!.routes[0]!.war).toBeUndefined();
  });
  it("answers every question in every way with the books in balance", () => {
    const kinds = ["union", "fault", "snow", "baby", "places", "film", "video", "trader", "night", "sings", "suitcases", "tray", "pink", "asleep", "dog", "shirt", "ash", "lives_here"] as const, s = calm(only(calm(flying(20_000_000_000_00)), 6)), r = s.air!.routes[0]!;
    s.air!.fuel = 1.3; s.air!.mood = 0.4; s.air!.free.madrid = 0;
    const about: Record<string, string> = { union: "crew", fault: "merlin", snow: "madrid", baby: r.id, places: "madrid", film: "film", video: "video", trader: "fuel", night: "madrid", sings: "sings", suitcases: "madrid", tray: "tray", pink: "pink", asleep: "asleep", dog: r.id, shirt: "shirt", ash: "ash", lives_here: "madrid" };
    let seen = 0;
    for (const kind of kinds) for (const pick of [0, 1, 2]) {
      const t = structuredClone(s); if (kind === "night" || kind === "lives_here") t.air!.airports.madrid = { since: s.week, paid: 1, worn: 0, halls: 0, runways: 0, fee: "fair", history: [] };
      if (kind === "video") t.air!.routes[0]!.last!.full = 0.95;
      t.air!.ask = { kind, week: t.week, until: t.week + 4, id: about[kind] }; if (!airMoment(t)) continue;
      const x = act(t, { type: "answerAir", pick }); expect(sum(x.state), `${kind} ${pick}`).toBe(0); expect(x.state.air!.ask, `${kind} ${pick}`).toBeUndefined(); seen++;
    }
    expect(seen).toBeGreaterThanOrEqual(42);
  });
  it("adds, parks and sells planes, and gives rented ones back", () => {
    let s = started(); s.air!.free.new_york = 200; s = ok(s, route); const id = s.air!.routes[0]!.id;
    s = ok(s, { type: "setRoute", routeId: id, n: 5, how: "new" }); expect(planesOn(s.air!, id).length).toBe(5);
    s = ok(s, { type: "setRoute", routeId: id, n: 1 }); expect(planesOn(s.air!, id).length).toBe(1); expect(s.air!.planes.length).toBe(5);
    s = ok(s, { type: "closeRoute", routeId: id }); expect(s.air!.routes).toEqual([]); s = only(calm(s), 40);
    const before = groupMoney(s); s = ok(s, { type: "sellPlanes", plane: "merlin", how: "new", n: 2 }); expect(groupMoney(s)).toBeGreaterThan(before); expect(groupMoney(s) - before).toBeLessThan(2 * planePrice("merlin", "new"));
    s = ok(s, { type: "sellPlanes", plane: "merlin", how: "lease", n: 3 }); expect(s.air!.planes).toEqual([]);
  });
  it("has a boss who only buys planes from what the airline earns", () => {
    let s = calm(flying(20_000_000_000_00)); for (const c of ["dubai", "osaka", "london"] as const) { s.air!.free[c] = 400; const x = routeIdea(s, "madrid", c)!; s = ok(s, { type: "openRoute", a: "madrid", b: c, plane: x.plane, n: x.n, how: "new" }); }
    s = ok(s, { type: "hireAirBoss", bossId: airBosses(s)[0]!.id }); const start = s.air!.planes.length;
    s = only(s, 40, (x) => { x.air!.fuel = 0.8; }); expect(s.air!.planes.length).toBe(start); expect(s.air!.kitty).toBeUndefined();
    s = ok(s, { type: "setAir", grow: true }); const n = s.air!.planes.length, bought: number[] = [];
    let earned = 0; s = only(s, 156, (x) => { x.air!.fuel = 0.8; earned += Math.max(0, x.air!.history.at(-1)!.profit); bought.push(x.air!.planes.length); });
    const more = s.air!.planes.length - n; expect(more).toBeGreaterThan(0); expect(s.air!.planes.slice(n).reduce((x, p) => x + p.price, 0)).toBeLessThan(earned * 1.2); expect(sum(s)).toBe(0);
  });
  it("suggests routes you can afford and don't fly yet, the best first", () => {
    const s = flying(), list = routeIdeas(s, 800_000_000_00); expect(list.length).toBeGreaterThan(3);
    for (const x of list) { expect(x.cost).toBeLessThanOrEqual(800_000_000_00); expect(isFlown(s, x.a, x.b)).toBeFalsy(); expect(s.cities.includes(x.a) || s.cities.includes(x.b)).toBe(true); expect(slotsFor(s, x.a, x.b, x.n).full).toBeFalsy(); }
    for (let i = 1; i < list.length; i++) expect(list[i - 1]!.back).toBeGreaterThanOrEqual(list[i]!.back);
    expect(routeIdea(s, "madrid", "dubai")).toBeTruthy();
    // One more plane is only worth a word when it pays for itself, and as many as that go in one order.
    const r = s.air!.routes[0]!; for (const pays of [0.01, 0.05, PLANE_PAYS]) { const m = morePlanes(s, r, Infinity, pays); if (m) expect(m.back).toBeGreaterThanOrEqual(pays * 0.99); }
    expect(morePlanes(s, r, Infinity, 10)).toBeNull();
  });
});

describe("all routes in one go", () => {
  /** Four full routes from Madrid with one plane each, and planes that fly already. */
  const busy = (money = 20_000_000_000_00) => {
    let s = calm(flying(money));
    for (const c of ["dubai", "osaka", "london"] as const) { s.air!.free[c] = 400; s = ok(s, { type: "openRoute", a: "madrid", b: c, plane: routeIdea(s, "madrid", c)!.plane, n: 1, how: "new" }); }
    s.air!.free.madrid = s.air!.free.new_york = 400;
    return only(calm(s), 60, (x) => { x.air!.fuel = 1; x.air!.nextWish = 9_999; });
  };
  it("names the full routes where more planes pay, and orders them with one tap", () => {
    const s = busy(), p = airPlan(s); expect(p.planes.length).toBeGreaterThan(0);
    const good = p.planes.filter((x) => x.good), cost = good.reduce((c, x) => c + x.cost, 0); expect(good.length).toBeGreaterThan(0);
    for (const x of p.planes) { expect(x.route.last!.full).toBeGreaterThanOrEqual(FULL); expect(x.week).toBeGreaterThan(0); expect(x.good ? x.back : 1).toBeGreaterThanOrEqual(PLANE_PAYS * 0.99); }
    const r = ok(s, { type: "addPlanes", list: good.map((x) => ({ routeId: x.route.id, n: x.n })) }); expect(r.air!.planes.length - s.air!.planes.length).toBe(good.reduce((c, x) => c + x.n, 0)); expect(groupMoney(s) - groupMoney(r)).toBe(cost); expect(sum(r)).toBe(0);
    // Who waits for planes is not asked again for ones that hardly pay.
    const then = airPlan(r); expect(then.planes.every((x) => x.good || !good.some((y) => y.route.id === x.route.id))).toBe(true); expect(then.coming.length).toBeGreaterThan(0);
  });
  it("orders all of it or nothing", () => {
    const s = busy(), list = s.air!.routes.map((r) => ({ routeId: r.id, n: 3 })), poor = structuredClone(s); for (const e of Object.values(poor.entities)) if (e.ledger.cash > 0) post(e, [["cash", 50_000_000_00 - e.ledger.cash], ["equity_capital", e.ledger.cash - 50_000_000_00]]);
    const r = act(poor, { type: "addPlanes", list }); expect(r.warnings.length).toBe(1); expect(r.state.air!.planes.length).toBe(poor.air!.planes.length);
    s.air!.free.madrid = 0; s.air!.slots.madrid = slotsUsed(s.air!, "madrid"); const q = act(s, { type: "addPlanes", list }); expect(q.warnings[0]).toMatch(/room/); expect(q.state.air!.planes.length).toBe(s.air!.planes.length); no(s, { type: "addPlanes", list: [] });
    expect(airPlan(s).planes).toEqual([]); expect(airPlan(s).packed.length).toBeGreaterThan(0);
  });
  it("finds a ticket price of your own that is wrong, and leaves the others alone", () => {
    let s = busy(); expect(airPlan(s).tickets).toEqual([]); const id = s.air!.routes[0]!.id; s = ok(s, { type: "setRoute", routeId: id, price: 0.7 });
    const t = airPlan(s).tickets; expect(t.map((x) => x.route.id)).toEqual([id]); expect(t[0]!.price).toBeGreaterThan(0.7);
    const before = routeAhead(s, s.air!.routes[0]!).profit, r = ok(s, { type: "bestTickets", routes: [id] }); expect(routeAhead(r, r.air!.routes[0]!).profit - before).toBeCloseTo(t[0]!.week, -4); expect(r.air!.routes[0]!.mine).toBe(true); expect(airPlan(r).tickets).toEqual([]); expect(groupMoney(r)).toBe(groupMoney(s));
  });
  it("comes to your desk now and then, not every week, and goes once you did it", () => {
    let s = busy(); s.air!.nextWish = s.week; const seen: number[] = [];
    s = only(s, 60, (x) => { x.air!.fuel = 1; if (x.air!.wish?.week === x.week - 1) seen.push(x.week); }); expect(seen.length).toBeGreaterThanOrEqual(2); expect(seen.length).toBeLessThanOrEqual(7);
    s = busy(); s.air!.nextWish = s.week; s = only(s, 1); expect(s.air!.wish!.n).toBeGreaterThan(0); expect(inboxItems(s).some((x) => x.id.startsWith("planes:"))).toBe(true);
    s = ok(s, { type: "addPlanes", list: airPlan(s).planes.filter((x) => x.good).map((x) => ({ routeId: x.route.id, n: x.n })) }); expect(inboxItems(s).some((x) => x.id.startsWith("planes:"))).toBe(false);
  });
});

describe("airports", () => {
  const forSale = (money = 30_000_000_000_00) => { let s = calm(flying(money)); s.air!.nextSale = s.week; s = only(s, 1); const x = s.air!.auction!; expect(x.opens - s.week).toBeGreaterThan(5); s.week = x.opens; return s; };
  it("go to who bids the most, and the others stop at their own limit", () => {
    let s = forSale(); const x = auctionOpen(s)!, high = Math.max(...x.others.map((o) => o.limit)); expect(nextBid(x, 0)).toBe(x.start);
    for (let i = 0; i < 80 && s.air!.auction; i++) s = ok(s, { type: "bidAirport", step: 0 });
    const p = s.air!.airports[x.city]!; expect(p).toBeTruthy(); expect(p.paid).toBeLessThan(high * 1.12); expect(p.paid).toBeGreaterThan(x.start); expect(s.air!.auction).toBeUndefined();
  });
  it("are lost when you stop, or never come", () => {
    const s = forSale(), city = s.air!.auction!.city, left = ok(ok(s, { type: "bidAirport", step: 0 }), { type: "leaveAuction" }); expect(left.air!.airports[city]).toBeUndefined(); expect(left.air!.taken[city]).toBeTruthy(); expect(groupMoney(left)).toBe(groupMoney(s));
    const never = only(s, 5); expect(never.air!.auction).toBeUndefined(); expect(never.air!.taken[city]).toBeTruthy();
  });
  it("can't be bought with money you don't have", () => { const s = forSale(1_200_000_000_00); const r = act(s, { type: "bidAirport", step: 0 }); expect(r.warnings.length).toBe(1); expect(r.state.air!.auction!.log).toEqual([]); });
  it("earn every week, grow with halls, runways, a tower, a train and shops, and can be sold", () => {
    let s = forSale(); const city = s.air!.auction!.city; while (s.air!.auction) s = ok(s, { type: "bidAirport", step: 1 });
    const a = airportWeek(s, city); expect(a).toBeGreaterThan(0); expect(airportWorth(s, city)).toBeGreaterThan(a * 52 * 8); expect(airGuests(s, city)).toBeGreaterThan(1); expect(airGuests(s, "osaka")).toBe(1);
    const free = s.air!.free[city] ?? 0;
    for (const what of ["shops", "hall", "tower", "runway", "train"] as const) {
      const had = airHas(s.air!.airports[city]!, what); if (had >= airMax(city, what)) continue;
      const plan = airWorks(s, city).find((x) => x.what === what)!, cash = groupMoney(s); expect(plan.cost).toBeGreaterThan(0);
      s = ok(s, { type: "growAirport", city, what }); expect(cash - groupMoney(s)).toBe(plan.cost); expect(no(s, { type: "growAirport", city, what: "hall" })).toBeTruthy();
      s = calm(only(calm(s), AIR_WORKS[what].weeks)); expect(airHas(s.air!.airports[city]!, what), what).toBe(had + 1); expect(s.air!.airports[city]!.works).toBeUndefined(); expect(sum(s)).toBe(0);
    }
    expect(s.air!.free[city]!).toBeGreaterThan(free); expect(airportWeek(s, city)).toBeGreaterThan(a); expect(no(s, { type: "growAirport", city, what: "tower" })).toBeTruthy();
    const before = groupMoney(s); s = ok(s, { type: "sellAirport", city }); expect(groupMoney(s)).toBeGreaterThan(before); expect(s.air!.airports[city]).toBeUndefined();
  });
  it("feel it when nobody flies, and show the week as it was", () => {
    let s = forSale(); const city = s.air!.auction!.city; while (s.air!.auction) s = ok(s, { type: "bidAirport", step: 1 });
    expect(airportLast(s, city)).toBe(airportWeek(s, city)); s = only(calm(s), 1); const good = airportLast(s, city); expect(good).toBeGreaterThan(0);
    s.crises = { since: 0, dials: {}, next: 1e6, past: [], asked: [], now: { kind: "home", depth: 1, bite: 1.25, plan: "hold", extra: 0, week: s.week, end: s.week + 40 } } as unknown as NonNullable<GameState["crises"]>;
    const plan = airportWeek(s, city); s = only(s, 1); expect(airportLast(s, city)).toBeLessThan(0); expect(airportLast(s, city)).toBe(s.air!.airports[city]!.history.at(-1)!.profit);
    // Plans and prices count with an ordinary week.
    expect(airportWeek(s, city)).toBeCloseTo(plan, -6); expect(airportYear(s, city, {}, true).pax).toBeLessThan(airportYear(s, city).pax * 0.4);
  });
});

/** Bad times in which nearly nobody flies. */
const empty = (s: GameState, kind = "home", depth = 1) => { s = structuredClone(s); s.crises = { since: 0, dials: {}, next: 1e6, past: [], asked: [], now: { id: `${kind}:1`, kind, depth, bite: 1.25, plan: "hold", extra: 0, week: s.week, end: s.week + 40 } } as unknown as NonNullable<GameState["crises"]>; return s; };

describe("flying less in bad times", () => {
  const known = () => { const s = calm(flying()); s.air!.routes[0]!.known = 1; s.air!.mood = 0.7; return s; };
  it("loses less now, and you pay a part of it back later", () => {
    const s = known(); expect(no(s, { type: "setAir", fly: "less" })).toMatch(/as usual/);
    const bad = empty(s), x = airChoice(bad); expect(x.all).toBeLessThan(0); expect(x.less).toBeGreaterThan(x.all); expect(x.still).toBeGreaterThan(0); expect(worthLess(x)).toBe(true); expect(flyLess(bad)).toBe(false);
    const all = only(ok(bad, { type: "setAir", fly: "all" }), 20), less = only(ok(bad, { type: "setAir", fly: "less" }), 20), lost = (t: GameState) => t.air!.history.slice(-20).reduce((c, w) => c + w.profit, 0);
    expect(lost(less)).toBeGreaterThan(lost(all)); expect(sum(less)).toBe(0); expect(less.air!.routes[0]!.part).toBeGreaterThanOrEqual(LEAST); expect(less.air!.routes[0]!.part).toBeLessThan(1); expect(waiting(less).still).toBeGreaterThan(0); expect(waiting(all).still).toBe(0);
    expect(less.air!.routes[0]!.known).toBeLessThan(0.95); expect(all.air!.routes[0]!.known).toBeGreaterThan(0.99); expect(less.air!.mood).toBeLessThan(all.air!.mood);
    // When it is over the planes come back a few at a time, and you decide again the next time.
    const part = less.air!.routes[0]!.part!; for (const t of [less, all]) delete t.crises!.now;
    const one = only(less, 1); expect(one.air!.routes[0]!.part).toBeCloseTo(part + 0.25, 5); const back = only(less, 8); expect(back.air!.less).toBeUndefined(); expect(back.air!.fly).toBeUndefined(); expect(back.air!.routes[0]!.part).toBeUndefined();
    expect(only(all, 1).air!.fly).toBeUndefined(); expect(lost(only(less, 20))).toBeLessThan(lost(only(all, 20))); expect(only(less, 90).air!.routes[0]!.known).toBeGreaterThan(0.95);
  });
  it("is up to whoever runs the airline, unless you say so", () => {
    let s = known(); const b = airBosses(s)[0]!; s.air!.boss = { ...b, skill: 1, since: s.week }; s = empty(s); expect(flyLess(s)).toBe(false);
    s = only(s, 3); expect(s.air!.less).toBeDefined(); expect(flyLess(s)).toBe(true); s = only(ok(s, { type: "setAir", fly: "all" }), 5); expect(s.air!.routes[0]!.part).toBeUndefined();
    s = ok(s, { type: "setAir", fly: null }); expect(s.air!.fly).toBeUndefined(); expect(flyLess(only(s, 1))).toBe(true);
    // Without anybody it is a question for you.
    s.air!.boss = null; delete s.air!.less; expect(inboxItems(s).some((i) => i.id.startsWith("empty:"))).toBe(true); s = ok(s, { type: "setAir", fly: "all" }); expect(inboxItems(s).some((i) => i.id.startsWith("empty:"))).toBe(false);
  });
  it("leaves the planes in the air when they still pay for themselves, and buys no new ones while others wait", () => {
    expect(worthLess(airChoice(empty(known(), "ai")))).toBe(false); expect(flyLess(empty(known(), "ai"))).toBe(false);
    const s = only(ok(empty(known()), { type: "setAir", fly: "less" }), 1); s.air!.routes[0]!.last!.full = 0.99; expect(airPlan(s).planes).toEqual([]);
  });
});

describe("the airline in the group", () => {
  it("keeps the books in balance for a year, is worth something, and is sold as a whole", () => {
    let s = flying(8_000_000_000_00); for (let i = 0; i < 30; i++) { s = resolveWeek(s, []).state; expect(sum(s)).toBe(0); }
    expect(airValue(s)).toBeGreaterThan(0); expect(airUpstream(s)).toBeGreaterThanOrEqual(0); expect(migrateState(structuredClone(s)).air).toEqual(s.air);
    s.bids = [{ id: "bid-x", kind: "air", buyer: "Test", icon: "plane", price: 900_000_000_00, expires: s.week + 3, reason: "" } as unknown as NonNullable<GameState["bids"]>[number]];
    const r = act(s, { type: "answerBid", bidId: "bid-x", accept: true }); expect(r.warnings).toEqual([]); expect(r.state.air).toBeUndefined(); expect(sum(r.state)).toBe(0);
    expect(sum(resolveWeek(r.state, []).state)).toBe(0);
  });
});
