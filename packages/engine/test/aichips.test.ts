import { describe, expect, it } from "vitest";
import {
  awayQuote, siteDebts, datacenterUse, spareHalls, ACCOUNTS, CHIPS, CHIP_AIMS, NEARBY, PARK_ROOM, POWER, RUNS, SPARE_MARKET, SUBLET_WEEK, applyInstant, campus, campuses, chipBill, chipCount, chipDesignCost, totalGpus, chipSales, chipShop, designBlocked, hallCost, nearby, nearbyFactor, newGame, newHallPrice, nextKind, nextModel, oldHalls, ownChip, ownGpus, parkPlan, post, resolveWeek, siteLoan, sparePay, swapQuote, workOf,
  type CityId, type Datacenter, type Decision, type GameState,
} from "../src";
import { noRivals } from "./helpers";

const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);
/** A rich group with a lab and halls of the first kind of chips in Lisbon. */
function lab(halls: number[] = [25_000, 25_000], week = 300): GameState {
  let s = noRivals(newGame({ seed: 5, startCity: "lisbon", playerName: "T", companyName: "Bean" }));
  post(s.entities[s.mainCompanyId]!, [["cash", 20_000_000_000_00], ["equity_capital", -20_000_000_000_00]]);
  s = applyInstant(s, [{ type: "foundAi", name: "Bean AI", capital: 300_000_000_00 }]).state;
  for (const city of Object.keys(POWER) as CityId[]) if (!s.cities.includes(city)) s = applyInstant(s, [{ type: "enterCity", city }]).state;
  s.week = week;
  const a = s.ai!;
  a.founded = week; a.researchPoints = 3000;
  a.scientist = { id: "chief", name: "Ada Park", skill: 0.8, specialty: "scale", salaryWeek: 50_000_00, star: true };
  a.models = [{ id: "m1", name: "Bean 1", score: 110, week: week - 5, efficiency: 1, safety: 0 }];
  a.datacenters = halls.map((gpus, i) => hall(`h${i}`, "lisbon", gpus));
  return s;
}
const hall = (id: string, city: CityId, gpus: number, gen?: number): Datacenter => ({ id, city, gpus, status: "online", cost: 0, depreciated: 0, ...(gen ? { gen } : {}) });
const ok = (s: GameState, d: Decision): GameState => { const r = applyInstant(s, [d]); expect(r.warnings).toEqual([]); return r.state; };
const no = (s: GameState, d: Decision): string => { const r = applyInstant(s, [d]); expect(r.warnings).toHaveLength(1); return r.warnings[0]!; };
const weeks = (s: GameState, n: number): GameState => { for (let i = 0; i < n; i++) s = resolveWeek(s, []).state; return s; };

