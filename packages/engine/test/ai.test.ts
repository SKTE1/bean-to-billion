import { describe, expect, it } from "vitest";
import { modelStep, scoreRange, SUBLET_WEEK, apiShare, chipWear, datacenterUse, idleChips, labBooks, nextModel, researchPerWeek, subletChips, weeksToFinish } from "../src/ai";
import { AI_JOBS, aiWeek, jobsNow, nextJob, waysToSell, CHIEF_PAY, CHIP_PART, GPU_OWN_RUN, GPU_RENT_WEEK, chiefRents, chipNeed, researchLevel, ideasWanted, labTeamPlan, teamBudget, execLevel, aiMarket, oldAiMarket, ACCOUNTS, aiBlocked, aiCandidates, aiCo, aiValue, applyInstant, bidLeaves, bidsFor, groupCoValue, onSale, saleWaits, bestModel, expectedScore, migrateState, newGame, post, resolveWeek, valuation, type GameState } from "../src";

const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);
const LOG: string[] = [];

function rich(): GameState {
  const s = newGame({ seed: 11, startCity: "lisbon", playerName: "T", companyName: "Bean" });
  post(s.entities[s.mainCompanyId]!, [["cash", 600_000_000_00], ["equity_capital", -600_000_000_00]]);
  return s;
}

