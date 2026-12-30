import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, BLOC_IDS, CALLS, CRISIS_KINDS, MEGA, applyInstant, askText, cents, crisisMoment, energyMoment, groupMoney, labMoment, megaMoment, newGame, post, probeMoment, projectOf, resolveWeek, stateMoment,
  labelFor, type Block, type CrisisKind, type Decision, type GameState,
} from "../src/index";
import { ART } from "../../app/src/ui/iconArt";
import { AIR_ASKS } from "../src/airasks";
import { LAB_ASKS } from "../src/aiasks";
import { STORE_SCENES } from "../src/chainlife";
import { tickCrises } from "../src/crisis";
import { CRISIS_ASKS } from "../src/crisisasks";
import { ENERGY_ASKS } from "../src/energyasks";
import { INDUSTRY_ASKS } from "../src/industryasks";
import { LISTED_DECISIONS } from "../src/exchange";
import { TROUBLES } from "../src/franchise";
import { MEGA_ASKS } from "../src/megaasks";
import { notLately, noteAsked } from "../src/moments";
import { STATE_ASKS } from "../src/politicsasks";
import { tickPolitics } from "../src/politics";
import { PROBE_WITNESS } from "../src/probe";
import { STARTUP_DECISIONS } from "../src/startups";

const sum = (s: GameState) => Math.round(Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0));
const rich = (money = 60e12, seed = 11) => { const s = newGame({ seed, startCity: "lisbon", playerName: "T", companyName: "Bean" }); post(s.entities[s.mainCompanyId]!, [["cash", money], ["equity_capital", -money]]); s.week = 60; return s; };
const ok = (s: GameState, ...d: Decision[]) => { const r = applyInstant(s, d); expect(r.warnings).toEqual([]); return r.state; };
interface Asked { icon: string; title: string; text: string; quiet: number; options: { label: string; sub: string; cost?: number; off?: string | boolean }[] }
/** One question: it fits on the card, its icon exists, and every answer works, with the books right. */
function every(name: string, s: GameState, show: (s: GameState) => unknown, d: { type: string }) {
  const m = show(s) as Asked | null; expect(m, name).toBeTruthy(); if (!m) return;
  expect(m.icon in ART, `${name}: ${m.icon}`).toBe(true); expect(m.options[m.quiet], name).toBeTruthy(); expect(m.options.length, name).toBeGreaterThan(1);
  for (const t of [m.title, m.text, ...m.options.flatMap((o) => [o.label, o.sub])]) expect(t, name).not.toMatch(/undefined|NaN|\[object/);
  for (const o of m.options) expect(o.label.length, `${name}: ${o.label}`).toBeLessThanOrEqual(44);
  expect(m.text.length, name).toBeLessThanOrEqual(230);
  m.options.forEach((o, pick) => {
    if (o.off) return; const before = groupMoney(s), r = applyInstant(s, [{ ...d, pick } as unknown as Decision]);
    expect(r.warnings, `${name} ${pick}`).toEqual([]); expect(sum(r.state), `${name} ${pick}`).toBe(sum(s));
    // It may bring something as well, but it never costs more than the button says, unless the button warns with a chance or a price.
    expect(before - groupMoney(r.state), `${name} ${pick}`).toBeLessThanOrEqual(/\d|half|chance|may|might|maybe|if /i.test(o.sub) ? Infinity : (o.cost ?? 0) + 1);
  });
}

describe("everything that can come up", () => {
  it("is a lot, and comes back only when all the others have been", () => {
    const n = { air: AIR_ASKS, lab: LAB_ASKS, stores: STORE_SCENES, crisis: CRISIS_ASKS, energy: ENERGY_ASKS, industry: INDUSTRY_ASKS, mega: MEGA_ASKS, state: STATE_ASKS, calls: CALLS, listed: LISTED_DECISIONS, startup: STARTUP_DECISIONS, witness: PROBE_WITNESS, partner: TROUBLES };
    for (const [k, least] of Object.entries({ air: 19, lab: 20, stores: 22, crisis: 24, energy: 19, industry: 19, mega: 23, state: 28, calls: 38, listed: 18, startup: 22, witness: 11, partner: 10 })) expect(Object.keys(n[k as keyof typeof n]).length, k).toBeGreaterThanOrEqual(least);
    const all = ["a", "b", "c", "d", "e", "f"].map((k) => ({ k })); let had: string[] | undefined;
    for (let i = 0; i < 6; i++) { const open = notLately(all, had); expect(open.length).toBe(Math.max(3, 6 - i)); expect(open.map((x) => x.k)).not.toContain(had?.at(-1)); had = noteAsked(had, (open.find((x) => !had?.includes(x.k)) ?? open[0]!).k); }
    // All six have been: only those of the longest ago come back.
    expect(notLately(all, had).map((x) => x.k)).toEqual(["a", "b", "c"]);
    for (let i = 0; i < 60; i++) had = noteAsked(had, "a"); expect(had!.length).toBeLessThanOrEqual(24);
  });
  it("works at an energy company", () => {
    const s = ok(rich(), { type: "foundEnergy", name: "Volt" }), a = s.energy!; let seen = 0;
    const field = (id: string, more: Partial<Block>): Block => ({ ...structuredClone(a.blocks[0]!), id, ground: "coast", state: "pumping", size: 400, left: 380, pace: "normal", paid: cents(6e9), since: s.week - 30, history: [], truth: { layer: 1, size: 400 }, share: 1, k: 1, ...more });
    a.blocks = [field("f1", {}), field("f2", { left: 100 }), field("f3", { state: "found" })];
    a.plants = (["sun", "wind", "atom", "sun", "atom"] as const).map((kind, i) => ({ id: `p${i}`, kind, city: "london", ready: i < 3 ? s.week - 1 : s.week + 40, since: s.week - 30, cost: cents(2e9), paid: cents(2e9), history: [] })) as never;
    for (const kind of Object.keys(ENERGY_ASKS) as (keyof typeof ENERGY_ASKS)[]) for (const image of [0.3, 0.7]) {
      const t = structuredClone(s); t.energy!.image = image; t.energy!.dry = 3; t.oil = { price: 1.5, past: [] };
      const id = ENERGY_ASKS[kind].about(t, t.energy!)[0]; if (!id) continue; seen++;
      t.energy!.ask = { kind, week: t.week, until: t.week + 4, id }; every(`energy ${kind}`, t, energyMoment, { type: "answerEnergy" });
    }
    expect(seen).toBeGreaterThanOrEqual(Object.keys(ENERGY_ASKS).length);
  });
  it("works at the big works", () => {
    const s = ok(rich(), { type: "buildPart", kind: "rail", part: "madrid-paris", builder: "solid" }, { type: "buildPart", kind: "space", part: "ground", builder: "solid", city: MEGA.space.places[0]! }), had = new Set<string>();
    const isle = ok(s, { type: "buildPart", kind: "isle", part: "sand", builder: "solid", city: MEGA.isle.places[0]!, style: "beach" });
    for (const kind of Object.keys(MEGA_ASKS) as (keyof typeof MEGA_ASKS)[]) for (const at of [0.2, 0.4, 0.7]) for (const on of ["rail", "isle", "space"] as const) {
      const t = structuredClone(isle), p = projectOf(t, on)!, q = p.parts[0]!; q.done = Math.round(q.weeks * at); q.paid = Math.round(q.cost * at);
      if (on === "space") q.id = "rocket"; if (on === "isle" && kind === "early") q.id = "east";
      if (had.has(`${kind}${on}`) || !MEGA_ASKS[kind].fits(p, q, t.mega!)) continue; had.add(`${kind}${on}`); had.add(kind);
      t.mega!.ask = { kind, week: t.week, until: t.week + 4, on, part: q.id } as never; every(`mega ${kind} ${on}`, t, megaMoment, { type: "answerMega" });
    }
    expect(Object.keys(MEGA_ASKS).filter((k) => !had.has(k))).toEqual([]);
  });
  it("works with a parliament, and on the stand", () => {
    const s = rich(); s.week = 1; tickPolitics(s, { pnlFor: () => ({}) as never, say: () => undefined } as never); expect(s.politics).toBeTruthy(); let seen = 0;
    for (const id of Object.keys(STATE_ASKS) as (keyof typeof STATE_ASKS)[]) for (const bloc of BLOC_IDS) { const t = structuredClone(s); if (STATE_ASKS[id].fits && !STATE_ASKS[id].fits!(t, bloc)) continue; t.politics!.ask = { id, bloc, week: t.week, until: t.week + 4 } as never; if (!stateMoment(t)) continue; seen++; every(`state ${id} ${bloc}`, t, stateMoment, { type: "answerState" }); }
    expect(seen).toBeGreaterThan(40);
    for (const what of Object.keys(PROBE_WITNESS) as (keyof typeof PROBE_WITNESS)[]) { const t = structuredClone(s); t.politics!.probe = { id: "europe:1", bloc: "europe", sector: "ai", week: t.week, vote: t.week + 20, mood: 0.5, heavy: 1, next: t.week, done: [], step: { kind: "witness", what, until: t.week + 4 } }; every(`witness ${what}`, t, probeMoment, { type: "answerProbe" }); }
  });
  it("works in every kind of bad times", () => {
    const had = new Set<string>();
    for (const kind of CRISIS_KINDS as CrisisKind[]) {
      const s = rich(6e12); s.week = 1; const tick = () => { tickCrises(s, { pnlFor: () => ({ revenue: 0 }) as never, say: () => undefined } as never); s.week++; };
      tick(); s.crises!.next = 1e9; s.crises!.rumour = { kind, from: s.week, until: s.week, real: true }; tick(); expect(s.crises!.now, kind).toBeTruthy();
      for (const id of Object.keys(CRISIS_ASKS)) { const t = structuredClone(s), q = CRISIS_ASKS[id]!; if ((q.on && !q.on.includes(kind)) || (q.fits && !q.fits(t, t.crises!.now!))) continue; t.crises!.now!.ask = { id, week: t.week, until: t.week + 4 }; if (!crisisMoment(t)) continue; had.add(id); every(`crisis ${kind} ${id}`, t, crisisMoment, { type: "answerCrisis" }); }
    }
    expect(had.size).toBeGreaterThan(12);
  });
  it("works at a chain of your own", () => {
    let s = rich(9e11); s = resolveWeek(s, []).state; s = ok(s, { type: "foundStores", name: "Stores" });
    s = ok(s, { type: "startLabel", kind: "beauty", city: "lisbon", name: "Maren", color: "#2f7d6b", formula: { price: "fair", service: "friendly", range: "wide", feel: "warm" } } as never);
    for (let i = 0; i < 14; i++) s = resolveWeek(s, []).state;
    for (const kind of ["machine", "nail", "late", "name", "hours", "refund", "school"] as const) {
      const t = structuredClone(s), m = labelFor(t, "beauty")!; m.ask = { kind, city: "lisbon", week: t.week, until: t.week + 4 };
      const q = askText(t, m, m.ask); expect(q.icon in ART, kind).toBe(true); expect(q.options[q.quiet]).toBeTruthy();
      q.options.forEach((o, pick) => { const before = groupMoney(t), r = applyInstant(t, [{ type: "answerLabel", labelId: m.id, pick }]); expect(r.warnings, `${kind} ${pick}`).toEqual([]); expect(before - groupMoney(r.state), `${kind} ${pick}`).toBe(o.cost ?? 0); expect(sum(r.state)).toBe(0); expect(sum(resolveWeek(r.state, []).state)).toBe(0); });
    }
  });
  it("calls you with an icon that exists", () => { for (const [k, c] of Object.entries(CALLS)) { const icon = (c as { icon?: string }).icon; if (icon) expect(icon in ART, `${k}: ${icon}`).toBe(true); } expect(labMoment(rich())).toBeNull(); });
});
