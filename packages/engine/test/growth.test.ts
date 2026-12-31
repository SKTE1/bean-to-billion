import { describe, expect, it } from "vitest";
import { GROWTH_FIND, GROWTH_PACES, growthFee, closeness, emptyQuarters, placesIn, leastGain, HURDLE_WEEKS, ACCOUNTS, GOALS, GROWTH_TIERS, MANY_PLACES, applyInstant, bestRefit, maxSeats, profitWith, refitCost, tickGrowth, growthMissChance, type GrowthTier, currentChapter, forecastShop, migrateState, groupMoney, growthReach, growthWeeklyCost, valuation, inboxItems, newGame, resolveWeek, type GameState } from "../src";
import { play } from "./helpers";

const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);

/** Enough saved to find a good advisor: from the first $60K that is no longer possible. */
const saved = (s: GameState): GameState => { const l = s.entities[s.mainCompanyId]!.ledger; l.cash += 100_000_00; l.equity_capital -= 100_000_00; return s; };

describe("growth officer", () => {
  it("is hired for a signing fee, paid weekly, and proposes cafés", () => {
    let s = newGame({ seed: 7, startCity: "lisbon", playerName: "T", companyName: "T" });
    const cash = s.entities.co1!.ledger.cash;
    s = applyInstant(s, [{ type: "hireGrowthOfficer", tier: "senior" }]).state;
    expect(s.growthOfficer?.tier).toBe("senior");
    expect(s.entities.co1!.ledger.cash).toBe(cash - growthWeeklyCost(s, "senior") * GROWTH_FIND);
    // A plan goes away when someone else takes the place, so stop at the first one.
    for (let i = 0; i < 12 && !s.proposals.length; i++) s = resolveWeek(s, []).state;
    expect(s.proposals.length).toBeGreaterThan(0);
    const p = s.proposals[0]!;
    expect(p.estWeeklyProfit).toBeGreaterThan(0);
    expect(s.listings.some((l) => l.id === p.listingId) || p.kind !== "cafe").toBe(true);
    expect(sum(s)).toBe(0);
  });

  it("approving a proposal signs the lease right away", () => {
    let s = newGame({ seed: 7, startCity: "lisbon", playerName: "T", companyName: "T" });
    saved(s); s = applyInstant(s, [{ type: "hireGrowthOfficer", tier: "partner" }]).state;
    s = resolveWeek(s, []).state;
    s = resolveWeek(s, []).state;
    const p = s.proposals[0]!;
    const r = applyInstant(s, [{ type: "approveProposal", proposalId: p.id }]);
    expect(Object.keys(r.state.shops).length).toBe(1);
    expect(r.state.proposals.some((x) => x.id === p.id)).toBe(false);
    expect(r.state.entities.co1!.ledger.cash).toBe(s.entities.co1!.ledger.cash - p.upfront);
  });

  it("junior advisors misjudge sites more than partners", () => {
    const errs = { junior: [] as number[], partner: [] as number[] };
    for (const tier of ["junior", "partner"] as const) {
      for (let seed = 1; seed <= 6; seed++) {
        let s = saved(newGame({ seed, startCity: "madrid", playerName: "T", companyName: "T" }));
        s = applyInstant(s, [{ type: "hireGrowthOfficer", tier }]).state;
        for (let i = 0; i < 5 && s.proposals.length === 0; i++) s = resolveWeek(s, []).state;
        const p = s.proposals[0];
        if (!p) continue;
        const l = s.listings.find((x) => x.id === p.listingId)!;
        const truth = forecastShop(s, l, p.fitout, 52).steadyProfit;
        errs[tier].push(Math.abs(p.estWeeklyProfit - truth));
      }
    }
    const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
    expect(errs.partner.length).toBeGreaterThan(3);
    expect(avg(errs.junior)).toBeGreaterThan(avg(errs.partner));
  });
});

