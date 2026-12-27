import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, CHAPTERS, FRANCHISE_START_COST, GOALS, PARTY_MARKS, RICH_SIZE, SHELF_PATIENCE, applyInstant, currentChapter, inboxItems, migrateState, netWorth, newGame, partnerCafes, partnerMood, post, rankOn, resolveWeek,
  richList, richView, roastTop, roastUpgrade, roasteryWeek, shelfPlan, shelvesShort, shelfFee, shelfOffer, type GameState,
} from "../src";

const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);
const money = (s: GameState, dollars: number) => post(s.entities[s.mainCompanyId]!, [["cash", dollars * 100], ["equity_capital", -dollars * 100]]);
/** A company that is big enough for everything: ten cafés, a known name, and money. */
function big(dollars = 20_000_000): GameState {
  const s = newGame({ seed: 7, startCity: "paris", playerName: "Kim", companyName: "Bean" });
  money(s, dollars);
  let t = applyInstant(s, [{ type: "openShop", listingId: s.listings[0]!.id, name: "One", fitout: { machine: 2, decor: 1, seats: 10, beanTier: "specialty" } }]).state;
  for (let i = 0; i < 6; i++) t = resolveWeek(t, []).state;
  const one = Object.values(t.shops)[0]!;
  for (let i = 0; i < 10; i++) t.shops[`x${i}`] = { ...structuredClone(one), id: `x${i}`, status: "open" };
  t.brand = { paris: 0.6 };
  return t;
}
const run = (s: GameState, weeks: number) => { for (let i = 0; i < weeks; i++) s = resolveWeek(s, []).state; return s; };

describe("franchise", () => {
  it("others open cafés under your name and pay you every week", () => {
    let s = big();
    expect(applyInstant(newGame({ seed: 1, startCity: "paris", playerName: "T", companyName: "B" }), [{ type: "startFranchise" }]).warnings[0]).toMatch(/run 10 cafés/);
    const cash = s.entities[s.mainCompanyId]!.ledger.cash;
    s = applyInstant(s, [{ type: "startFranchise" }]).state;
    expect(s.entities[s.mainCompanyId]!.ledger.cash).toBe(cash - FRANCHISE_START_COST);
    expect(s.franchise!.applicants.length).toBe(2);
    expect(inboxItems(s).some((i) => i.id === "partners")).toBe(true);
    const [a, b] = s.franchise!.applicants;
    s = applyInstant(s, [{ type: "answerPartner", applicantId: a!.id, accept: true }, { type: "answerPartner", applicantId: b!.id, accept: false }]).state;
    expect(s.franchise!.partners.map((p) => p.name)).toEqual([a!.name]);
    expect(partnerCafes(s)).toBe(0); // the builders first
    s = run(s, 12);
    expect(partnerCafes(s)).toBeGreaterThanOrEqual(a!.wants);
    expect(s.franchise!.history.at(-1)!.fees).toBeGreaterThan(0);
    expect(s.franchise!.partners[0]!.sales * s.franchise!.fee).toBeCloseTo(s.franchise!.history.at(-1)!.fees, -1);
    expect(sum(s)).toBe(0);
  });

  it("a high fee makes partners unhappy, help makes them happier", () => {
    expect(partnerMood(0.5, 0.06, 1)).toBeGreaterThan(0.7);
    expect(partnerMood(0.5, 0.1, 1)).toBeLessThan(0.6);
    expect(partnerMood(0.5, 0.1, 0)).toBeLessThan(partnerMood(0.5, 0.1, 2));
  });

  it("trouble without an answer costs you the partner and some of your name; help solves it", () => {
    let s = big();
    s = applyInstant(s, [{ type: "startFranchise" }]).state;
    const a = s.franchise!.applicants[0]!;
    s = run(applyInstant(s, [{ type: "answerPartner", applicantId: a.id, accept: true }]).state, 11);
    const p = s.franchise!.partners[0]!;
    p.trouble = { kind: "hygiene", until: s.week + 2 };
    expect(inboxItems(s).find((i) => i.id === `partner:${p.id}`)?.priority).toBe("urgent");
    const helped = applyInstant(s, [{ type: "helpPartner", partnerId: p.id }]);
    expect(helped.warnings).toEqual([]);
    expect(helped.state.franchise!.partners[0]!.trouble).toBeUndefined();
    const left = run(s, 3);
    expect(left.franchise!.partners.some((x) => x.id === p.id)).toBe(false);
    expect(sum(left)).toBe(0);
  });
});

