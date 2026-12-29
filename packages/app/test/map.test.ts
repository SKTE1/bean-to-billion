import { describe, expect, it } from "vitest";
import { applyInstant, hiringPlan, newGame, post, resolveWeek, startupsForSale } from "@b2b/engine";
import { alarm, guideStep, standardFit } from "../src/lib/guide";
import { arrange, firstLook, inFilter, kindsNow, openGroup, stepOf, zoomOf, type Mark } from "../src/map/markers";
import { bandHeight, between, reframe, stripView, within, type Lens } from "../src/map/flight";
import { mapScene, ownPlaces, spotOf, type MapPin, type PinKind } from "../src/map/scene";
import { money, signed } from "../src/map/text";

/** A game in which every part shows. */
const grown = <G extends { parts?: unknown }>(g: G): G => { delete g.parts; return g; };

describe("a new player", () => {
  const start = () => newGame({ seed: 3, startCity: "lisbon", playerName: "Jan", companyName: "Bean" });
  const kinds = (g: ReturnType<typeof start>) => new Set(mapScene(g, "lisbon").pins.map((p) => ("site" in p.at ? p.at.site : p.kind)));
  it("sees empty shops, the bank and the office, and nothing that is still far away", () => {
    expect([...kinds(start())].sort()).toEqual(["bank", "office", "rent"]);
    expect([...kindsNow(start()).yours, ...kindsNow(start()).around].map((f) => f.id)).toEqual(["mine", "cafes", "rent"]);
  });
  it("sees a part from the week it appears, called new for a while", () => {
    const g = start(); g.week = 60; g.parts = { hotels: 58, dining: 20 };
    const pin = (k: string) => mapScene(g, "lisbon").pins.find((p) => p.key === `site:${k}`);
    expect(pin("hotels")?.note).toBe("new"); expect(pin("dining")?.note).toBeUndefined(); expect(pin("ai")).toBeUndefined();
  });
  it("a game from before shows everything", () => {
    const g = start(); delete g.parts;
    for (const k of ["hotels", "ai", "air", "stores", "exchange", "land", "sight"]) expect(kinds(g).has(k as never), k).toBe(true);
  });
  it("the map opens where the empty shops are", () => {
    const keys = [mark("a", "rent", 900, 0), mark("b", "rent", 960, 40), mark("c", "site", 0, 0)];
    expect(firstLook(keys, "rent", { x: 0, y: 0 }, 390, 844)!.x).toBeGreaterThan(800);
    expect(firstLook(keys, "all", { x: 0, y: 0 }, 390, 844)).toBeNull();
  });
});

describe("the guide", () => {
  const no = () => false, s = () => newGame({ seed: 100, startCity: "lisbon", playerName: "Jan", companyName: "Bean" });
  const open = (g = s()) => { const l = g.listings.filter((x) => x.city === "lisbon").sort((a, b) => a.rentPerWeek - b.rentPerWeek)[0]!; return applyInstant(g, [{ type: "openShop", listingId: l.id, name: "Bean", fitout: standardFit(l) }]).state; };
  it("walks from the first shop to the second", () => {
    let g = s(); expect(guideStep(g, [], no)?.id).toBe("rent");
    g = open(g); expect(guideStep(g, [], no)?.id).toBe("hire");
    const plan = hiringPlan(g, Object.values(g.shops)[0]!);
    expect(guideStep(g, plan, no)?.id).toBe("wait");
    g = resolveWeek(g, plan).state; g = resolveWeek(g, []).state; g = resolveWeek(g, []).state;
    expect(guideStep(g, [], no)?.id).toBe("look");
    expect(guideStep(g, [], (id) => id === "look")?.id).toBe("profit");
    expect(guideStep(g, [], (id) => id === "guide")).toBeNull();
    delete g.parts; expect(guideStep(g, [], no)).toBeNull();
  });
  it("warns before the money is gone, not when there is a loan already", () => {
    const g = open(), co = g.entities[g.mainCompanyId]!, out = co.ledger.cash - 3_000_00;
    expect(alarm(g)).toBeNull();
    post(co, [["cash", -out], ["equity_capital", out]]);
    expect(alarm(g)?.id).toMatch(/^low:/);
    co.loans.push({} as never); expect(alarm(g)).toBeNull();
  });
});

const mark = (key: string, kind: PinKind, x: number, y: number, more: Partial<MapPin> = {}): Mark => ({ x, y, pin: { key, kind, at: { lot: key }, icon: "cup", name: key, place: { kind: "bank" }, ...more } });
const wide = () => 90;
const at = (marks: Mark[], zoom: number, filter: Parameters<typeof arrange>[2] = "all") => arrange(marks, stepOf(zoom), filter, wide);
/** 150 places of all kinds, always the same. */
const crowd = (): Mark[] => {
  let s = 7; const r = () => ((s = (s * 48271) % 2147483647) / 2147483647);
  const kinds: PinKind[] = ["mine", "rent", "buy", "land", "rival", "site", "sight"];
  return Array.from({ length: 150 }, (_, i) => mark(`p${i}`, kinds[i % 7]!, r() * 1800 - 900, r() * 1200 - 600, i % 11 ? {} : { badge: 1 }));
};