describe("Chips of the AI lab", () => {
  it("starts with one kind; new kinds are announced, come to the shops, and count for more", () => {
    let s = weeks(lab(), 1);
    expect(chipShop(s).gen).toBe(0);
    s.ai!.shop!.next = s.week + 30;
    expect(nextKind(s)).toMatchObject({ kind: CHIPS[1], sure: false });
    s = weeks(s, 10);
    expect(nextKind(s)!.sure).toBe(true);
    expect(s.news.some((x) => /Jade chips are coming/.test(x.text))).toBe(true);
    s = weeks(s, 21);
    expect(chipShop(s).gen).toBe(1);
    expect(nextKind(s)!.weeks).toBeGreaterThan(70);
    s = weeks(ok(s, { type: "buildDatacenter", city: "madrid", gpus: 8000 }), 23);
    const d = s.ai!.datacenters.at(-1)!;
    expect(d).toMatchObject({ gen: 1, status: "online" });
    expect(workOf(s.ai!, d)).toBe(12_800);
    expect(ownGpus(s.ai!)).toBe(62_800);
    expect(sum(s)).toBe(0);
  });

  it("a lab from before the update finds the second kind in the shops and keeps its halls", () => {
    const s = lab([25_000, 25_000, 25_000, 25_000, 25_000]); s.ai!.founded = 100;
    const next = weeks(s, 1);
    expect(chipShop(next).gen).toBe(1);
    expect(ownGpus(next.ai!)).toBe(125_000);
    expect(chipBill(next.ai!)).toBe(125_000 * 55_00);
    // More than the grid carries may stay, but nothing comes on top.
    expect(campus(next, "lisbon")).toMatchObject({ used: 125_000, room: 100_000, free: 0 });
    expect(no(next, { type: "buildDatacenter", city: "lisbon", gpus: 2000 })).toMatch(/power grid of Lisbon carries no more/);
    ok(next, { type: "buildDatacenter", city: "madrid", gpus: 75_000 });
  });

  it("every city has its own grid and its own price for power", () => {
    const s = lab([]), at = (city: CityId) => chipBill({ ...s.ai!, datacenters: [hall("x", city, 10_000)] });
    expect(at("dubai")).toBeLessThan(at("lisbon"));
    expect(at("london")).toBeGreaterThan(at("lisbon"));
    expect(no(s, { type: "buildDatacenter", city: "london", gpus: 75_000 })).toMatch(/only 50,000 more/);
  });

  it("a park gives room and cheap power, and what is far too much for it still comes from the grid", () => {
    let s = lab([25_000, 25_000]); const before = chipBill(s.ai!), p = parkPlan(s, "lisbon");
    expect(no(s, { type: "buildPark", city: "madrid" })).toMatch(/First build a datacenter/);
    s = weeks(ok(s, { type: "buildPark", city: "lisbon" }), p.weeks);
    expect(s.ai!.extras![0]!.status).toBe("online");
    expect(campus(s, "lisbon").room).toBe(POWER.lisbon.room * (1 + PARK_ROOM));
    expect(before - chipBill(s.ai!)).toBeCloseTo(p.saves, -3);
    expect(no(s, { type: "buildPark", city: "lisbon" })).toMatch(/already/);
    const big = structuredClone(s); big.ai!.datacenters.push(hall("huge", "lisbon", 400_000));
    expect(campus(big, "lisbon").bill).toBeGreaterThan(450_000 * 55_00 * 0.75);
    expect(sum(s)).toBe(0);
  });

  it("puts new chips in old halls: one hall instead of many, more work for the same power, and the books are right", () => {
    let s = lab([2000, 2000, 8000, 25_000]); s.ai!.shop = { gen: 2, since: s.week, next: s.week + 90 };
    const q = swapQuote(s, "lisbon", 10_000)!, bill = chipBill(s.ai!);
    expect(q).toMatchObject({ chips: 12_000, from: 12_000, to: 31_200 });
    s = ok(s, { type: "swapChips", city: "lisbon", gpus: 10_000 });
    expect(s.ai!.datacenters).toHaveLength(2);
    expect(ownGpus(s.ai!)).toBe(25_000); // the hall stands still for a while
    s = weeks(s, q.weeks);
    expect(ownGpus(s.ai!)).toBe(25_000 + 31_200);
    expect(chipBill(s.ai!)).toBe(bill);
    expect(sum(s)).toBe(0);
    // The newest chips have nothing to gain.
    expect(oldHalls(s, "lisbon").map((d) => d.gpus)).toEqual([25_000]);
  });

  it("sells the old chips at a loss for what they are worth", () => {
    let s = weeks(ok(lab([]), { type: "buildDatacenter", city: "lisbon", gpus: 25_000 }), 30);
    const d = s.ai!.datacenters[0]!;
    s.ai!.shop = { gen: 1, since: s.week, next: s.week + 90 };
    if (siteLoan(s, d.id)) s = ok(s, { type: "repaySiteLoan", siteId: d.id, amount: siteLoan(s, d.id)!.l.balance });
    const q = swapQuote(s, "lisbon", 25_000)!;
    expect(q.back).toBeGreaterThan(0);
    expect(q.back).toBeLessThan(q.cost / 2);
    // One kind better is rarely worth it next to a new hall; three kinds nearly always.
    const each = (gen: number) => { s.ai!.shop!.gen = gen; const x = swapQuote(s, "lisbon", 25_000)!; return ((x.cost - x.back) / (x.to - x.from)) * 1000 / newHallPrice(s)!; };
    expect(each(1)).toBeGreaterThan(1.2);
    expect(each(3)).toBeLessThan(1.15);
    s = weeks(ok(s, { type: "swapChips", city: "lisbon", gpus: 25_000 }), 11);
    expect(sum(s)).toBe(0);
  });

  it("puts new chips in halls that are not paid off: the old chips pay a part of the loan, and the rest goes on", () => {
    let s = ok(lab([]), { type: "buildDatacenter", city: "lisbon", gpus: 25_000 });
    s = weeks(s, s.ai!.datacenters[0]!.works!.weeksLeft);
    const d = s.ai!.datacenters[0]!, debt = siteLoan(s, d.id)!.l.balance;
    expect(debt).toBeGreaterThan(0);
    s.ai!.shop = { gen: 2, since: s.week, next: s.week + 90 };
    // A hall without a debt goes first.
    s.ai!.datacenters.push(hall("free", "lisbon", 25_000));
    expect(oldHalls(s, "lisbon").map((x) => x.id)).toEqual(["free", d.id]);
    s.ai!.datacenters.pop();
    const q = swapQuote(s, "lisbon", 25_000)!;
    expect(q.toDebt).toBe(Math.min(q.back, debt));
    expect(q.debt).toBe(debt - q.toDebt);
    s = ok(s, { type: "swapChips", city: "lisbon", gpus: 25_000 });
    const id = s.ai!.datacenters[0]!.id;
    expect(id).not.toBe(d.id);
    expect(siteLoan(s, d.id)).toBeNull();
    expect(siteLoan(s, id)!.l.balance).toBe(q.debt);
    expect(sum(s)).toBe(0);
    // Once they run there are two debts on the hall, and you can pay off either.
    s = weeks(s, q.weeks);
    const two = siteDebts(s, id).map((x) => x.l);
    expect(two).toHaveLength(2);
    s = ok(s, { type: "repaySiteLoan", siteId: id, amount: two[1]!.balance, loanId: two[1]!.id });
    expect(siteDebts(s, id).map((x) => x.l.id)).toEqual([two[0]!.id]);
    expect(sum(s)).toBe(0);
  });

  it("a newer kind does more for the same money, but a chip itself costs more", () => {
    const each = CHIPS.map((k) => hallCost("lisbon", 25_000, k) / k.speed);
    for (let i = 1; i < CHIPS.length; i++) { expect(each[i]!).toBeLessThan(each[i - 1]!); expect(CHIPS[i]!.price).toBeGreaterThan(CHIPS[i - 1]!.price); }
  });

  it("designs a chip of your own: it takes a chief, ideas and money, and others buy it until a newer kind comes", () => {
    expect(designBlocked(lab([2000]))).toMatch(/40,000 chips/);
    let s = lab(); const ideas = s.ai!.researchPoints;
    expect(designBlocked({ ...s, ai: { ...s.ai!, scientist: null } })).toMatch(/Chief Scientist/);
    s = ok(s, { type: "designChip", name: " Bean 1 ", aim: "popular" });
    expect(s.ai!.researchPoints).toBe(ideas - 500);
    expect(no(s, { type: "designChip", name: "Two", aim: "fast" })).toMatch(/working on one/);
    s = weeks(s, 41);
    const c = ownChip(s.ai!)!;
    expect(c).toMatchObject({ name: "Bean 1", aim: "popular", gen: 0 });
    expect(c.quality).toBeGreaterThanOrEqual(0.8); expect(c.quality).toBeLessThanOrEqual(1.2);
    s = weeks(s, 26);
    const now = chipSales(s);
    expect(now).toBeGreaterThan(5_000_000_00);
    const k = s.ai!.history.at(-1)!;
    expect(k.chipSales! - k.chipCosts!).toBeGreaterThan(0);
    const later = structuredClone(s); later.ai!.shop!.gen += 1;
    expect(chipSales(later)).toBeLessThan(now * 0.7);
    // It is cheaper than the chips of the shop.
    expect(hallCost("dubai", 8000, c)).toBeLessThan(hallCost("dubai", 8000, CHIPS[0]!));
    s = ok(s, { type: "buildDatacenter", city: "dubai", gpus: 8000, own: true });
    expect(s.ai!.datacenters.at(-1)!.own).toBe(c.id);
    expect(sum(s)).toBe(0);
  });

  it("the thrifty chip takes half the place", () => {
    const s = lab([]);
    s.ai!.ownChips = [{ id: "t", name: "T", color: "#000", aim: "thrifty", gen: 0, week: 0, quality: 1, speed: 1.1, price: 0.75, slot: CHIP_AIMS.thrifty.slot }];
    s.ai!.datacenters = [{ ...hall("x", "london", 75_000), own: "t" }];
    expect(campus(s, "london")).toMatchObject({ chips: 75_000, used: 37_500, free: 12_500 });
  });

  it("chips in more parts of the world bring more customers", () => {
    const s = lab([25_000, 25_000]), a = s.ai!;
    expect(nearbyFactor(a)).toBe(1);
    a.datacenters.push(hall("ny", "new_york", 2000));
    expect(nearby(a)).toEqual(["Europe"]); // far too few
    a.datacenters.push(hall("ny2", "new_york", 8000), hall("d", "dubai", 8000));
    expect(nearby(a)).toEqual(["Europe", "America", "The Gulf"]);
    expect(nearbyFactor(a)).toBeCloseTo(1 + 2 * NEARBY);
    expect(campuses(s).map((c) => c.city)).toEqual(["lisbon", "new_york", "dubai"]);
  });

  it("idle chips above what the market can use bring less and less", () => {
    expect(sparePay(50_000, SUBLET_WEEK)).toBe(50_000 * SUBLET_WEEK);
    expect(sparePay(4 * SPARE_MARKET, SUBLET_WEEK)).toBe(2 * SPARE_MARKET * SUBLET_WEEK);
  });

  it("the biggest training starts only with enough chips of your own to finish it in about twelve weeks", () => {
    const with_ = (gpus: number) => { const s = lab([gpus]); s.ai!.gpusRented = 100_000; s.ai!.trainShare = 1; return nextModel(s)!; };
    expect(with_(450_000).size).toBe("record");
    expect(with_(700_000).size).toBe("colossal");
    expect(RUNS.colossal.gpuWeeks / 12).toBe(500_000);
  });

  it("asks for the money first, and says no without a lab", () => {
    const s = lab(), e = s.entities; for (const x of Object.values(e)) x.ledger.cash = 0;
    expect(no(s, { type: "designChip", name: "X", aim: "fast" })).toMatch(/needs|enough/i);
    expect(chipDesignCost(s)).toBeGreaterThan(0);
  });

  it("sells halls with their chips, the oldest first and only without a debt", () => {
    let s = lab([25_000, 25_000, 8_000]); s.ai!.datacenters[2]!.gen = 1; const cost = 800_000_000_00, e = s.entities[s.ai!.companyId]!;
    for (const [i, worn] of [[0, 0.2], [1, 1]] as const) { const d = s.ai!.datacenters[i]!; d.cost = cost; d.depreciated = cost * worn; post(e, [["fixed_assets", cost], ["accum_depreciation", -cost * worn], ["equity_capital", -cost * (1 - worn)]]); }
    expect(spareHalls(s, "lisbon").map((d) => d.id)).toEqual(["h1", "h0", "h2"]);
    const q = awayQuote(s, "lisbon", 30_000, "0")!, both = awayQuote(s, "lisbon", Infinity, "0")!; expect(q).toMatchObject({ chips: 25_000, work: 25_000, cost: 0, weeks: 0 }); expect(q.halls[0]!.id).toBe("h1");
    // Never more than what it is worth in the books, unless that is nothing.
    expect(both.chips).toBe(50_000); expect(both.back - q.back).toBeLessThan(cost * 0.8 * 0.6); expect(q.back).toBeGreaterThan(0);
    const cash = e.ledger.cash; s = ok(s, { type: "clearChips", city: "lisbon", gpus: 50_000, of: "0" });
    expect(s.entities[e.id]!.ledger).toMatchObject({ cash: cash + both.back, fixed_assets: 0, accum_depreciation: 0 }); expect(s.ai!.datacenters.map((d) => d.id)).toEqual(["h2"]); expect(sum(s)).toBe(0);
    expect(no(s, { type: "clearChips", city: "lisbon", gpus: 50_000, of: "0" })).toMatch(/no halls here that can go/);
  });

  it("moves chips to another city: they work on until the new halls are ready", () => {
    let s = lab([25_000, 25_000, 8_000]); const q = awayQuote(s, "lisbon", 50_000, "0", "dubai")!, used = datacenterUse(s, "madrid", 8_000).mine;
    expect(q).toMatchObject({ chips: 50_000 }); expect(q.there).toBeLessThan(q.bill);
    // London has a small grid: only whole halls that fit.
    s.ai!.datacenters.push(hall("lon", "london", 30_000)); expect(awayQuote(s, "lisbon", Infinity, "0", "london")!.chips).toBe(8_000); s.ai!.datacenters.pop();
    s = ok(s, { type: "clearChips", city: "lisbon", gpus: 50_000, of: "0", to: "dubai" });
    expect(ownGpus(s.ai!)).toBe(58_000); expect(datacenterUse(s, "madrid", 8_000).mine).toBe(used); expect(spareHalls(s, "lisbon").map((d) => d.id)).toEqual(["h2"]); expect(oldHalls(s, "lisbon").map((d) => d.id)).not.toContain("h0");
    s = weeks(s, q.weeks - 1); expect(campus(s, "lisbon").chips).toBe(58_000); expect(ownGpus(s.ai!)).toBe(58_000);
    s = weeks(s, 1); expect(campus(s, "lisbon").chips).toBe(8_000); expect(campus(s, "dubai").chips).toBe(50_000); expect(ownGpus(s.ai!)).toBe(58_000); expect(sum(s)).toBe(0);
    expect(s.news.some((x) => /50,000 chips from Lisbon now work in Dubai/.test(x.text))).toBe(true);
  });

  it("the cash overview shows the real money for halls that are sold, not what they once cost", () => {
    let s = lab([25_000]);
    const e = Object.values(s.entities).find((x) => x.id === s.ai!.companyId)!, d = s.ai!.datacenters[0]!;
    d.cost = 900_000_000_00; d.depreciated = 200_000_000_00;
    post(e, [["fixed_assets", d.cost], ["accum_depreciation", -d.depreciated], ["equity_capital", d.depreciated - d.cost]]);
    s = ok(s, { type: "clearChips", city: "lisbon", gpus: 25_000, of: "0", to: "dubai" });
    let flow: { label: string; amount: number }[] = [], row = { cash: 0, net: 0 };
    for (let i = 0; i < 60 && s.ai!.datacenters.some((x) => x.id === d.id); i++) {
      const r = resolveWeek(s, []); s = r.state;
      const g = r.report.group ?? r.report, w = s.money!.weeks.at(-1)!;
      flow = g.cashFlow ?? []; row = { cash: flow.reduce((t, x) => t + x.amount, 0), net: w.end - w.mid };
    }
    const sold = s.money!.weeks.at(-1)!.came.find((x) => /empty halls in Lisbon are sold/.test(x.text))!;
    expect(sold.amount).toBeGreaterThan(0);
    expect(sold.worn).toBeGreaterThanOrEqual(200_000_000_00);
    const of = (l: string) => flow.find((x) => x.label.startsWith(l))?.amount ?? 0;
    expect(of("Buildings you build")).toBeLessThanOrEqual(sold.amount);
    expect(of("Depreciation")).toBeGreaterThanOrEqual(0);
    expect(row.cash).toBe(row.net);
    expect(Math.abs(sum(s))).toBe(0);
  });
});

describe("Chips as a player counts them", () => {
  it("shows the chips that stand there, however fast they are", () => {
    const s = lab([25_000, 25_000]), a = s.ai!;
    expect(chipCount(a, totalGpus(a))).toBe(50_000);
    // Faster chips in one hall: more work, just as many chips.
    a.datacenters[0]!.gen = 3;
    expect(totalGpus(a)).toBeGreaterThan(100_000); expect(chipCount(a, totalGpus(a))).toBe(50_000);
    expect(chipCount(a, totalGpus(a) / 2)).toBe(25_000);
    // Rented ones count too, and nothing breaks without any chips.
    a.gpusRented = 10_000; expect(chipCount(a, totalGpus(a))).toBe(60_000);
    a.gpusRented = 0; a.datacenters = []; expect(chipCount(a, 0)).toBe(0); expect(chipCount(a, 500)).toBe(500);
  });
});