describe("growth officer across the group", () => {
  const rich = () => {
    let s = newGame({ seed: 11, startCity: "lisbon", playerName: "T", companyName: "T" });
    const co = s.entities[s.mainCompanyId]!;
    co.ledger.cash += 60_000_000_00; co.ledger.equity_capital -= 60_000_000_00;
    s = applyInstant(s, [
      { type: "foundProperty", name: "P", capital: 25_000_000_00 },
      { type: "foundHotels", name: "H", capital: 25_000_000_00 },
    ]).state;
    // Almost all the money now sits in the subsidiaries.
    const main = s.entities[s.mainCompanyId]!;
    main.ledger.equity_capital += main.ledger.cash - 20_000_00; main.ledger.cash = 20_000_00;
    return s;
  };

  it("only brings plans that pay back soon, however much money there is, and the group pays for them", () => {
    let s = rich();
    s = applyInstant(s, [{ type: "hireGrowthOfficer", tier: "partner" }]).state;
    const kinds = new Set<string>();
    let forSale = 0;
    for (let i = 0; i < 16; i++) {
      s = resolveWeek(s, []).state;
      forSale += s.property!.listings.length;
      for (const p of s.proposals) if (p.kind !== "found") {
        kinds.add(p.kind ?? "cafe");
        expect(p.upfront / p.estWeeklyProfit, p.title).toBeLessThanOrEqual(HURDLE_WEEKS[p.kind ?? "cafe"]);
        if (p.kind !== "city") expect(p.estWeeklyProfit).toBeGreaterThanOrEqual(leastGain(valuation(s).equity) * 0.8);
      }
      s.proposals = s.proposals.filter((p) => p.kind !== "found");
      const p = s.proposals.find((x) => x.upfront > s.entities[s.mainCompanyId]!.ledger.cash && x.kind === "cafe");
      if (p) {
        const r = applyInstant(s, [{ type: "approveProposal", proposalId: p.id }]);
        expect(r.warnings).toEqual([]);
        expect(r.state.proposals.some((x) => x.id === p.id)).toBe(false);
        expect(sum(r.state)).toBe(sum(s));
        s = r.state;
      }
    }
    // Buildings are for sale and the money is there, but at the usual prices they take ten years and more.
    expect(forSale).toBeGreaterThan(0);
    expect(kinds.has("cafe")).toBe(true);
    expect(kinds.has("building") || kinds.has("hotel")).toBe(false);
  });

  it("clears plans of an older version that take far too long", () => {
    const s = rich(), plan = (id: string, upfront: number, week: number) => ({ id, week: s.week, kind: "building" as const, listingId: "", city: s.startCity, fitout: { machine: 2 as const, decor: 1 as const, seats: 10, beanTier: "specialty" as const }, upfront, estWeeklyProfit: week, estVisitsPerDay: 0, estPaybackWeeks: 99, confidence: "high" as const, note: "" });
    s.proposals = [plan("slow", 1_139_524_00, 2_000_00), plan("fast", 400_000_00, 4_000_00)];
    expect(migrateState(structuredClone(s)).proposals.map((p) => p.id)).toEqual(["fast"]);
  });

  /** The same group, but with almost no money left. */
  const poor = () => {
    let s = rich();
    s.entities[s.mainCompanyId]!.ledger.cash += 480_000_00; s.entities[s.mainCompanyId]!.ledger.equity_capital -= 480_000_00;
    s = applyInstant(s, [{ type: "hireGrowthOfficer", tier: "partner" }, { type: "openShop", listingId: s.listings[0]!.id, name: "One", fitout: { machine: 2, decor: 1, seats: 10, beanTier: "specialty" } }]).state;
    for (let i = 0; i < 30 && !s.property!.listings.length; i++) s = resolveWeek(s, []).state;
    for (const e of Object.values(s.entities)) { const over = e.ledger.cash - 150_000_00; if (over > 0) { e.ledger.cash -= over; e.ledger.equity_capital += over; } }
    s.proposals = [];
    return s;
  };

  it("only proposes what the group can pay from its cash", () => {
    let s = poor(), seen = 0, forSale = 0;
    for (let i = 0; i < 20; i++) {
      s = resolveWeek(s, []).state;
      forSale += s.property!.listings.length;
      for (const p of s.proposals.filter((x) => x.week === s.week || x.week === s.week - 1)) {
        seen++;
        expect(p.upfront).toBeLessThanOrEqual(groupMoney(s) * 1.2);
      }
      expect(s.proposals.some((p) => p.kind === "building" || p.kind === "hotel")).toBe(false);
      s.proposals = [];
    }
    expect(seen).toBeGreaterThan(0);
    expect(forSale).toBeGreaterThan(0);
  });

  it("looks at the cash, not at what the group is worth or could borrow", () => {
    let s = rich();
    s = applyInstant(s, [{ type: "hireGrowthOfficer", tier: "partner" }]).state;
    for (let i = 0; i < 30 && !s.property!.listings.length; i++) s = resolveWeek(s, []).state;
    // Very valuable, a bank that would lend a lot, but the money is all tied up.
    for (const e of Object.values(s.entities)) if (e.kind === "company" && e.ledger.cash > 0) { const over = e.ledger.cash - 300_000_00; if (over > 0) { e.ledger.cash -= over; e.ledger.fixed_assets += over; } }
    expect(valuation(s).equity).toBeGreaterThan(groupMoney(s) * 5);
    expect(growthReach(s)).toBeLessThanOrEqual(groupMoney(s));
    const plan = (id: string, upfront: number) => ({ id, week: s.week, kind: "found" as const, sector: "ai" as const, listingId: "", city: s.startCity, fitout: { machine: 2 as const, decor: 1 as const, seats: 10, beanTier: "specialty" as const }, upfront, estWeeklyProfit: 0, estVisitsPerDay: 0, estPaybackWeeks: null, confidence: "medium" as const, note: "" });
    s.proposals = [plan("small", 100_000_00), plan("big", groupMoney(s) * 3)];
    // Opening a saved game already clears the table.
    expect(migrateState(structuredClone(s)).proposals.map((p) => p.id)).toEqual(["small"]);
  });

  it("takes back a plan that is far too big", () => {
    let s = poor();
    const l = s.property!.listings[0]!, big = growthReach(s) * 4;
    s.proposals = [{ id: "propX", week: s.week, kind: "building", listingId: "", buildingListingId: l.id, city: l.city, fitout: { machine: 2, decor: 1, seats: 10, beanTier: "specialty" }, upfront: big, estWeeklyProfit: 1000_00, estVisitsPerDay: 0, estPaybackWeeks: 900, confidence: "medium", note: "", title: "Buy the tower" }];
    const r = resolveWeek(s, []);
    s = r.state;
    expect(s.proposals.some((p) => p.id === "propX")).toBe(false);
    expect(r.report.news.some((n) => n.text.includes("takes back a plan that is too big for now: Buy the tower"))).toBe(true);
  });

  it("remembers a no for a year", () => {
    let s = rich();
    s = applyInstant(s, [{ type: "hireGrowthOfficer", tier: "partner" }]).state;
    for (let i = 0; i < 12 && !s.proposals.some((p) => p.kind === "cafe"); i++) s = resolveWeek(s, []).state;
    const p = s.proposals.find((x) => x.kind === "cafe")!;
    s = applyInstant(s, [{ type: "dismissProposal", proposalId: p.id }]).state;
    expect(s.proposals).not.toContainEqual(p);
    expect(s.growthOfficer!.refused![p.listingId]).toBe(s.week);
    // As long as that place is for rent, it does not come back.
    s.listings.find((l) => l.id === p.listingId)!.weeksLeft = 40;
    for (let i = 0; i < 12; i++) { s = resolveWeek(s, []).state; expect(s.proposals.some((x) => x.listingId === p.listingId || x.places?.some((y) => y.listingId === p.listingId))).toBe(false); }
  });

  it("brings a group worth billions several places in one plan, and nothing it would not notice", () => {
    let s = rich();
    const co = s.entities[s.mainCompanyId]!;
    co.ledger.cash += 2_500_000_000_00; co.ledger.equity_capital -= 2_500_000_000_00;
    // Five cafés, so that a restaurant company may start.
    s = applyInstant(s, s.listings.slice(0, 5).map((l) => ({ type: "openShop" as const, listingId: l.id, name: "C", fitout: { machine: 2 as const, decor: 1 as const, seats: 10, beanTier: "specialty" as const } }))).state;
    for (let i = 0; i < 6; i++) s = resolveWeek(s, []).state;
    s = applyInstant(s, [{ type: "foundDining", name: "D" } as never, { type: "hireGrowthOfficer", tier: "partner" }, ...(["madrid", "paris", "london", "osaka", "dubai", "sydney", "brussels", "new_york"] as const).map((city) => ({ type: "enterCity" as const, city }))]).state;
    expect(s.dining).toBeTruthy();
    let many = null as null | GameState["proposals"][number];
    for (let i = 0; i < 26 && !many; i++) {
      s = resolveWeek(s, []).state;
      for (const p of s.proposals) if (p.kind !== "found" && p.kind !== "city") expect(p.estWeeklyProfit, p.title).toBeGreaterThanOrEqual(leastGain(valuation(s).equity, p.upfront / p.estWeeklyProfit) / 2);
      many = s.proposals.find((p) => p.places) ?? null;
    }
    expect(many!.places!.length).toBeGreaterThan(2);
    expect(many!.places!.reduce((a, x) => a + x.upfront, 0)).toBe(many!.upfront);
    const there = (g: GameState) => Object.keys(g.restaurants ?? {}).length + Object.keys(g.shops).length, r = applyInstant(s, [{ type: "approveProposal", proposalId: many!.id }]);
    expect(r.warnings).toEqual([]);
    expect(there(r.state) - there(s)).toBe(many!.places!.length);
    expect(sum(r.state)).toBe(0);
    // A place that somebody else took drops out, the rest of the plan stays.
    const one = structuredClone(s), gone = many!.places![0]!;
    one.listings = one.listings.filter((l) => l.id !== gone.listingId);
    const left = applyInstant(one, [{ type: "approveProposal", proposalId: many!.id }]).state;
    expect(there(left) - there(one)).toBe(many!.places!.length - 1);
  });

  it("brings a large group a whole new quarter in one plan", () => {
    let s = rich();
    const co = s.entities[s.mainCompanyId]!;
    co.ledger.cash += 2_500_000_000_00; co.ledger.equity_capital -= 2_500_000_000_00;
    s = applyInstant(s, s.listings.slice(0, 5).map((l) => ({ type: "openShop" as const, listingId: l.id, name: "C", fitout: { machine: 2 as const, decor: 1 as const, seats: 10, beanTier: "specialty" as const } }))).state;
    for (let i = 0; i < 6; i++) s = resolveWeek(s, []).state;
    s = applyInstant(s, [{ type: "foundDining", name: "D" } as never, { type: "hireGrowthOfficer", tier: "partner" }, ...(["madrid", "paris", "london", "osaka", "dubai", "sydney", "brussels", "new_york"] as const).map((city) => ({ type: "enterCity" as const, city }))]).state;
    let plan = null as null | GameState["proposals"][number];
    for (let i = 0; i < 40 && !plan; i++) { s.proposals = []; s = resolveWeek(s, []).state; plan = s.proposals.find((p) => p.kind === "quarter") ?? null; }
    const there = (g: GameState) => [g.shops, g.restaurants, g.hotels, g.buildings].reduce((a, l) => a + Object.values((l ?? {}) as Record<string, { districtId: string }>).filter((x) => x.districtId === plan!.districtId).length, 0);
    expect(s.districts[plan!.districtId!]!.city).toBe(plan!.city); expect(plan!.places!.length).toBeGreaterThan(2); expect(plan!.places!.reduce((a, x) => a + x.upfront, 0)).toBe(plan!.upfront); expect(plan!.upfront / plan!.estWeeklyProfit).toBeLessThanOrEqual(HURDLE_WEEKS.quarter);
    // Two of a kind stand well apart: they would take each other's guests.
    for (const kind of ["fitout", "restaurant"] as const) { const l = plan!.places!.filter((x) => x[kind]).map((x) => s.listings.find((y) => y.id === x.listingId)!); for (const a of l) for (const b of l) if (a !== b) expect(closeness(a, b)).toBeLessThanOrEqual(0.6); }
    const r = applyInstant(s, [{ type: "approveProposal", proposalId: plan!.id }]); expect(r.warnings).toEqual([]); expect(there(r.state) - there(s)).toBe(plan!.places!.length); expect(sum(r.state)).toBe(0);
    // A no counts for the whole quarter.
    expect(applyInstant(s, [{ type: "dismissProposal", proposalId: plan!.id }]).state.growthOfficer!.refused![`quarter:${plan!.districtId}`]).toBe(s.week);
  }, 60_000);

  it("makes a plan for the quarter you point at, or fills the emptiest ones by itself", () => {
    let s = rich();
    const co = s.entities[s.mainCompanyId]!;
    co.ledger.cash += 2_500_000_000_00; co.ledger.equity_capital -= 2_500_000_000_00;
    expect(applyInstant(s, [{ type: "askQuarter", districtId: "lisbon:suburb" }]).warnings).toEqual(["Hire a growth advisor first."]);
    s = applyInstant(s, [{ type: "foundDining", name: "D" } as never, { type: "hireGrowthOfficer", tier: "partner" }, ...(["madrid", "dubai"] as const).map((city) => ({ type: "enterCity" as const, city }))]).state;
    expect(applyInstant(s, [{ type: "askQuarter", districtId: "paris:suburb" }]).warnings).toEqual(["You are not in this city yet."]);
    const asks = emptyQuarters(s).map((q) => ({ q, r: applyInstant({ ...s, proposals: [] }, [{ type: "askQuarter", districtId: q.id }]) })), yes = asks.filter((x) => !x.r.warnings.length);
    expect(yes.length).toBeGreaterThan(3);
    for (const { q, r } of yes) { const p = r.state.proposals.at(-1)!; expect(p.kind).toBe("quarter"); expect(p.districtId).toBe(q.id); expect(p.upfront / p.estWeeklyProfit).toBeLessThan(HURDLE_WEEKS.quarter * 1.7); expect(applyInstant(r.state, [{ type: "askQuarter", districtId: q.id }]).warnings).toHaveLength(1);
      const done = applyInstant(r.state, [{ type: "approveProposal", proposalId: p.id }]); expect(done.warnings).toEqual([]); expect(placesIn(done.state, q.id)).toBe(q.have + p.places!.length); expect(sum(done.state)).toBe(0); }
    // As an order: week after week, without asking again.
    s = applyInstant(s, [{ type: "fillQuarters", on: true }]).state; let plans = 0;
    for (let i = 0; i < 12; i++) { s = resolveWeek(s, []).state; plans += s.proposals.filter((p) => p.kind === "quarter").length; s.proposals = []; }
    expect(plans).toBeGreaterThan(5);
  }, 60_000);

  it("drops a proposal whose unit was leased by someone else", () => {
    let s = newGame({ seed: 7, startCity: "lisbon", playerName: "T", companyName: "T" });
    saved(s); s = applyInstant(s, [{ type: "hireGrowthOfficer", tier: "partner" }]).state;
    s = resolveWeek(s, []).state; s = resolveWeek(s, []).state;
    const p = s.proposals[0]!;
    s.listings = s.listings.filter((l) => l.id !== p.listingId);
    const r = applyInstant(s, [{ type: "approveProposal", proposalId: p.id }]);
    expect(r.state.proposals.some((x) => x.id === p.id)).toBe(false);
    expect(Object.keys(r.state.shops).length).toBe(0);
  });

  it("is badly wrong now and then — less often at a higher level and with experience", () => {
    const s = newGame({ seed: 3, startCity: "lisbon", playerName: "T", companyName: "T" });
    const at = (tier: GrowthTier, weeks: number) => growthMissChance({ ...s, week: 100 + weeks, growthOfficer: { id: "g", name: "G", tier, hiredWeek: 100, nextProposalWeek: 0 } as GameState["growthOfficer"] });
    expect(at("junior", 0)).toBeGreaterThan(at("senior", 0));
    expect(at("senior", 0)).toBeGreaterThan(at("partner", 0));
    expect(at("partner", 0)).toBeGreaterThan(0);
    expect(at("senior", 104)).toBeLessThan(at("senior", 0));
  });
});