describe("markers", () => {
  it("never hide each other, at any zoom", () => {
    for (let step = -6; step <= 6; step++) for (const filter of ["all", "mine", "rent", "site:bank"] as const) {
      const z = zoomOf(step), { shown } = arrange(crowd(), step, filter, wide);
      const b = shown.map((s) => [s.x * z + s.box[0], s.y * z + s.box[1], s.x * z + s.box[2], s.y * z + s.box[3]] as const);
      for (let i = 0; i < b.length; i++) for (let j = 0; j < i; j++) {
        const p = b[i]!, q = b[j]!;
        expect(p[0] < q[2] && q[0] < p[2] && p[1] < q[3] && q[1] < p[3], `${shown[i]!.key} on ${shown[j]!.key} at step ${step}`).toBe(false);
      }
    }
  });
  it("never cover the red number on the corner of another", () => {
    const pins = new Map(crowd().map((m) => [m.pin.key, m.pin]));
    let seen = 0;
    for (let step = -6; step <= 6; step++) for (const filter of ["all", "mine", "site:bank"] as const) {
      const z = zoomOf(step), { shown } = arrange(crowd(), step, filter, wide);
      for (const s of shown) if (s.form !== "dot" && (s.group ?? [s.key]).some((k) => pins.get(k)!.badge)) for (const o of shown) if (o !== s) {
        const x = s.x * z + s.box[2], y = s.y * z + s.box[1], b = [o.x * z + o.box[0], o.y * z + o.box[1], o.x * z + o.box[2], o.y * z + o.box[3]] as const;
        seen++;
        expect(x - 12 < b[2] && b[0] < x + 8 && y - 8 < b[3] && b[1] < y + 11, `${o.key} on the number of ${s.key} at step ${step}`).toBe(false);
      }
    }
    expect(seen).toBeGreaterThan(200);
  });
  it("a red number does not move the fixed buildings around it from afar", () => {
    const row = (badge?: number) => [mark("site:hub", "site", 0, 0, { badge }), mark("site:fund", "site", 6, 60), mark("site:ai", "site", -70, 20)];
    expect(at(row(3), 0.5).shown.map((s) => [s.key, s.lift]).sort()).toEqual(at(row(), 0.5).shown.map((s) => [s.key, s.lift]).sort());
  });
  it("are worked out well within one picture on a phone", () => {
    const c = crowd(); arrange(c, 0, "all", wide);
    const t = performance.now(); for (let i = -6; i <= 6; i++) arrange(c, i, "all", wide);
    expect((performance.now() - t) / 13).toBeLessThan(25);
  });
  it("are few when far out and say more when close", () => {
    const n = (z: number) => at(crowd(), z).shown.length, texts = (z: number) => at(crowd(), z).shown.filter((s) => s.form === "full").length;
    expect(n(0.45)).toBeLessThan(n(2)); expect(texts(2)).toBeGreaterThan(texts(1));
  });
  it("join in a group that keeps every member, with the important one in front", () => {
    const { shown } = at([mark("a", "mine", 0, 0), mark("b", "mine", 20, 0, { badge: 2 }), mark("c", "mine", 40, 10)], 0.45, "mine");
    expect(shown).toHaveLength(1);
    expect(shown[0]!.key).toBe("b"); expect([...shown[0]!.group!].sort()).toEqual(["a", "b", "c"]);
  });
  it("let your place win from a rival on the same spot", () => {
    expect(at([mark("r", "rival", 0, 0), mark("m", "mine", 4, 0)], 1.2).shown.map((s) => s.key)).toEqual(["m"]);
  });
  it("follow the filter", () => {
    const marks = crowd().filter((m) => m.pin.kind !== "mine"), kind = (key: string) => marks.find((m) => m.pin.key === key)!.pin.kind;
    expect(at(marks, 1, "sights").shown.every((s) => kind(s.key) === "sight")).toBe(true);
    expect(inFilter(mark("x", "sight", 0, 0, { own: true }).pin, "mine")).toBe(true);
  });
  it("keep your own places in sight with every filter", () => {
    const marks = [mark("cafe", "mine", 0, 0), mark("mybank", "site", 300, 0, { own: true }), mark("bank", "site", -300, 0), mark("shop", "rent", 0, 300)];
    for (const f of ["rent", "rivals", "sights", "site:hub"] as const) {
      const keys = at(marks, 1.4, f).shown.map((s) => s.key);
      expect(keys).toContain("cafe"); expect(keys).toContain("mybank"); expect(keys).not.toContain("bank");
    }
  });
  it("from afar show the fixed buildings by name, close by your places and what is on offer", () => {
    const site = (id: "bank" | "law", x: number, y: number) => mark(`site:${id}`, "site", x, y, { at: { site: id } });
    const marks = [site("bank", 0, 0), site("law", 500, 0), ...Array.from({ length: 9 }, (_, i) => mark(`c${i}`, "mine", i * 6, 300, { badge: 1 })), mark("c9", "mine", 8, 0, { badge: 1 }), mark("r", "rent", 0, -300)];
    const form = (z: number, key: string) => at(marks, z).shown.find((s) => s.key === key)?.form;
    expect([form(0.45, "site:bank"), form(0.45, "site:law"), form(0.45, "c0"), form(0.45, "r")]).toEqual(["full", "full", "dot", undefined]);
    expect(at(marks, 0.45).shown.every((s) => !s.group)).toBe(true);
    expect([form(1.4, "site:law"), form(1.4, "r")]).toEqual(["full", "full"]);
    expect(at(marks, 1.4).shown.some((s) => s.key.startsWith("c") && s.form !== "dot")).toBe(true);
    // One kind of building: that one in full, yours as dots, the rest away.
    const law = at(marks, 0.45, "site:law").shown;
    expect(law.find((s) => s.key === "site:law")!.form).toBe("full"); expect(law.some((s) => s.key === "site:bank" || s.key === "r")).toBe(false);
    expect(law.filter((s) => s.key.startsWith("c")).every((s) => s.form === "dot")).toBe(true);
  });
  it("from afar name all fixed buildings or none, so no icon looks forgotten", () => {
    const row = (gap: number) => (["bank", "law", "hub", "roastery"] as const).map((id, i) => mark(`site:${id}`, "site", i * gap, 0, { at: { site: id } }));
    const forms = (marks: Mark[], z: number) => new Set(at(marks, z).shown.map((s) => s.form));
    expect(forms(row(600), 0.45)).toEqual(new Set(["full"]));
    // Three close together leave no room for one name: then nobody has one, also not the last one that stands apart.
    const tight = [...row(130).slice(0, 3), mark("site:roastery", "site", 1500, 0, { at: { site: "roastery" } })];
    for (const z of [0.45, 0.6, 1]) expect(forms(tight, z).size, `${z}`).toBe(1);
    expect(forms(tight, 0.45)).toEqual(new Set(["plate"]));
    for (let step = -6; step <= 0; step++) { const c = crowd(), f = new Set(arrange(c, step, "all", wide).shown.filter((s) => c.find((m) => m.pin.key === s.key)!.pin.kind === "site").map((s) => s.form)); expect(f.size).toBeLessThanOrEqual(1); }
  });
  it("do not flicker at the border of two steps", () => {
    const z = zoomOf(1), s = stepOf(z * 1.001);
    expect(stepOf(z * 0.995, s)).toBe(s); expect(stepOf(z * 0.9, s)).toBe(s - 1);
  });
  it("a tapped group opens closer, around its members", () => {
    const o = openGroup([mark("a", "mine", 0, 0), mark("b", "mine", 100, 40)], 0.5, 390, 844);
    expect(o).toMatchObject({ x: 50, y: 20 }); expect(o.zoom).toBeGreaterThan(0.6);
  });
  it("the map opens where one of your places can be seen", () => {
    const far = [mark("a", "mine", 900, 0), mark("b", "mine", 960, 30), mark("c", "mine", -900, 0)];
    expect(firstLook([mark("a", "mine", 50, 20)], "all", { x: 0, y: 0 }, 390, 844)).toBeNull();
    expect(firstLook([mark("a", "site", 900, 0)], "all", { x: 0, y: 0 }, 390, 844)).toBeNull();
    expect(firstLook(far, "all", { x: 0, y: 0 }, 390, 844)!.x).toBeGreaterThan(800);
  });
});