describe("AI lab", () => {
  it("the world market grows fast at first and calms down later", () => {
    const at = (week: number) => aiMarket({ week } ), year = (w: number) => at(w + 52) / at(w) - 1;
    expect(year(26)).toBeGreaterThan(0.25);
    expect(year(26 + 520)).toBeLessThan(0.12);
    expect(at(5000) / at(0)).toBeLessThan(13);
    // A game with a lab from before keeps the market it had until the calmer growth catches up.
    const s = newGame({ seed: 1, startCity: "paris", playerName: "T", companyName: "Bean" });
    s.schemaVersion = 35; s.week = 426; s.ai = {} as never;
    const floor = migrateState(s).aiMarketFloor!;
    expect(floor).toBe(oldAiMarket(426));
    expect(aiMarket({ week: 427, aiMarketFloor: floor })).toBe(floor);
    expect(aiMarket({ week: 1500, aiMarketFloor: floor })).toBe(at(1500));
  });

  it("unlocks at a $150M company", () => {
    const s = newGame({ seed: 7, startCity: "lisbon", playerName: "T", companyName: "Bean" });
    expect(aiBlocked(s, valuation(s).equity)).toMatch(/worth/);
    expect(aiBlocked(rich(), valuation(rich()).equity)).toBeNull();
  });

  it("always has someone for the chair of Chief Scientist, also when you hired the whole list as researchers", () => {
    let s = applyInstant(rich(), [{ type: "foundAi", name: "Bean AI", capital: 300_000_000_00 }]).state;
    s = applyInstant(s, aiCandidates(s).map((c) => ({ type: "hireResearcher" as const, candidateId: c.id }))).state;
    // A game from before the headhunter looked for chiefs.
    delete s.ai!.chiefs; delete s.ai!.chiefWeek;
    s = migrateState(s);
    expect(aiCandidates(s)).toEqual([]);
    const { least } = execLevel(valuation(s).equity), chiefs = s.ai!.chiefs!;
    expect(chiefs.length).toBe(3);
    expect(new Set(chiefs.map((c) => c.name)).size).toBe(3);
    for (const c of chiefs) expect(c.skill).toBeGreaterThanOrEqual(least);
    // Someone from the own team, for half more pay.
    const own = s.ai!.researchers[2]!;
    s = applyInstant(s, [{ type: "hireResearcher", candidateId: own.id, scientist: true }]).state;
    expect(s.ai!.scientist).toMatchObject({ id: own.id, salaryWeek: Math.round(own.salaryWeek * CHIEF_PAY) });
    expect(s.ai!.researchers.length).toBe(4);
    // Someone from outside instead: the old chief goes back to the team for the old pay.
    s = applyInstant(s, [{ type: "hireResearcher", candidateId: chiefs[0]!.id, scientist: true }]).state;
    expect(s.ai!.scientist).toMatchObject({ id: chiefs[0]!.id, salaryWeek: chiefs[0]!.salaryWeek });
    expect(Math.abs(s.ai!.researchers.find((r) => r.id === own.id)!.salaryWeek - own.salaryWeek)).toBeLessThanOrEqual(1);
    expect(s.ai!.chiefs!.length).toBe(2);
    s = resolveWeek(s, []).state;
    expect(s.ai!.chiefs!.length).toBe(3);
  });

  /** A lab with a chief and four people, half a year on. */
  function led(patch: { chiefTeam?: boolean; chiefChips?: boolean }, weeks = 26) {
    let s = applyInstant(rich(), [{ type: "foundAi", name: "Bean AI" }]).state;
    s = applyInstant(s, [{ type: "hireResearcher", candidateId: s.ai!.chiefs![0]!.id, scientist: true }, ...aiCandidates(s).slice(0, 4).map((c) => ({ type: "hireResearcher" as const, candidateId: c.id })), { type: "setAi", patch: { gpusRented: 500, ...patch } }]).state;
    const team = s.ai!.researchers.map((r) => r.id);
    for (let i = 0; i < weeks; i++) {
      s = resolveWeek(s, []).state;
      if (chiefRents(s.ai!)) expect(s.ai!.gpusRented * GPU_RENT_WEEK).toBeLessThanOrEqual(Math.max(500_000_00, CHIP_PART * Math.max(...s.ai!.history.map((k) => k.apiRevenue + k.dealRevenue))));
    }
    return { s, a: s.ai!, team };
  }

  it("lets the chief build the team and rent the chips, within a budget, and leaves both alone when you switch it off", () => {
    const on = led({}), off = led({ chiefTeam: false, chiefChips: false });
    expect(on.a.researchers.length).toBeGreaterThan(4);
    expect(on.a.researchers.reduce((x, r) => x + r.salaryWeek, 0)).toBeLessThanOrEqual(teamBudget(on.s, on.a) * 1.1); // a swap may go a tenth over it
    expect(on.a.gpusRented).not.toBe(500);
    expect(on.a.models.length).toBeGreaterThan(0);
    expect(off.a.researchers.map((r) => r.id)).toEqual(off.team);
    expect(off.a.gpusRented).toBe(500);
    expect(off.a.lastMove ?? off.a.lastChips).toBeUndefined();
    expect(sum(on.s)).toBe(0);
  });

  it("the chief keeps replacing people who fall behind, also over the pay limit, and a bigger fleet gets a bigger team", () => {
    const { s, a } = led({}, 8), low = { id: "low", name: "Weak Link", skill: 0.2, specialty: "scale" as const, salaryWeek: 45_000_00 };
    a.history = Array.from({ length: 8 }, (_, i) => ({ week: i, apiRevenue: 3_000_000_00, dealRevenue: 0, licenseRevenue: 0, share: 0.1, demandUsed: 1, profit: 0, gpus: 500, servingGpus: 500, trainingGpus: 0 }));
    // Twenty dear people: far over the limit, so nobody new comes on top, but the weak one is swapped for someone who costs no more.
    a.researchers = [low, ...Array.from({ length: 20 }, (_, i) => ({ id: `d${i}`, name: `Dear ${i}`, skill: 0.95, specialty: "scale" as const, salaryWeek: 90_000_00 }))];
    expect(a.researchers.reduce((x, r) => x + r.salaryWeek, 0)).toBeGreaterThan(teamBudget(s, a)); expect(labTeamPlan(s)!.text).toContain("Weak Link");
    let n = s; for (let i = 0; i < 6; i++) n = resolveWeek(n, []).state;
    expect(n.ai!.researchers.some((r) => r.id === "low")).toBe(false); expect(n.ai!.researchers.length).toBe(21);
    expect(n.ai!.moves!.some((m) => m.left?.name === "Weak Link" && m.came.skill > 0.2)).toBe(true);
    const wants = (gpusRented: number) => ideasWanted({ ...a, gpusRented, datacenters: [] }); expect([wants(0), wants(4_000), wants(100_000)]).toEqual([16, 16, 40]); expect(wants(20_000)).toBeGreaterThan(20);
    // Switched off, nobody touches the team and the page says nothing about plans.
    const off = applyInstant(s, [{ type: "setAi", patch: { chiefTeam: false } }]).state; expect(labTeamPlan(off)).toBeNull(); expect(resolveWeek(off, []).state.ai!.researchers.map((r) => r.id)).toEqual(a.researchers.map((r) => r.id));
  });

  it("draws better people as the lab is worth more, and says when you need more chips", () => {
    const { s, a } = led({ chiefTeam: false, chiefChips: false }, 5), small = researchLevel(s);
    a.history = Array.from({ length: 8 }, (_, i) => ({ week: i, apiRevenue: 10_000_000_00, dealRevenue: 0, licenseRevenue: 0, share: 0.1, demandUsed: 1, profit: 0, gpus: 500, servingGpus: 500, trainingGpus: 0 }));
    expect(aiValue(s)).toBeGreaterThan(200_000_000_00);
    expect(researchLevel(s).least).toBeGreaterThan(small.least + 0.2);
    // No model: chips for customers do nothing, so train with all of them.
    a.training = { size: "small", gpuWeeks: 5000, done: 0, spent: 0, started: 0, focus: "scale", research: 0 }; a.trainShare = 0.6;
    expect(chipNeed(s)).toMatchObject({ advice: "train", chips: 200 });
    // A good model: more customers than 500 chips can serve. Exactly the advice is enough, far more is too much.
    a.training = null; a.models = [{ id: "m", name: "M", score: 80, week: 0, efficiency: 1, safety: 0.5 }];
    const need = chipNeed(s);
    expect(need.advice).toBe("more"); expect(need.gain).toBeGreaterThan(0);
    a.gpusRented += need.chips; expect(chipNeed(s).advice).toBe("enough");
    a.gpusRented *= 2; expect(chipNeed(s).advice).toBe("less");
  });

  it("hires, trains, releases, sells API access, licenses to the group and can be sold", () => {
    let s = rich();
    s = applyInstant(s, [{ type: "foundAi", name: "Bean AI", capital: 300_000_000_00 }]).state;
    expect(aiCo(s)).toBeTruthy();
    const cands = aiCandidates(s);
    s = applyInstant(s, [{ type: "hireResearcher", candidateId: cands[0]!.id, scientist: true }, ...cands.slice(1).map((c) => ({ type: "hireResearcher" as const, candidateId: c.id }))]).state;
    expect(s.ai!.scientist).toBeTruthy();
    expect(s.ai!.researchers.length).toBe(4);
    s = applyInstant(s, [{ type: "setAi", patch: { gpusRented: 4000, license: true } }, { type: "buildDatacenter", city: "lisbon", gpus: 2000 }]).state;
    const start = s.week;
    for (let i = 0; i < 6; i++) s = resolveWeek(s, []).state;
    for (const c of aiCandidates(s).slice(0, 3)) s = applyInstant(s, [{ type: "hireResearcher", candidateId: c.id }]).state;
    for (let i = 0; i < 100 && !bestModel(s); i++) s = resolveWeek(s, []).state;
    const m1 = bestModel(s)!;
    expect(m1).toBeTruthy();
    LOG.push(`first model ${m1.name} ${m1.score} after ${m1.week - start} wk; rivals ${s.ai!.rivals.map((r) => r.score).join(",")}; expected frontier ${expectedScore(s.ai!, "frontier")}`);
    for (let i = 0; i < 104; i++) {
      s = resolveWeek(s, []).state;
      const offer = s.ai?.deals.find((d) => d.status === "offer");
      if (offer) s = applyInstant(s, [{ type: "answerDeal", dealId: offer.id, accept: true }]).state;
    }
    const a = s.ai!;
    const y = a.history.slice(-52);
    const M = (c: number) => `$${Math.round(c / 1e8)}M`;
    LOG.push(`after 2y: models ${a.models.map((m) => m.score).join(",")}; rivals ${a.rivals.map((r) => r.score).join(",")}; gpus ${a.history.at(-1)!.gpus}; api/yr ${M(y.reduce((x, k) => x + k.apiRevenue, 0))}; deals/yr ${M(y.reduce((x, k) => x + k.dealRevenue, 0))}; profit/yr ${M(y.reduce((x, k) => x + k.profit, 0))}; share ${y.at(-1)!.share}; value ${M(aiValue(s))}; cash ${M(aiCo(s)!.ledger.cash)}; deals ${a.deals.length}`);
    expect(a.models.length).toBeGreaterThan(1);
    // Renting far more chips than you can sell makes the lab worth less, not more.
    const busy = structuredClone(s); for (const k of busy.ai!.history) k.apiRevenue *= 8; busy.ai!.models.at(-1)!.score = 90;
    const crammed = structuredClone(busy); crammed.ai!.gpusRented = 60_000;
    expect(aiValue(crammed)).toBeLessThan(aiValue(busy));
    expect(sum(s)).toBe(0);
    // Nobody calls before you put it up for sale, and then any number of buyers can bid at once.
    for (let i = 0; i < 30; i++) s = resolveWeek(s, []).state;
    expect(s.bids ?? []).toEqual([]);
    s = applyInstant(s, [{ type: "offerCompany", kind: "ai", on: true }]).state;
    expect(saleWaits(s, "ai")).toBeNull();
    let open = 0;
    for (let i = 0; i < 300 && open < 2; i++) { s = resolveWeek(s, []).state; open = Math.max(open, bidsFor(s, "ai").length); }
    expect(open).toBeGreaterThanOrEqual(2);
    // Take it off the market and the offers are gone.
    const off = applyInstant(s, [{ type: "offerCompany", kind: "ai", on: false }]).state;
    expect([bidsFor(off, "ai").length, onSale(off, "ai")]).toEqual([0, false]);
    const bid = bidsFor(s, "ai")[0]!;
    expect(bid.price).toBeLessThan(groupCoValue(s, "ai") * 1.8);
    const cash = s.entities[s.mainCompanyId]!.ledger.cash, keeps = bidLeaves(s, bid);
    s = applyInstant(s, [{ type: "answerBid", bidId: bid.id, accept: true }]).state;
    expect(bidsFor(s, "ai").length).toBe(0);
    expect(s.sold?.at(-1)?.buyer).toBe(bid.buyer);
    expect(s.ai).toBeUndefined();
    expect(s.onSale?.ai).toBeUndefined();
    expect(s.entities[s.mainCompanyId]!.ledger.cash).toBe(cash + bid.price - keeps.tax); // the tax is paid on the spot, not as a surprise next week
    expect(keeps.tax).toBeGreaterThan(0);
    expect(keeps.left).toBe(bid.price - keeps.tax - keeps.cash);
    expect(sum(s)).toBe(0);
    s = resolveWeek(s, []).state;
  });
});

