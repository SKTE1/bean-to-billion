import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, PLANS, SCENE_WEEKS, SERVICES, SERVICE_WEEKS, USUAL_RIVAL, answerStores, applyInstant, chainWeek, chains, groupMoney, inboxItems, newGame, post, resolveWeek, rivalGoal, rivalTakes, serviceCost, serviceGain, servicesFor, storeBosses, storeCo, storeMoment, takenOver, wantsService,
  type Decision, type GameState, type SceneKind, type ServiceId,
} from "../src/index";

const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);
const act = (s: GameState, ...d: Decision[]) => applyInstant(s, d);
/** Two chains in one city, with a boss. */
function shops(): GameState {
  let s = newGame({ seed: 11, startCity: "madrid", playerName: "T", companyName: "Bean" });
  s = resolveWeek(s, []).state;
  post(s.entities[s.mainCompanyId]!, [["cash", 900_000_000_00], ["equity_capital", -900_000_000_00]]);
  s = act(s, { type: "foundStores", name: "Test Stores" }, { type: "buyChain", chainId: "madrid-food" }, { type: "buyChain", chainId: "madrid-home" }).state;
  s = act(s, { type: "hireStoreBoss", bossId: storeBosses(s)[0]!.id }).state;
  expect(takenOver(s).length).toBe(2);
  return s;
}
const KINDS: SceneKind[] = ["war", "pay", "supplier", "rivalsale", "theft", "warehouse", "online", "hype", "tired", "headhunt", "film", "station", "deal", "newcomer", "sunday", "fridge", "mouse", "parking", "lottery", "grandma", "music", "tomorrow"];