describe("supermarkets", () => {
  const roaster = (size: number) => {
    const s = big();
    s.research.done = { roasting: 0 };
    let t = applyInstant(s, [{ type: "buildRoastery", city: "paris" }]).state;
    expect(applyInstant(t, [{ type: "fillShelf", city: "paris", pack: "fine" }]).warnings[0]).toMatch(/packing line/);
    t = applyInstant(t, [{ type: "upgradeRoastery", track: "sales" }]).state;
    for (let i = 0; i < size; i++) t = applyInstant(t, [{ type: "upgradeRoastery", track: "size" }]).state;
    return t;
  };

  it("sell what the roastery has left, and the promise is what comes in", () => {
    let s = roaster(3);
    const offer = shelfOffer(s, "paris", "fine")!, before = s.entities[s.mainCompanyId]!.ledger.cash;
    expect(offer.fee).toBe(shelfFee("paris"));
    expect(offer.gain).toBeGreaterThan(0);
    s = applyInstant(s, [{ type: "fillShelf", city: "paris", pack: "fine" }]).state;
    expect(s.entities[s.mainCompanyId]!.ledger.cash).toBe(before - offer.fee);
    s = run(s, 1);
    const w = s.supply.roastery!.last!;
    expect(w.shelfKg).toBeGreaterThan(100);
    expect(w.bottlesKg + w.cafesKg + w.soldKg + w.shelfKg).toBeLessThanOrEqual(w.canKg + 1e-6);
    expect(w.net).toBe(w.beans + w.taste + w.sold + w.bottles + w.shelf - w.run);
    // People have to find it first; after a few months it sells more.
    const later = structuredClone(s); later.week += 20;
    expect(roasteryWeek(later, later.supply.roastery!).shelfWantsKg).toBeGreaterThan(w.shelfWantsKg * 1.5);
    expect(sum(s)).toBe(0);
  });

  it("a roastery from before there were supermarkets shows a whole last week", () => {
    const old = structuredClone(run(roaster(0), 2)) as GameState & { schemaVersion: number }, last = old.supply.roastery!.last! as Partial<ReturnType<typeof roasteryWeek>>;
    old.schemaVersion = 36;
    for (const k of ["shelfKg", "shelfWantsKg", "shelves", "shelf"] as const) delete last[k];
    const w = migrateState(old).supply.roastery!.last!;
    expect([w.shelfKg, w.shelfWantsKg, w.shelf, w.shelves]).toEqual([0, 0, 0, {}]);
  });

  it("a supermarket stops when its shelves stay half empty", () => {
    let s = roaster(0);
    s = applyInstant(s, [{ type: "fillShelf", city: "paris", pack: "house" }]).state;
    s = run(s, SHELF_PATIENCE - 1);
    expect(s.supply.shelves!.paris!.short).toBe(SHELF_PATIENCE - 1);
    expect(inboxItems(s).some((i) => i.id === "shelves")).toBe(true);
    s = run(s, 1);
    expect(s.supply.shelves!.paris).toBeUndefined();
  });

  it("the best-paying ones are filled first, you get one call for the others, and a bigger roastery solves it", () => {
    const s = roaster(3), cities = ["paris", "london", "brussels", "madrid", "dubai", "sydney"] as const;
    for (const c of cities) s.brand[c] = 0.95;
    s.supply.shelves = Object.fromEntries(cities.map((c, i) => [c, { since: s.week - 40, pack: i > 3 ? "farm" : "fine", short: 0 }]));
    const w = roasteryWeek(s, s.supply.roastery!), fill = (c: (typeof cities)[number]) => w.shelves[c]!.kg / w.shelves[c]!.wants, per = (c: (typeof cities)[number]) => w.shelves[c]!.net / w.shelves[c]!.kg;
    expect(w.shelfKg).toBeLessThan(w.shelfWantsKg * 0.9);
    const short = shelvesShort(s)!, low = new Set<string>(short.cities), fed = cities.filter((c) => !low.has(c)), sent = cities.filter((c) => low.has(c) && w.shelves[c]!.kg > 0);
    for (const c of fed) expect(fill(c)).toBeGreaterThanOrEqual(0.7);
    expect(sent.length).toBeLessThanOrEqual(1); // only one gets a part, the others wait
    for (const c of sent) expect(per(c)).toBeLessThanOrEqual(Math.max(...fed.map(per)));
    // What it advises to leave keeps all others full.
    const plan = shelfPlan(s)!, rest = structuredClone(s);
    for (const c of plan.leave) delete rest.supply.shelves![c];
    expect(plan.leave.length).toBeLessThan(cities.length);
    expect(shelvesShort(rest)).toBeNull();
    expect(roasteryWeek(rest, rest.supply.roastery!).net - w.net).toBe(plan.gain);
    expect(short.cities.length).toBeGreaterThan(0);
    expect(short.cities.length).toBeLessThan(cities.length);
    for (const c of short.cities) s.supply.shelves![c]!.short = 4;
    expect(inboxItems(s).filter((i) => i.id.startsWith("shel"))).toHaveLength(1);
    expect(shelvesShort(s)!.weeks).toBe(SHELF_PATIENCE - 4);
    const bigger = roastUpgrade(s, "size")!;
    expect(bigger.gain).toBeGreaterThan(0);
    s.supply.roastery!.size = roastTop("size");
    expect(shelvesShort(s)).toBeNull();
    expect(inboxItems(s).some((i) => i.id === "shelves")).toBe(false);
  });
});