describe("a very big lab", () => {
  const ALL = 100_000;
  /** A lab with nine models of its own, rivals far ahead, a chief and a hundred thousand own chips. */
  function big(gpus = ALL, researchPoints = 100): GameState {
    let s = applyInstant(rich(), [{ type: "foundAi", name: "Bean AI" }]).state;
    s = applyInstant(s, [{ type: "hireResearcher", candidateId: s.ai!.chiefs![0]!.id, scientist: true }, ...aiCandidates(s).slice(0, 4).map((c) => ({ type: "hireResearcher" as const, candidateId: c.id }))]).state;
    const a = s.ai!;
    a.models = [57, 68, 73, 74.5, 76, 81, 88, 94, 95].map((score, i) => ({ id: `m${i}`, name: `B-${i}`, score, week: i, efficiency: 1.2, safety: 0.5 }));
    [117, 108, 110, 105].forEach((x, i) => { a.rivals[i]!.score = x; });
    a.datacenters = [{ id: "dc1", city: "lisbon", gpus, status: "online", cost: 0, depreciated: 0 }];
    Object.assign(a, { researchPoints, training: null, gpusRented: 0, focus: "reasoning", apiPrice: 0.5 });
    return s;
  }

  it("is not stuck under a ceiling: bigger runs, more ideas and every record make a better model", () => {
    const a = big().ai!;
    // A run that is too small for a leap still builds on the best model: a small step.
    expect(expectedScore(a, "frontier")).toBeCloseTo(95 + modelStep("frontier", "reasoning", 100), 0); expect(expectedScore(a, "frontier")).toBeLessThan(96);
    expect(expectedScore(a, "giant")).toBeGreaterThan(98);
    expect(expectedScore(a, "record")).toBeGreaterThan(105);
    expect(expectedScore(a, "record", "reasoning", 1600)).toBeGreaterThan(expectedScore(a, "record", "reasoning", 400) + 2);
    const more = structuredClone(a), farm = structuredClone(a);
    more.models.push({ ...a.models[8]!, id: "x", score: 100 });
    for (let i = 0; i < 20; i++) farm.models.push({ ...a.models[0]!, id: `f${i}`, score: 60 });
    expect(expectedScore(more, "record")).toBeCloseTo(expectedScore(a, "record") + 1, 5);
    expect(expectedScore(farm, "record")).toBe(expectedScore(a, "record"));
  });

  it("lets the chief start the biggest run on its own chips, without renting more", () => {
    let s = big();
    expect(nextModel(s)).toMatchObject({ size: "record", waits: "no", beat: 95 });
    expect(idleChips(s)).toBeGreaterThan(80_000);
    s = resolveWeek(s, []).state;
    expect(s.ai!.training?.size).toBe("record");
    expect(s.ai!.gpusRented).toBe(0);
    expect(nextModel(s)).toBeNull();
    expect(weeksToFinish(s.ai!)).toBeLessThan(26);
  });

  it("says what the next model waits for", () => {
    const small = nextModel(big(3000))!;
    expect(small.waits).toBe("ideas");
    expect(small.score).toBeLessThan(small.beat + 1);
    expect(small.bigger).toMatchObject({ size: "giant", chips: 27_000 });
    const top = big(); top.ai!.models.push({ ...top.ai!.models[8]!, id: "x", score: 112 }); top.ai!.researchPoints = 40;
    const wait = nextModel(top)!;
    expect(wait.waits).toBe("ideas");
    expect(wait.bigger).toMatchObject({ size: "colossal", chips: 500_000 });
    expect(wait.weeks).toBeGreaterThan(0);
    const later = structuredClone(top); later.ai!.researchPoints += wait.weeks! * researchPerWeek(later.ai!);
    expect(nextModel(later)!.waits).not.toBe("ideas");
  });

  it("always takes a step: a new model is better than the one it builds on, also with bad luck", () => {
    let worst = Infinity, sum = 0, hoped = 0; const n = 40;
    for (let i = 0; i < n; i++) {
      let s = big(100_000, 1000); s.rng.demand = [i * 7919 + 1, i * 104_729 + 2, 3, i + 4]; const a = s.ai!; a.models.push({ ...a.models[8]!, id: "x", score: 122 }); a.rivals.forEach((r) => { r.score = 124; });
      a.training = { size: "record", gpuWeeks: 2_000_000, done: 1_999_999, spent: 0, started: 0, focus: "reasoning", research: 1000 };
      const [lo, hi] = scoreRange(a, "record", "reasoning", 1000); s = resolveWeek(s, []).state; const m = s.ai!.models.at(-1)!;
      expect(m.was).toBe(122); expect(m.size).toBe("record"); expect(m.ideas).toBe(1000); expect(lo).toBeGreaterThan(122); expect(hi).toBeLessThan(128); worst = Math.min(worst, m.score); sum += m.score; hoped = m.hoped!;
    }
    expect(worst).toBeGreaterThan(122.5); expect(Math.abs(sum / n - hoped)).toBeLessThan(0.6); expect(hoped).toBeGreaterThan(125);
    // A game from before, with a last model worse than the one before it: it gets its step.
    const old = big(100_000, 1000); old.ai!.models.push({ ...old.ai!.models[8]!, id: "x", score: 121.9, week: 100 }, { ...old.ai!.models[8]!, id: "y", score: 121.8, week: 200 }); old.schemaVersion = 46; delete old.ai!.jobs;
    const up = migrateState(old).ai!.models.at(-1)!; expect(up.score).toBeGreaterThan(122.5); expect(up.score).toBeLessThan(127); expect(up.was).toBe(121.9);
  });

  it("can do more with a better model: new customers, for those who can do it", () => {
    let s = big(), a = s.ai!; a.jobs = {}; a.models.push({ ...a.models[8]!, id: "x", score: 112 }); a.rivals.forEach((r) => { r.score = 103; });
    s = resolveWeek(s, []).state; a = s.ai!; expect(Object.keys(a.jobs!)).toEqual(["code"]); const at = a.jobs!.code!, first = jobsNow(s)[0]!; expect(first.can).toBe(true); expect(first.share).toBeGreaterThan(0.6);
    // It grows over the years, never above what the world has for it.
    const later = { ...s, week: at + 300 }, grown = jobsNow(later)[0]!; expect(grown.demand).toBeGreaterThan(first.demand * 10); expect(grown.world).toBeLessThanOrEqual(AI_JOBS[0]!.world);
    expect(aiWeek(later).demand).toBeGreaterThan(aiWeek(later).basic); expect(jobsNow(later)[1]!.demand).toBe(0); expect(nextJob(s)!.id).toBe("office");
    // Others who get there take their part, and a lab that can't do it gets nothing.
    const busy = structuredClone(later); busy.ai!.rivals.forEach((r) => { r.score = 112; }); expect(jobsNow(busy)[0]!.share).toBeLessThan(0.4);
    const weak = structuredClone(later); weak.ai!.models = weak.ai!.models.map((m) => ({ ...m, score: Math.min(m.score, 100) })); expect(jobsNow(weak).every((j) => j.demand === 0)).toBe(true); expect(aiWeek(weak).demand).toBe(aiWeek(weak).basic);
    // What would bring more, the most first.
    const ways = waysToSell(later); expect(ways.length).toBeGreaterThan(0); expect(ways.map((x) => x.gain)).toEqual([...ways.map((x) => x.gain)].sort((x, y) => y - x)); expect(ways.some((x) => x.id === "job" && x.job!.id === "office")).toBe(true);
  });

  it("rents out idle chips until they are needed, and the books say what is only wear", () => {
    const s = big(); s.ai!.models.push({ ...s.ai!.models[8]!, id: "x", score: 112 }); s.ai!.researchPoints = 20; Object.assign(s.ai!.datacenters[0]!, { cost: 3_266_000_000_00, depreciated: 0 }); // the next model waits for ideas
    const idle = idleChips(s), out = subletChips(s); expect(out).toBeGreaterThan(50_000); expect(out).toBeLessThanOrEqual(idle);
    const r = resolveWeek(s, []).state, b = labBooks(r)!, k = r.ai!.history.at(-1)!, no = resolveWeek(applyInstant(s, [{ type: "setAi", patch: { sublet: false } }]).state, []).state, nb = labBooks(no)!;
    expect(k.sublet).toBeGreaterThan(50_000); expect(b.sublet).toBe(k.sublet! * SUBLET_WEEK); expect(nb.sublet).toBe(0); expect(b.profit - nb.profit).toBe(b.sublet);
    // Money first, then the wear: together the profit.
    expect(b.customers + b.contracts + b.companies + b.sublet - b.people - b.power - b.rent).toBe(b.cash); expect(b.cash - b.wear).toBe(b.profit); expect(b.wear).toBe(Math.round(3_266_000_000_00 / 208));
    expect(ACCOUNTS.reduce((x, q) => x + aiCo(r)!.ledger[q], 0)).toBe(0);
    // A run needs them: nobody else has them any more.
    const busy = big(); expect(resolveWeek(resolveWeek(busy, []).state, []).state.ai!.history.at(-1)!.sublet).toBe(0);
    // Without a chief you say so yourself, and rented chips are never rented out.
    const alone = structuredClone(s); alone.ai!.scientist = null; expect(subletChips(alone)).toBe(0); alone.ai!.sublet = true; expect(subletChips(alone)).toBe(out); alone.ai!.gpusRented = 5000; expect(subletChips(alone)).toBe(out);
    // It never pays for a chip: building to rent out loses.
    expect(SUBLET_WEEK).toBeLessThan(GPU_OWN_RUN + chipWear("lisbon", 25_000) / 25_000);
  });

  it("says before you build what a datacenter will do", () => {
    const s = big(), u = datacenterUse(s, "lisbon", 25_000); expect(u.never).toBe(true); expect(u.idle).toBe(25_000); expect(u.costs).toBe(25_000 * GPU_OWN_RUN + chipWear("lisbon", 25_000)); expect(u.sublet).toBe(25_000 * SUBLET_WEEK);
    const half = datacenterUse(big(60_000), "lisbon", 25_000); expect(half.never).toBe(false); expect(half.run.size).toBe("record"); expect(half.run.then).toBeLessThan(half.run.now);
    // Who rents chips all the time saves with chips of their own, also when customers need none of them.
    const renter = big(); renter.ai!.history = Array.from({ length: 26 }, (_, week) => ({ week, apiRevenue: 0, dealRevenue: 0, licenseRevenue: 0, share: 0, demandUsed: 1, profit: 0, gpus: 0, servingGpus: 0, trainingGpus: 0, rent: week % 2 ? 60_000 * GPU_RENT_WEEK : 0 }));
    const less = datacenterUse(renter, "lisbon", 25_000); expect(less).toMatchObject({ rented: 30_000, never: false }); expect(less.saves).toBe(25_000 * GPU_RENT_WEEK - less.costs);
    // A full app wants chips too, and the page for building says the same as the page for sales.
    const app = big(); app.ai!.app = { name: "Ask", since: 0, ready: 0, users: 40_000_000, price: "fair", push: "big", chips: 1000 };
    const asks = datacenterUse(app, "lisbon", 25_000); expect(asks.app).toBeGreaterThan(0); expect(asks.wanted - u.wanted).toBeGreaterThanOrEqual(asks.app); expect(waysToSell(app).some((x) => x.id === "appChips")).toBe(true);
    const few = big(100), need = datacenterUse(few, "lisbon", 1000); expect(chipNeed(few).customers).toBeGreaterThan(1100); expect(need.idle).toBe(0); expect(1000 * GPU_RENT_WEEK).toBeGreaterThan(need.costs);
  });

  it("wins less with a low price as it gets bigger, but never fewer customers with a better model", () => {
    const s = big(), gain = (score: number) => apiShare(s, score, 0.5) / apiShare(s, score, 1);
    expect(gain(80)).toBeGreaterThan(2.8);
    expect(gain(118)).toBeLessThan(1.4);
    let last = 0;
    for (let score = 60; score <= 140; score += 0.5) { const x = apiShare(s, score, 0.5); expect(x).toBeGreaterThanOrEqual(last); last = x; }
  });
});

