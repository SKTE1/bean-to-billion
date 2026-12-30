import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, BARREL, CITY_POWER, ENERGY_FIRMS, ENERGY_MIN_VALUE, GROUNDS, PLACES, PLANTS, PLAIN_IMAGE, applyInstant, blockWorth, campus, cents, chipsOn, newGame, drillWorth, energyBosses, energyCo, energyGuests, energyMoment, energyRank, energyUpstream, energyValue,
  expected, fieldPlan, groupMoney, imageGoal, layerCost, nextOdds, oilFix, oilNow, plantIdeas, plantPlan, post, resolveWeek, pumpingFields, studyCost, TAP, tapNow, tapPlan, voteOdds, type Block, type CityId, type Decision, type GameState, type GroundId,
} from "../src";
import { runEnergy } from "../src/energy";
import { runOil } from "../src/oil";

const rich = (): GameState => { const s = newGame({ seed: 7, startCity: "lisbon", playerName: "T", companyName: "Test" }); post(s.entities[s.mainCompanyId]!, [["cash", cents(400e9)], ["equity_capital", -cents(400e9)]]); s.week = 60; return s; };
const ok = (s: GameState, d: Decision): GameState => { const r = applyInstant(s, [d]); expect(r.warnings, JSON.stringify(d)).toEqual([]); return r.state; };
const no = (s: GameState, d: Decision): string => { const r = applyInstant(s, [d]); expect(r.warnings.length, JSON.stringify(d)).toBeGreaterThan(0); return r.warnings[0]!; };
const sum = (s: GameState): number => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);
const start = (): GameState => ok(rich(), { type: "foundEnergy", name: "Volt" });
/** Only the energy company lives through these weeks. */
const only = (s0: GameState, weeks: number, each?: (s: GameState) => void): GameState => { const s = structuredClone(s0); for (let i = 0; i < weeks; i++) { each?.(s); runEnergy(s, () => undefined); s.week++; } return s; };
const quiet = (s: GameState) => { s.energy!.nextAsk = s.week + 99; delete s.energy!.ask; s.oil = { price: 1, past: [] }; };
const block = (s: GameState, ground: GroundId, layer: number, size = 100): Block => { const b: Block = { id: "x", place: PLACES.find((p) => p.ground === ground)!.id, ground, k: 1, state: "mine", price: cents(10e6), until: 0, odds: 0.4, layer: 0, truth: { layer, size }, share: 1, spent: 0, paid: 0, worn: 0 }; s.energy!.blocks = [b]; s.energy!.nextOffer = s.week + 999; return b; };
const the = (s: GameState): Block => s.energy!.blocks[0]!;