describe("flights", () => {
  const l: Lens = { px: 20.5, sin: Math.sin(0.6458), cos: Math.cos(0.6458) }, a = { u: 3, v: 4, zoom: 0.6 }, b = { u: -9, v: 12, zoom: 1.8 };
  it("start and end exactly where they should", () => {
    expect(between(a, b, 0).u).toBeCloseTo(a.u); expect(between(a, b, 0).zoom).toBeCloseTo(a.zoom);
    const e = between(a, b, 1); expect([e.u, e.v, e.zoom].map((x) => +x.toFixed(6))).toEqual([b.u, b.v, b.zoom]);
  });
  it("show a building between the buttons and the paper", () => {
    const h = 852, band = bandHeight(h), v = stripView({ u: 5, v: 5, size: 2, top: 1.5 }, l, 393, h, band), k = l.px * v.zoom;
    const foot = h / 2 + (5 - v.v) * l.sin * k, roof = foot - 1.5 * l.cos * k;
    expect(roof).toBeGreaterThan(40); expect(foot).toBeLessThan(band);
  });
  it("the strip and the whole screen show the same picture", () => {
    const back = reframe(reframe(a, 852, 247, l), 247, 852, l);
    expect(back.v).toBeCloseTo(a.v);
  });
  it("stay on the map", () => { expect(within({ u: 99, v: -99, zoom: 1 }, l, 390, 844, { midU: 0, midV: 0, halfU: 40, halfV: 50 }).u).toBeLessThan(40); });
});