describe("life of a chain you took over", () => {
  it("gives every chain a rival that grows where people don't love your stores, and takes shoppers", () => {
    let s = shops(); s.storeGroup!.nextScene = 99_999;
    for (let i = 0; i < 60; i++) s = resolveWeek(s, []).state;
    const c = s.chains!["madrid-food"]!;
    expect(c.rival!.strength).toBeGreaterThan(0.15);
    expect(rivalGoal(s, { ...c, liked: 0.3 })).toBeGreaterThan(rivalGoal(s, { ...c, liked: 0.9 }));
    expect(rivalTakes(s, c, { rival: 0.8 })).toBeGreaterThan(rivalTakes(s, c, { rival: 0.2 }));
    expect(chainWeek(s, c, { rival: 0.8 }).profit).toBeLessThan(chainWeek(s, c, { rival: 0 }).profit);
    // Chains of others have none, and yours are free of it again once they are sold.
    expect(chains(s).filter((x) => x.since === undefined).every((x) => !x.rival)).toBe(true);
    s = act(s, { type: "sellChain", chainId: c.id }).state;
    expect(s.chains![c.id]!.rival).toBeUndefined();
  });

  it("does what the page says when your stores offer something new, two things at most", () => {
    let s = shops(); s.storeGroup!.nextScene = 99_999; const id = "madrid-food", c = s.chains![id]!, all = servicesFor("food");
    expect(all.length).toBeGreaterThanOrEqual(4);
    const best = all.map((x) => ({ x, gain: serviceGain(s, c, x) })).sort((a, b) => b.gain - a.gain)[0]!, before = groupMoney(s);
    let r = act(s, { type: "addService", chainId: id, service: best.x });
    expect(r.warnings).toEqual([]); expect(before - groupMoney(r.state)).toBe(serviceCost(c, best.x));
    s = r.state; expect(act(s, { type: "addService", chainId: id, service: all.find((x) => x !== best.x)! }).warnings.length).toBe(1);
    for (let i = 0; i < SERVICE_WEEKS; i++) s = resolveWeek(s, []).state;
    expect(s.chains![id]!.services).toEqual([best.x]);
    s.chains![id]!.services = all.slice(0, 2); s.chains![id]!.adding = undefined;
    expect(act(s, { type: "addService", chainId: id, service: all[2]! }).warnings.length).toBe(1);
    r = act(s, { type: "addService", chainId: id, service: all[2]!, instead: all[0]! }); expect(r.warnings).toEqual([]); expect(r.state.chains![id]!.services).toEqual([all[1]]);
    expect(act(s, { type: "addService", chainId: id, service: "treat" }).warnings.length).toBe(1);
    expect(act(s, { type: "dropService", chainId: id, service: all[1]! }).state.chains![id]!.services).toEqual([all[0]]);
    expect(sum(s)).toBe(0);
  });

  it("makes no service the best everywhere: shoppers of every city want something else", () => {
    const s = shops(), best = new Set<ServiceId>(), wants = new Set<string>(); let bad = 0, n = 0;
    for (const c of chains(s)) { const mine = { ...c, since: 0, rival: { name: "x", strength: USUAL_RIVAL } }, list = servicesFor(c.kind).map((x) => ({ x, years: serviceCost(mine, x) / (52 * serviceGain(s, mine, x)) })); for (const x of list) { n++; if (x.years < 0 || x.years > 5) bad++; wants.add(wantsService(s, c, x.x)); } best.add([...list].sort((a, b) => serviceGain(s, mine, b.x) - serviceGain(s, mine, a.x))[0]!.x); }
    expect(best.size).toBeGreaterThanOrEqual(4); expect([...wants].sort()).toEqual(["few", "many", "some"]);
    // Some are a bad idea, most are not.
    expect(bad).toBeGreaterThan(n * 0.05); expect(bad).toBeLessThan(n * 0.6);
    expect(Object.keys(SERVICES).length).toBe(9);
  });

  it("lets the boss work for something else, with its good and its bad side", () => {
    const s = shops(), c = s.chains!["madrid-food"]!, on = (plan: keyof typeof PLANS) => act(s, { type: "setStorePlan", plan }).state;
    expect(chainWeek(on("earn"), c).profit).toBeGreaterThan(chainWeek(on("steady"), c).profit);
    expect(rivalGoal(on("earn"), c)).toBeGreaterThan(rivalGoal(on("loved"), c));
    expect(PLANS.grow.batch).toBeGreaterThan(PLANS.steady.batch); expect(PLANS.earn.batch).toBe(0);
    const none = structuredClone(s); none.storeGroup!.boss = null; expect(act(none, { type: "setStorePlan", plan: "grow" }).warnings.length).toBe(1);
  });

  it("has a good answer to every question: each one costs what it says, and the books stay right", () => {
    const base = shops();
    for (const kind of KINDS) for (let pick = 0; pick < 3; pick++) {
      const s = structuredClone(base), c = s.chains!["madrid-food"]!;
      s.week = 200; c.stores = 14; c.look = 0.5; c.liked = 0.6; c.ownBrand = 0.2; c.rival = { name: "Rival", strength: 0.5 }; s.storeGroup!.boss!.skill = 0.8; s.storeGroup!.boss!.since = 0;
      s.storeGroup!.scene = { kind, chainId: c.id, week: s.week, until: s.week + SCENE_WEEKS, n: 4 };
      const m = storeMoment(s)!; expect(m, kind).toBeTruthy(); expect(m.options.length).toBe(3); expect(m.quiet).toBeLessThan(3);
      const o = m.options[pick]!, before = groupMoney(s), r = act(s, { type: "answerStores", pick });
      if (o.off) { expect(r.warnings.length).toBe(1); continue; }
      expect(r.warnings, `${kind} ${pick}`).toEqual([]);
      expect(sum(r.state)).toBe(0); expect(r.state.storeGroup!.scene).toBeUndefined();
      const spent = before - groupMoney(r.state);
      if (kind !== "deal" && !(kind === "tired" && pick === 0)) expect(spent, `${kind} ${pick}`).toBe(o.cost ?? 0);
      const next = resolveWeek(r.state, []).state; expect(sum(next)).toBe(0); for (const x of takenOver(next)) expect(Number.isFinite(x.history.at(-1)!.profit)).toBe(true);
    }
  });

  it("asks something every month or two, tells you, and the boss decides when you say nothing", () => {
    let s = shops(), asked = 0, told = false; const kinds = new Set<string>();
    for (let i = 0; i < 100; i++) {
      s = resolveWeek(s, []).state; const x = s.storeGroup!.scene;
      if (x && x.week === s.week - 1 || x && x.week === s.week) { if (!kinds.has(`${x.kind}${x.week}`)) { asked++; kinds.add(`${x.kind}${x.week}`); } told ||= inboxItems(s).some((y) => y.id === `scene:${x.week}`); }
    }
    expect(told).toBe(true); expect(asked).toBeGreaterThanOrEqual(8); expect(asked).toBeLessThanOrEqual(20);
    expect(sum(s)).toBe(0); expect(storeCo(s)).toBeTruthy();
    const none = structuredClone(s); delete none.storeGroup!.scene; expect(answerStores(none, storeCo(none)!, 0, () => undefined)).toMatch(/settled/);
  });
});