describe("an energy company", () => {
  it("starts only when you are big enough, with three places to drill", () => {
    const poor = newGame({ seed: 7, startCity: "lisbon", playerName: "T", companyName: "Test" }); expect(no(poor, { type: "foundEnergy", name: "Volt" })).toContain("worth"); expect(ENERGY_MIN_VALUE).toBeGreaterThan(0);
    const s = start(); expect(energyCo(s)!.name).toBe("Volt"); expect(s.energy!.blocks).toHaveLength(3); expect(no(s, { type: "foundEnergy", name: "Two" })).toContain("already");
    for (const b of s.energy!.blocks) { expect(b.price).toBeGreaterThan(0); expect(b.odds).toBeGreaterThan(0.05); expect(b.odds).toBeLessThan(0.8); }
    expect(sum(s)).toBe(0);
  });

  it("tells the truth about the chances", () => {
    // Over many places the part with oil is what the experts said.
    let said = 0, had = 0; const s = start();
    for (let i = 0; i < 260; i++) { s.seed = i * 7919 + 3; const a = structuredClone(s); a.energy!.blocks = []; a.energy!.seen = []; a.energy!.nextOffer = 0; runOil(a, a.energy!, energyCo(a)!, {}, () => undefined, 1); for (const b of a.energy!.blocks) { said += b.odds; had += b.truth.layer ? 1 : 0; } }
    expect(said).toBeGreaterThan(80); expect(Math.abs(had - said)).toBeLessThan(26);
  });

  it("drills layer by layer: oil, or a choice to go deeper, or nothing at all", () => {
    let s = start(); quiet(s); block(s, "coast", 2, 150); const cost = layerCost(the(s), 0), money = groupMoney(s);
    s = ok(s, { type: "drill", id: "x" }); expect(money - groupMoney(s)).toBe(cost); expect(the(s).state).toBe("drilling"); no(s, { type: "drill", id: "x" });
    s = only(s, GROUNDS.coast.weeks + 1, quiet); expect(the(s).state).toBe("look"); expect(the(s).layer).toBe(1); expect(the(s).mud).toBeTruthy(); expect(nextOdds(the(s))).toBeLessThan(the(s).odds);
    s = ok(s, { type: "drill", id: "x" }); s = only(s, 5, quiet); expect(the(s).state).toBe("found"); expect(the(s).size).toBe(150); expect(s.energy!.found).toBe(1);
    let d = start(); quiet(d); block(d, "desert", 0); for (let i = 0; i < 3; i++) { d = ok(d, { type: "drill", id: "x" }); d = only(d, 6, (x) => { quiet(x); if (the(x)?.state === "look") the(x).until = x.week + 9; }); }
    expect(d.energy!.blocks).toHaveLength(0); expect(d.energy!.dry).toBe(1); expect(d.energy!.lost).toBeGreaterThan(cost / 4); expect(sum(d)).toBe(0);
  });

  it("a study makes the chance better known, a partner pays and gets half", () => {
    let s = start(); quiet(s); block(s, "deep", 1); const was = the(s).odds;
    s = ok(s, { type: "studyBlock", id: "x" }); s = only(s, 4, quiet); const b = the(s); expect(b.state).toBe("mine"); expect(b.study === "good" ? b.odds > was : b.odds < was).toBe(true); no(s, { type: "studyBlock", id: "x" });
    expect(studyCost(b)).toBeLessThan(layerCost(b, 0));
    const alone = ok(s, { type: "drill", id: "x" }), two = ok(s, { type: "drill", id: "x", partner: true }); expect(the(two).share).toBe(0.5); expect(groupMoney(two)).toBeGreaterThan(groupMoney(alone));
    const half = (fieldPlan(two, the(two), 100).cost * 2) / fieldPlan(alone, the(alone), 100).cost; expect(Math.abs(half - 1)).toBeLessThan(0.04);
  });

  it("a find is worth building on at an ordinary price, not when oil stays cheap, and half of it can go to a partner", () => {
    let s = start(); quiet(s); const b = block(s, "deep", 1, 2_000); Object.assign(b, { state: "found", layer: 1, size: 2_000 });
    for (const ground of Object.keys(GROUNDS) as GroundId[]) { const x = { ground, share: 1 }, p = fieldPlan(s, x, 1_000, "normal", 70 / BARREL); expect(p.total / p.cost, ground).toBeGreaterThan(1.9); expect(p.back! / 52, ground).toBeLessThan(4.5); expect(fieldPlan(s, x, 1_000, "normal", 40 / BARREL).back, ground).toBeUndefined(); }
    const whole = fieldPlan(s, b, 2_000), worth = blockWorth(s, b), money = groupMoney(s); s = ok(s, { type: "shareFind", id: "x" });
    expect(the(s).share).toBe(0.5); expect(groupMoney(s) - money).toBeLessThanOrEqual(worth / 2); expect(groupMoney(s)).toBeGreaterThan(money); expect(Math.abs((fieldPlan(s, the(s), 2_000).cost * 2) / whole.cost - 1)).toBeLessThan(0.04); expect(no(s, { type: "shareFind", id: "x" })).toContain("half"); expect(sum(s)).toBe(0);
  });

  it("pumps until the field is empty, and the books are right all the way", () => {
    let s = start(); quiet(s); block(s, "coast", 1, 100); s = ok(s, { type: "drill", id: "x" }); s = only(s, 6, quiet);
    const plan = fieldPlan(s, the(s), 100, "fast"); s = ok(s, { type: "buildField", id: "x", pace: "fast" }); expect(the(s).paid).toBe(plan.cost);
    s = only(s, plan.weeks + 2, quiet); expect(the(s).state).toBe("pumping"); const first = the(s).last!; expect(first.profit).toBeGreaterThan(0); expect(energyValue(s)).toBeGreaterThan(0);
    // Dear oil brings more, cheap oil can cost money; waiting costs a little and keeps the oil in the ground.
    const at = (price: number, f?: (x: GameState) => void) => { const x = structuredClone(s); f?.(x); return only(x, 1, (y) => { quiet(y); y.oil!.price = price; y.energy!.care = "high"; }); };
    expect(the(at(2)).last!.profit).toBeGreaterThan(first.profit * 1.8); expect(the(at(0.45)).last!.profit).toBeLessThan(first.profit * 0.3);
    const rest = ok(s, { type: "restField", id: "x", rest: true }), waited = only(rest, 10, quiet); expect(the(waited).left).toBe(the(s).left); expect(the(waited).last!.profit).toBeLessThan(0);
    s = only(s, 420, (x) => { quiet(x); x.energy!.care = "high"; }); const e = energyCo(s)!; expect(s.energy!.blocks).toHaveLength(0); expect(e.ledger.fixed_assets).toBe(0); expect(e.ledger.accum_depreciation).toBe(0); expect(sum(s)).toBe(0);
  });

  it("one switch for all fields: on, off for the new ones too, or as the boss sees fit", () => {
    const fields = (n: number): GameState => { const s = start(); quiet(s); s.energy!.nextOffer = s.week + 9_999; s.energy!.blocks = (["desert", "coast", "deep"] as const).slice(0, n).map((ground, i) => ({ ...structuredClone(block(s, ground, 1)), id: `f${i}`, state: "pumping" as const, layer: 1, size: 100, left: 90, pace: "normal" as const, paid: cents(1e9), since: 1, history: [], total: 0 })); return s; };
    const s = fields(3); expect(tapNow(s.energy!)).toBe("open"); expect(no(start(), { type: "setTap", tap: "shut" })).toContain("Nothing"); expect(no(s, { type: "setTap", tap: "boss" })).toContain("Nobody");
    // The amounts are what a week really brings.
    const plan = tapPlan(s), week = (x: GameState) => pumpingFields(only(x, 1, quiet).energy!).reduce((y, b) => y + b.last!.profit, 0), off = ok(s, { type: "setTap", tap: "shut" });
    expect(Math.abs(week(s) / plan.open - 1)).toBeLessThan(0.08); expect(week(off)).toBe(plan.shut); expect(plan.shut).toBeLessThan(0); expect(tapNow(off.energy!)).toBe("shut");
    // One that is ready while everything is off waits too; one you open yourself is yours again.
    const late = structuredClone(off); Object.assign(late.energy!.blocks[2]!, { state: "building", until: late.week }); delete late.energy!.blocks[2]!.rest; const ready = only(late, 1, quiet); expect(ready.energy!.blocks[2]!.state).toBe("pumping"); expect(ready.energy!.blocks[2]!.rest).toBe(true);
    const mixed = ok(off, { type: "restField", id: "f1", rest: false }); expect(tapNow(mixed.energy!)).toBeUndefined(); expect(mixed.energy!.tap).toBeUndefined(); expect(tapNow(ok(mixed, { type: "setTap", tap: "open" }).energy!)).toBe("open");
    // The boss closes when oil is nearly worthless, and does not flutter around the edge.
    const led = ok(ok(s, { type: "hireEnergyBoss", bossId: energyBosses(s)[0]!.id }), { type: "setTap", tap: "boss" }), at = (x: GameState, dollars: number) => only(x, 1, (y) => { quiet(y); y.oil!.price = dollars / BARREL; }), waits = (x: GameState) => pumpingFields(x.energy!).filter((b) => b.rest).length;
    expect(waits(led)).toBe(0); const low = at(led, TAP.shut - 4), between = at(low, TAP.shut + 3), high = at(between, TAP.open + 2); expect([waits(low), waits(between), waits(high), waits(at(high, TAP.shut + 3))]).toEqual([3, 3, 0, 0]); expect(tapNow(low.energy!)).toBe("boss");
    const alone = ok(low, { type: "fireEnergyBoss" }); expect(alone.energy!.tap).toBeUndefined(); expect(tapNow(alone.energy!)).toBe("shut"); expect(sum(high)).toBe(0);
  });

  it("agrees on a price for a year", () => {
    let s = start(); s.oil = { price: 2, past: [] }; const p = oilFix(s); expect(p).toBeLessThan(2); s = ok(s, { type: "fixOil" }); s.oil!.price = 0.6; expect(oilNow(s)).toBe(p); no(s, { type: "fixOil" });
    s.week += 60; expect(oilNow(s)).toBe(0.6); expect(BARREL).toBeGreaterThan(20);
  });

  it("people mind oil and like wind, and that counts in the cafés", () => {
    let dirty = start(); quiet(dirty); block(dirty, "ice", 1, 900); Object.assign(the(dirty), { state: "pumping", size: 900, left: 900, pace: "normal", paid: cents(12e9), since: dirty.week, history: [], share: 1 }); dirty = only(dirty, 80, quiet);
    let clean = start(); quiet(clean); for (const city of ["lisbon", "london"] as CityId[]) for (const kind of ["sun", "wind"] as const) clean = ok(clean, { type: "buildPlant", city, kind }); clean = only(clean, 80, quiet);
    expect(imageGoal(dirty.energy!)).toBeLessThan(PLAIN_IMAGE); expect(dirty.energy!.image).toBeLessThan(0.4); expect(clean.energy!.image).toBeGreaterThan(0.65);
    expect(energyGuests(dirty)).toBeLessThan(0.98); expect(energyGuests(clean)).toBeGreaterThan(1.005); expect(energyGuests(rich())).toBe(1);
  });

  it("wind and sun do best where they belong, and a nuclear plant needs a yes", () => {
    let s = start(); quiet(s); expect(plantPlan(s, "london", "wind").back).toBeGreaterThan(plantPlan(s, "dubai", "wind").back); expect(plantPlan(s, "lisbon", "sun").back).toBeGreaterThan(plantPlan(s, "london", "sun").back); expect(plantIdeas(s)[0]!.back).toBeGreaterThan(0.05); expect(plantIdeas(s)[0]!.back).toBeLessThan(0.16);
    for (let i = 0; i < CITY_POWER.lisbon.fit.sun; i++) s = ok(s, { type: "buildPlant", city: "lisbon", kind: "sun" }); no(s, { type: "buildPlant", city: "lisbon", kind: "sun" });
    expect(no(s, { type: "buildPlant", city: "dubai", kind: "atom" })).toContain("agree"); expect(voteOdds(s, "dubai", 2)).toBeGreaterThan(voteOdds(s, "sydney", 0));
    s = ok(s, { type: "askAtom", city: "dubai", how: 2 }); s.energy!.votes.dubai!.odds = 1; s = only(s, 10, quiet); expect(s.energy!.votes.dubai!.yes).toBe(true); s = ok(s, { type: "buildPlant", city: "dubai", kind: "atom" });
    s = only(s, PLANTS.atom.weeks + 2, quiet); const p = s.energy!.plants.find((x) => x.kind === "atom")!; expect(p.last!.profit).toBeGreaterThan(0); expect(sum(s)).toBe(0);
    const sold = ok(s, { type: "sellPlant", id: p.id }); expect(groupMoney(sold)).toBeGreaterThan(groupMoney(s)); expect(sum(sold)).toBe(0);
    let t = ok(start(), { type: "askAtom", city: "sydney", how: 0 }); t.energy!.votes.sydney!.odds = 0; t = only(t, 10, quiet); expect(no(t, { type: "askAtom", city: "sydney", how: 2 })).toContain("again");
  });

  it("carries the chips of the AI lab, and the planes fly on its oil", () => {
    let s = ok(start(), { type: "foundAi", name: "Lab" } as never); quiet(s); const before = campus(s, "lisbon").room; s = ok(s, { type: "buildPlant", city: "lisbon", kind: "sun" }); s = only(s, 30, quiet);
    expect(chipsOn(s, "lisbon")).toBeGreaterThan(10_000); expect(campus(s, "lisbon").room).toBe(before + chipsOn(s, "lisbon"));
    s = ok(s, { type: "sellPlant", id: s.energy!.plants[0]!.id }); expect(campus(s, "lisbon").room).toBe(before);
  });

  it("asks something now and then, and the boss answers when you don't", () => {
    let s = start(); s = ok(s, { type: "hireEnergyBoss", bossId: energyBosses(s)[2]!.id }); block(s, "coast", 1, 400); Object.assign(the(s), { state: "pumping", size: 400, left: 400, pace: "normal", paid: cents(6e9), since: s.week, history: [] });
    s = ok(s, { type: "buildPlant", city: "london", kind: "wind" }); let asked = 0; const kinds = new Set<string>();
    s = only(s, 330, (x) => { const m = energyMoment(x); if (m) { asked++; kinds.add(x.energy!.ask!.kind); expect(m.options.length).toBeGreaterThan(1); if (x.week % 3 === 0) { const i = m.options.findIndex((o) => !o.off); const r = applyInstant(x, [{ type: "answerEnergy", pick: i }]); expect(r.warnings).toEqual([]); expect(sum(r.state)).toBe(0); } } });
    expect(asked).toBeGreaterThan(15); expect(kinds.size).toBeGreaterThan(4); expect(sum(s)).toBe(0);
  });

  it("lives in the whole group: weeks go by, it can be sold, and it pays dividends", () => {
    let s = start(); s = ok(s, { type: "buildPlant", city: "lisbon", kind: "sun" }); const b = s.energy!.blocks[0]!; s = ok(s, { type: "buyBlock", id: b.id }); s = ok(s, { type: "drill", id: b.id });
    for (let i = 0; i < 30; i++) { s = resolveWeek(s, []).state; expect(sum(s), `week ${s.week}`).toBe(0); }
    expect(s.energy!.history).toHaveLength(30); expect(energyRank(s.energy!)).toBeLessThanOrEqual(ENERGY_FIRMS.length + 1); energyUpstream(s); expect(sum(s)).toBe(0);
    expect(drillWorth(s, { ...b, state: "mine", layer: 0 })).toBeTypeOf("number"); expect(blockWorth(s, { ...b, state: "mine" })).toBeGreaterThanOrEqual(0); expect(expected(b, 2)).toBeGreaterThan(expected(b, 0));
  });
});