describe("what stands on the map", () => {
  const game = grown(newGame({ seed: 3, startCity: "lisbon", playerName: "T", companyName: "C" }));
  it("shows the head office and the law firm only in your home city", () => {
    const keys = mapScene(game, "lisbon").pins.map((p) => p.key), paris = mapScene(game, "paris").pins.map((p) => p.key);
    expect(keys).toContain("site:law"); expect(paris).not.toContain("site:law"); expect(keys).toContain("site:roastery"); expect(paris).not.toContain("site:roastery"); expect(paris).toContain("site:bank");
    expect(new Set(keys).size).toBe(keys.length);
  });
  it("the roastery stays where it is, and the second factory stands with the head office", () => {
    const at = (size: number, c: "lisbon" | "new_york") => {
      const g = { ...game, hqCity: "new_york" as const, supply: { ...game.supply, roastery: { size, taste: 0, sales: 0, city: "lisbon" as const, builtWeek: 1, spent: 0, earned: 0, history: [] } } };
      return mapScene(g, c).pins.find((p) => p.key === "site:roastery");
    };
    expect(at(5, "lisbon")).toMatchObject({ own: true, name: "Your roastery" });
    expect(at(5, "new_york")).toMatchObject({ own: undefined, name: "Second factory to buy", place: { kind: "office", dept: "supply" } });
    expect(at(6, "new_york")).toMatchObject({ own: true, name: "Your second factory" });
    expect(at(2, "new_york")!.own).toBeUndefined();
  });
  it("the seats of your companies stand with the head office and move along with it", () => {
    const seats = ["fund", "dining", "property", "hotels", "ai", "law"].map((s) => `site:${s}`);
    const co = { ...game.entities[game.mainCompanyId]!, id: "prop1", hqCity: "lisbon" as const };
    // Founded in Lisbon, but the head office is in Brussels now.
    const moved = { ...game, hqCity: "brussels" as const, entities: { ...game.entities, prop1: co }, property: { companyId: "prop1", listings: [] }, fundHouse: { city: "lisbon" as const, since: 1 } } as unknown as typeof game;
    const keys = (c: "lisbon" | "brussels") => mapScene(moved, c).pins.map((p) => p.key);
    for (const s of seats) { expect(keys("brussels")).toContain(s); expect(keys("lisbon")).not.toContain(s); }
    expect(spotOf(moved, { kind: "property" }, "lisbon")).toMatchObject({ key: "site:property", city: "brussels" });
  });
  it("every marker's page leads back to its own spot", () => {
    for (const p of mapScene(game, "lisbon").pins) if (p.kind !== "rival" && p.key !== "site:office") expect(spotOf(game, p.place, "lisbon")?.key, p.key).toBe(p.key);
  });
  it("you own nothing on the first day", () => { expect(ownPlaces(game).size).toBe(0); });
});

describe("short amounts", () => {
  it("fit on a marker", () => {
    expect([19500, 192000, 4800000, 240000000, 1.25e11 * 1.0].map(money)).toEqual(["$195", "$1.9K", "$48K", "$2.4M", "$1.3B"]);
    expect(signed(5000)).toBe("+$50"); expect(signed(-5000)).toBe("−$50");
  });
});

describe("the startup hub on the map", () => {
  it("shows how many startups still have shares for sale", () => {
    let s = grown(newGame({ seed: 3, startCity: "lisbon", playerName: "T", companyName: "T" }));
    post(s.entities[s.mainCompanyId]!, [["cash", 50_000_000_00], ["equity_capital", -50_000_000_00]]);
    for (let i = 0; i < 6 && !startupsForSale(s).length; i++) s = resolveWeek(s, []).state;
    const hub = () => mapScene(s, "lisbon").pins.find((p) => p.key === "hub" || "site" in p.at && p.at.site === "hub")!;
    expect(startupsForSale(s).length).toBeGreaterThan(0);
    expect(hub().badge).toBe(startupsForSale(s).length);
    for (const x of Object.values(s.startups)) x.round = null;
    expect(hub().badge).toBeUndefined();
  });
});