describe("talent market", () => {
  it("rivals try to poach good managers; you can match", () => {
    const { state } = play(10);
    const s: GameState = structuredClone(state);
    const shop = Object.values(s.shops)[0]!;
    shop.manager = { id: "m", name: "Ana Star", skill: 0.95, hourlyWage: 100, weeksEmployed: 30, star: true };
    let st = s;
    for (let i = 0; i < 300 && st.poachOffers.length === 0; i++) {
      st = resolveWeek(st, []).state;
      const m = Object.values(st.shops)[0]!.manager;
      if (!m) { Object.values(st.shops)[0]!.manager = { id: "m", name: "Ana Star", skill: 0.95, hourlyWage: 100, weeksEmployed: 30, star: true }; }
    }
    expect(st.poachOffers.length).toBe(1);
    const o = st.poachOffers[0]!;
    expect(inboxItems(st).some((i) => i.poachOfferId === o.id && i.priority === "urgent")).toBe(true);
    const wage = st.shops[o.shopId]!.manager!.hourlyWage;
    const r = applyInstant(st, [{ type: "answerPoach", offerId: o.id, match: true }]).state;
    expect(r.shops[o.shopId]!.manager!.hourlyWage).toBeGreaterThanOrEqual(Math.round(wage * (1 + o.raise)));
    expect(r.poachOffers.length).toBe(0);
  });
});