describe("the rich list", () => {
  it("has 500 different people in order, the same every time, and moves from month to month", () => {
    const s = newGame({ seed: 5, startCity: "lisbon", playerName: "Kim", companyName: "Bean" }), list = richList(s);
    expect(list.length).toBe(RICH_SIZE);
    expect(new Set(list.map((p) => p.name)).size).toBe(RICH_SIZE);
    expect(list.every((p, i) => i === 0 || list[i - 1]!.worth >= p.worth)).toBe(true);
    expect(richList(structuredClone(s))).toEqual(list);
    const later = { ...s, week: 40 };
    expect(richList(later).map((p) => p.name)).not.toEqual(list.map((p) => p.name));
    expect(rankOn(list, 0)).toBeNull();
    expect(rankOn(list, list[0]!.worth + 1)).toBe(1);
  });

  it("puts you in your place, and in the paper when you climb", () => {
    let s = big(900_000_000);
    s.week = 11; s.rich = { rank: 300, best: 300, week: 7 };
    const r = resolveWeek(s, []);
    s = r.state;
    const v = richView(s), me = v.full.find((p) => p.you)!;
    expect(me.rank).toBe(v.rank);
    expect(v.full[v.rank! - 2]!.worth).toBeGreaterThanOrEqual(v.worth);
    const story = r.report.news.find((n) => n.story?.tag === "Rich list")!.story!;
    expect(story.badge).toBe("you");
    expect(s.rich!.rank).toBe(rankOn(richList(s, 11), netWorth(s)));
  });
});

describe("goals up to a billion and further", () => {
  it("has a party for the first billion, once", () => {
    let s = big(1_200_000_000);
    s.topMark = PARTY_MARKS[2]!;
    const r = resolveWeek(s, []);
    s = r.state;
    expect(s.party?.mark).toBe(PARTY_MARKS[3]);
    expect(s.goals.billion).toBeDefined();
    expect(r.report.news.some((n) => n.story?.tag === "Special edition")).toBe(true);
    s = applyInstant(s, [{ type: "partySeen" }]).state;
    expect(s.party).toBeUndefined();
    expect(resolveWeek(s, []).state.party).toBeUndefined();
  });

  it("counts what an older game already did, without a week full of news", () => {
    const s = big(60_000_000);
    s.goals = { first_cafe: 1 };
    delete s.topMark;
    const up = migrateState(structuredClone(s));
    expect(up.goals.ten_cafes).toBe(-1);
    expect(up.topMark).toBe(PARTY_MARKS[1]);
    expect(resolveWeek(up, []).report.news.filter((n) => /Goal reached: (Run 10|\$5M|\$50M)/.test(n.text)).length).toBe(0);
    expect(currentChapter(up)).toBe(1);
  });

  it("every chapter has goals with their own id", () => {
    expect(new Set(GOALS.map((g) => g.id)).size).toBe(GOALS.length);
    for (const ch of Object.keys(CHAPTERS)) expect(GOALS.filter((g) => g.chapter === Number(ch)).length).toBeGreaterThan(3);
  });
});