describe("better cafés", () => {
  /** A company with a simple café and money, and nothing else on the market. */
  const base = () => {
    const s = structuredClone(play(40).state), co = s.entities[s.mainCompanyId]!, shop = Object.values(s.shops).find((x) => x.status === "open")!;
    shop.decor = 0; shop.machine = 1; shop.seats = 8;
    s.listings = []; s.proposals = [];
    co.ledger.cash += 2_000_000_00; co.ledger.equity_capital -= 2_000_000_00;
    return { s: applyInstant(s, [{ type: "hireGrowthOfficer", tier: "partner" }]).state, id: shop.id };
  };

  it("the advisor proposes upgrades that pay, and approving does all the work", () => {
    const { s, id } = base();
    s.week = s.growthOfficer!.nextProposalWeek;
    s.growthOfficer!.recent = ["found"];
    for (let i = 0; i < 6 && !s.proposals.some((p) => p.kind === "upgrade"); i++) { s.week++; s.proposals = []; tickGrowth(s, () => {}); }
    const p = s.proposals.find((x) => x.kind === "upgrade")!, u = p.upgrades!.find((x) => x.shopId === id)!;
    expect(u.gain).toBeGreaterThan(0);
    expect(p.upfront).toBe(p.upgrades!.reduce((a, x) => a + x.cost, 0));
    expect(profitWith(s, s.shops[id]!, u)).toBeGreaterThan(profitWith(s, s.shops[id]!, {}));
    const r = applyInstant(s, [{ type: "approveProposal", proposalId: p.id }]);
    expect(r.warnings).toEqual([]);
    const x = r.state.shops[id]!;
    expect([x.machine, x.decor, x.seats]).toEqual([u.machine ?? 1, u.decor ?? 0, u.seats ?? 8]);
    expect(r.state.entities.co1!.ledger.cash).toBe(s.entities.co1!.ledger.cash - p.upfront);
    expect(r.state.proposals).toHaveLength(0);
    expect(sum(r.state)).toBe(0);
    // Changed by hand meanwhile: the old plan is off the table.
    const own = applyInstant(s, [{ type: "refitShop", shopId: id, seats: 9 }, { type: "approveProposal", proposalId: p.id }]);
    expect(own.state.shops[id]!.seats).toBe(9);
    if (p.upgrades!.length === 1) expect(own.warnings).toHaveLength(1);
  });

  it("works cost what they should, need room, and halve the guests for a week", () => {
    const { s, id } = base(), shop = s.shops[id]!, max = maxSeats(shop.sizeM2);
    expect(refitCost(shop, { decor: 0, seats: 8, machine: 1 })).toBe(0);
    expect(refitCost(shop, { decor: 3 })).toBeGreaterThan(refitCost(shop, { decor: 1 }));
    expect(applyInstant(s, [{ type: "refitShop", shopId: id, seats: max + 1 }]).warnings).toHaveLength(1);
    const r = applyInstant(s, [{ type: "refitShop", shopId: id, decor: 2 }, { type: "refitShop", shopId: id, seats: max }]);
    expect(r.warnings).toHaveLength(1);
    expect(r.state.modifiers.filter((m) => m.shopId === id && m.value === 0.5)).toHaveLength(1);
    expect(applyInstant(r.state, [{ type: "refitShop", shopId: id, decor: 1 }]).warnings).toHaveLength(1);
  });

  it("leaves a café alone that has everything, and never goes over the budget", () => {
    const { s, id } = base(), shop = s.shops[id]!;
    expect(bestRefit(s, shop, 78, 100_00)).toBeNull();
    Object.assign(shop, { decor: 3, machine: 6, seats: maxSeats(shop.sizeM2) });
    const u = bestRefit(s, shop, 78);
    expect(u?.decor).toBeUndefined(); expect(u?.seats).toBeUndefined();
  });
});

describe("goals", () => {
  it("are reached in order of play and move you to chapter 2", () => {
    const fresh = newGame({ seed: 7, startCity: "lisbon", playerName: "T", companyName: "T" });
    expect(currentChapter(fresh)).toBe(1);
    const { state, reports } = play(80);
    expect(state.goals.first_cafe).toBeDefined();
    expect(state.goals.first_profit).toBeDefined();
    expect(state.goals.first_profit!).toBeGreaterThan(state.goals.first_cafe!);
    expect(reports.flatMap((r) => r.news).some((n) => n.text.startsWith("🏆 Goal reached"))).toBe(true);
    expect(GOALS.length).toBeGreaterThanOrEqual(10);
  });
});

describe("CEO inbox", () => {
  it("puts urgent items first and links them somewhere", () => {
    const { state } = play(10);
    const s: GameState = structuredClone(state);
    s.entities.co1!.ledger.cash = -100; // just for the inbox view
    const items = inboxItems(s);
    expect(items[0]!.priority).toBe("urgent");
    expect(items[0]!.link).toEqual({ kind: "bank" });
  });
});

describe("how many plans you ask for", () => {
  it("costs more for more plans, starts within reach, and keeps your advisor when you change it", () => {
    let s = saved(newGame({ seed: 7, startCity: "lisbon", playerName: "T", companyName: "T" }));
    const pay = ([1, 2, 3, 4] as const).map((n) => growthWeeklyCost(s, "junior", n));
    for (let i = 1; i < 4; i++) { expect(pay[i]!).toBeGreaterThan(pay[i - 1]!); expect(pay[i]! / (i + 1)).toBeLessThan(pay[i - 1]! / i); }
    for (const n of [1, 2, 3, 4] as const) { expect(growthWeeklyCost(s, "senior", n)).toBeGreaterThan(growthWeeklyCost(s, "junior", n)); expect(growthWeeklyCost(s, "partner", n)).toBeGreaterThan(growthWeeklyCost(s, "senior", n)); }
    const cash = () => s.entities.co1!.ledger.cash; let had = cash();
    s = applyInstant(s, [{ type: "hireGrowthOfficer", tier: "junior", pace: 1 }]).state; expect(had - cash()).toBe(pay[0]! * GROWTH_FIND);
    const id = s.growthOfficer!.id, up = growthFee(s, "junior", 3); had = cash(); expect(up).toBe((pay[2]! - pay[0]!) * GROWTH_FIND);
    s = applyInstant(s, [{ type: "hireGrowthOfficer", tier: "junior", pace: 3 }]).state; expect(had - cash()).toBe(up); expect(s.growthOfficer).toMatchObject({ id, pace: 3 });
    had = cash(); s = applyInstant(s, [{ type: "hireGrowthOfficer", tier: "junior", pace: 1 }]).state; expect(cash()).toBe(had); expect(s.growthOfficer).toMatchObject({ id, pace: 1 });
    expect(applyInstant(s, [{ type: "hireGrowthOfficer", tier: "junior", pace: 1 }]).warnings).toHaveLength(1); expect(sum(s)).toBe(0);
    // An older game has no number: it keeps what was usual.
    delete s.growthOfficer!.pace; had = cash(); s = resolveWeek(s, []).state; expect(sum(s)).toBe(0); expect(growthFee(s, "junior", 2)).toBe(0);
  });
});

describe("a calm desk", () => {
  it("brings a changing number of plans: some weeks none, some one, two or three, together never above the cash", () => {
    const run = (tier: GrowthTier, pace?: 1 | 4) => {
      let s = structuredClone(play(40).state) as GameState;
      const co = s.entities[s.mainCompanyId]!;
      co.ledger.cash += 2_000_000_00; co.ledger.equity_capital -= 2_000_000_00;
      s = applyInstant(s, [{ type: "hireGrowthOfficer", tier, ...(pace ? { pace } : {}) }]).state;
      const counts: number[] = [];
      for (let i = 0; i < 60; i++) {
        s = resolveWeek(s, []).state;
        const fresh = s.proposals.filter((p) => p.week === s.week - 1);
        counts.push(fresh.length);
        expect(fresh.reduce((a, p) => a + p.upfront, 0)).toBeLessThanOrEqual(groupMoney(s) * 1.2);
        s.proposals = [];
      }
      return counts;
    };
    const chief = run("partner"), times = (n: number) => chief.filter((x) => x === n).length;
    expect(chief[0]! + chief[1]!).toBeGreaterThan(0);
    for (const n of [0, 1, 2, 3]) expect(times(n)).toBeGreaterThan(1);
    // No rhythm: the pauses between two plans are not all the same.
    const at = chief.flatMap((n, i) => (n ? [i] : [])), gaps = new Set(at.slice(1).map((w, i) => w - at[i]!));
    expect(gaps.size).toBeGreaterThan(2);
    expect(Math.max(...gaps)).toBeLessThanOrEqual(GROWTH_PACES[4].patience + 2);
    const all = (c: number[]) => c.reduce((a, b) => a + b, 0);
    expect(all(run("junior"))).toBeLessThan(all(chief)); expect(all(run("junior", 1))).toBeLessThan(all(run("junior", 4)));
  });

  it("prime spots leave the desk once you have twenty places", () => {
    const s = structuredClone(play(20).state) as GameState, one = Object.values(s.shops)[0]!;
    s.listings[0]!.prime = true;
    const spots = () => inboxItems(s).filter((x) => x.id.startsWith("prime:")).length;
    expect(spots()).toBeGreaterThan(0);
    for (let i = 1; i < MANY_PLACES; i++) s.shops[`copy${i}`] = { ...structuredClone(one), id: `copy${i}` };
    expect(spots()).toBe(0);
  });
});
