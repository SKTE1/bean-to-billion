import { noteMoney } from "./moneyNotes";
import { cents, type Cents } from "./money";
import { eventHandler, execChoice } from "./execDuties";
import { Rng } from "./rng";
import { CITIES } from "./data/cities";
import { EVENTS } from "./data/events";
import { expense, post } from "./ledger";
import { monthOf } from "./calendar";
import { managerChoice } from "./managers";
import { claimEventCost, claimInterruption } from "./legal";
import { groupMoney } from "./groupCash";
import type {
  Account, CityId, DistrictState, EventTarget, GameState, ModKind, NewsItem, PendingEvent, Shop,
} from "./types";

// ───────────────────────── Definitions ─────────────────────────

export type Effect =
  | { type: "mod"; kind: ModKind; value: number; weeks: number; on: "shop" | "district" | "city" | "world"; label?: string }
  /** Dollars at a $3.50-cappuccino price level; scaled to the city. Negative = cost. */
  | { type: "cash"; dollars: number; account?: Account }
  | { type: "rating"; delta: number }
  | { type: "awareness"; delta: number }
  | { type: "morale"; delta: number }
  | { type: "skill"; delta: number }
  | { type: "competitors"; delta: number }
  /** Permanent % change of district foot traffic / rent. */
  | { type: "footfall"; pct: number }
  | { type: "districtRent"; pct: number }
  | { type: "shopRent"; pct: number }
  | { type: "wageRaise"; pct: number }
  | { type: "quitOne" }
  | { type: "chain"; defId: string; inWeeks: number; chance: number };

export interface EventContext {
  state: GameState;
  city: CityId;
  shop?: Shop;
  district?: DistrictState;
  month: number;
}

export interface EventDef {
  id: string;
  scope: "shop" | "district" | "city" | "world";
  weight: number;
  cooldown: number;
  /** Only via a chain from another event. */
  chainOnly?: boolean;
  when?: (c: EventContext) => boolean;
  title: string;
  text: string;
  tone: NewsItem["tone"];
  effects?: Effect[];
  choices?: { label: string; detail: string; effects: Effect[] }[];
  /** Choice applied if the player doesn't answer (default: last). */
  defaultChoice?: number;
}

const BY_ID = new Map<string, EventDef>();
for (const e of EVENTS) {
  if (BY_ID.has(e.id)) throw new Error(`Duplicate event id ${e.id}`);
  BY_ID.set(e.id, e);
}
export const eventDef = (id: string) => BY_ID.get(id);

// ───────────────────────── Text & effects ─────────────────────────

function fill(text: string, c: EventContext): string {
  const staff = c.shop?.staff[0]?.name ?? "your barista";
  // An event of a whole city can be about your best café there: say which one it is.
  const best = Object.values(c.state.shops).filter((s) => s.city === c.city && s.status === "open").sort((a, b) => b.rating - a.rating)[0];
  return text
    .replaceAll("{shop}", c.shop?.name ?? "your café")
    .replaceAll("{district}", c.district?.name ?? (c.shop ? c.state.districts[c.shop.districtId]?.name ?? "" : ""))
    .replaceAll("{city}", CITIES[c.city].name)
    .replaceAll("{best}", best?.name ?? "Your café").replaceAll("{stars}", (best?.rating ?? 4.5).toFixed(1))
    .replaceAll("{staff}", staff);
}

export const priceLevel = (city: CityId) => CITIES[city].cappuccinoPrice / 3.5;

/** What a choice costs right away. */
const priceOf = (effects: Effect[], city: CityId): Cents => effects.reduce((a, e) => a + (e.type === "cash" && e.dollars < 0 ? cents(-e.dollars * priceLevel(city)) : 0), 0);
/** Which choices there is money for. When there is none for any of them, the cheapest stays open: something has to be decided. */
export function openChoices(s: GameState, p: Pick<PendingEvent, "defId" | "city">): boolean[] {
  const city = p.city ?? s.startCity, costs = (eventDef(p.defId)?.choices ?? []).map((c) => priceOf(c.effects, city)), can = Math.max(groupMoney(s), Math.min(...costs));
  return costs.map((c) => c <= can);
}
/** The wanted choice, or the first one there is money for. */
const payable = (s: GameState, def: EventDef, city: CityId, want: number): number => {
  const open = openChoices(s, { defId: def.id, city });
  return open[want] ? want : open.indexOf(true);
};

export function effectSummary(effects: Effect[], city: CityId): string {
  const parts: string[] = [];
  for (const e of effects) {
    switch (e.type) {
      case "cash": {
        const v = Math.round(e.dollars * priceLevel(city));
        parts.push(`${v < 0 ? "−" : "+"}$${Math.abs(v).toLocaleString("en-US")}`);
        break;
      }
      case "mod": {
        const pct = Math.round((e.value - 1) * 100);
        const name = e.kind.startsWith("demand") ? (e.kind === "demand" ? "demand" : `${e.kind.split(":")[1]} demand`)
          : e.kind === "quality" ? "quality" : e.kind === "capacity" ? "capacity" : e.kind.replace("Cost", " cost");
        if (e.kind === "quality") parts.push(`${e.value > 0 ? "+" : "−"}quality ${e.weeks}w`);
        else parts.push(`${name} ${pct > 0 ? "+" : ""}${pct}% for ${e.weeks}w`);
        break;
      }
      case "rating": parts.push(`rating ${e.delta > 0 ? "+" : ""}${e.delta}`); break;
      case "awareness": parts.push(`${e.delta > 0 ? "+" : "−"}local buzz`); break;
      case "morale": parts.push(`team mood ${e.delta > 0 ? "+" : "−"}`); break;
      case "skill": parts.push(`team skill +`); break;
      case "wageRaise": parts.push(`wages +${Math.round(e.pct * 100)}%`); break;
      case "shopRent": parts.push(`rent ${e.pct > 0 ? "+" : ""}${Math.round(e.pct * 100)}%`); break;
      case "quitOne": parts.push("a barista leaves"); break;
      default: break;
    }
  }
  return parts.join(" · ");
}

function applyEffects(state: GameState, effects: Effect[], target: EventTarget, rng: Rng, news: (t: string, tone: NewsItem["tone"]) => void, label: string, defId?: string): void {
  const shop = target.shopId ? state.shops[target.shopId] : undefined;
  const city = target.city ?? shop?.city ?? state.startCity;
  const districtId = target.districtId ?? shop?.districtId;
  const district = districtId ? state.districts[districtId] : undefined;
  const company = state.entities[state.mainCompanyId]!;
  for (const e of effects) {
    switch (e.type) {
      case "mod":
        if (e.on === "shop" && (e.kind === "capacity" || e.kind === "demand")) claimInterruption(state, defId, shop, e.value, e.weeks, label, news);
        state.modifiers.push({
          kind: e.kind, value: e.value, weeksLeft: e.weeks, label: e.label ?? label,
          ...(e.on === "shop" && shop ? { shopId: shop.id } : {}),
          ...(e.on === "district" && districtId ? { districtId } : {}),
          ...(e.on !== "world" ? { city } : {}),
        });
        break;
      case "cash": {
        const amount: Cents = cents(e.dollars * priceLevel(city));
        noteMoney(state, label, amount);
        if (amount < 0) { expense(company, e.account ?? "fees", -amount); claimEventCost(state, defId, -amount, city, label, news); }
        else if (amount > 0) post(company, [["cash", amount], [e.account ?? "other_income", -amount]]);
        break;
      }
      case "rating":
        if (shop) shop.rating = Math.min(5, Math.max(1, shop.rating + e.delta));
        break;
      case "awareness":
        if (shop) shop.awareness = Math.min(0.97, Math.max(0, shop.awareness + e.delta));
        else for (const s of Object.values(state.shops)) if (s.districtId === districtId || (!districtId && s.city === city)) s.awareness = Math.min(0.97, Math.max(0, s.awareness + e.delta));
        break;
      case "morale":
        for (const s of shop ? [shop] : Object.values(state.shops)) for (const b of s.staff) b.morale = Math.min(1, Math.max(0, b.morale + e.delta));
        break;
      case "skill":
        for (const s of shop ? [shop] : Object.values(state.shops)) for (const b of s.staff) b.skill = Math.min(1, b.skill + e.delta);
        break;
      case "competitors":
        if (district) district.competitors = Math.max(2, district.competitors + e.delta);
        break;
      case "footfall":
        if (district) district.footfall = Math.round(district.footfall * (1 + e.pct));
        break;
      case "districtRent":
        if (district) district.rentMultiplier *= 1 + e.pct;
        break;
      case "shopRent":
        if (shop) shop.rentPerWeek = Math.round(shop.rentPerWeek * (1 + e.pct));
        break;
      case "wageRaise":
        for (const s of shop ? [shop] : Object.values(state.shops).filter((x) => x.city === city))
          for (const b of s.staff) b.hourlyWage = Math.round(b.hourlyWage * (1 + e.pct));
        break;
      case "quitOne":
        if (shop && shop.staff.length > 0) {
          const b = shop.staff.splice(rng.int(0, shop.staff.length - 1), 1)[0]!;
          news(`${b.name} left ${shop.name}.`, "bad");
        }
        break;
      case "chain":
        if (rng.chance(e.chance)) state.scheduledEvents.push({ defId: e.defId, week: state.week + e.inWeeks, ...target, city });
        break;
    }
  }
}

// ───────────────────────── Firing ─────────────────────────

function contextFor(state: GameState, target: EventTarget): EventContext {
  const shop = target.shopId ? state.shops[target.shopId] : undefined;
  const districtId = target.districtId ?? shop?.districtId;
  return {
    state,
    city: target.city ?? shop?.city ?? state.startCity,
    shop,
    district: districtId ? state.districts[districtId] : undefined,
    month: monthOf(state.week),
  };
}

function fire(state: GameState, def: EventDef, target: EventTarget, rng: Rng, news: (t: string, tone: NewsItem["tone"], scope: NewsItem["scope"]) => void): void {
  const c = contextFor(state, target);
  const text = fill(def.text, c);
  const scope: NewsItem["scope"] = def.scope === "shop" ? "company" : "world";
  state.eventCooldowns[def.id] = state.week + def.cooldown;
  const exec = def.choices?.length ? eventHandler(state, def.id) : undefined;
  if (def.choices?.length && exec) {
    // A C-suite member answers events in their field.
    const choice = def.choices[payable(state, def, c.city, execChoice(exec, def.choices.length, def.defaultChoice ?? def.choices.length - 1))]!;
    news(`${fill(def.title, c)} — ${exec.name} (${exec.role.toUpperCase()}) chose "${choice.label}".`, def.tone, "company");
    applyEffects(state, choice.effects, { ...target, city: c.city }, rng, (t, tone) => news(t, tone, "company"), fill(def.title, c), def.id);
    return;
  }
  const managed = def.scope === "shop" && c.shop?.manager;
  if (def.choices?.length && managed) {
    // The store manager handles small shop decisions so the CEO isn't bothered.
    const idx = payable(state, def, c.city, managerChoice(c.shop!, def.choices.length, def.defaultChoice ?? def.choices.length - 1));
    const choice = def.choices[idx]!;
    news(`${fill(def.title, c)} — ${c.shop!.manager!.name} chose "${choice.label}".`, def.tone, "company");
    applyEffects(state, choice.effects, { ...target, city: c.city }, rng, (t, tone) => news(t, tone, "company"), fill(def.title, c), def.id);
    return;
  }
  if (def.choices?.length) {
    state.pendingEvents.push({
      id: `ev${state.nextId++}`, defId: def.id, week: state.week,
      title: fill(def.title, c), text, ...target, city: c.city,
      choices: def.choices.map((ch) => ({ label: ch.label, detail: effectSummary(ch.effects, c.city) || ch.detail })),
      defaultChoice: def.defaultChoice ?? def.choices.length - 1,
    });
    news(`${fill(def.title, c)} — decision needed.`, def.tone, scope);
    return;
  }
  news(text, def.tone, scope);
  applyEffects(state, def.effects ?? [], { ...target, city: c.city }, rng, (t, tone) => news(t, tone, "company"), fill(def.title, c), def.id);
}

/** Apply the player's answers; unanswered events fall back to their default choice. */
/** Answer one pending event right now (instant decision). */
export function resolveEventNow(state: GameState, eventId: string, choice: number, news: (t: string, tone: NewsItem["tone"], scope: NewsItem["scope"]) => void): string | null {
  const p = state.pendingEvents.find((e) => e.id === eventId);
  if (!p) return "That decision was already taken.";
  const def = eventDef(p.defId);
  const ch = def?.choices?.[choice];
  if (!def || !ch) return "Unknown choice.";
  if (!openChoices(state, p)[choice]) return "You don't have the money for that. Borrow at the bank first, or choose something else.";
  const rng = Rng.fromSeed(state.seed, `event:${eventId}`);
  applyEffects(state, ch.effects, p, rng, (t, tone) => news(t, tone, "company"), p.title, p.defId);
  state.pendingEvents = state.pendingEvents.filter((e) => e !== p);
  return null;
}

export function resolvePendingEvents(state: GameState, answers: Map<string, number>, rng: Rng, news: (t: string, tone: NewsItem["tone"], scope: NewsItem["scope"]) => void): void {
  for (const p of state.pendingEvents) {
    const def = eventDef(p.defId);
    if (!def?.choices) continue;
    const answered = answers.get(p.id);
    const idx = payable(state, def, p.city ?? state.startCity, answered !== undefined && def.choices[answered] ? answered : p.defaultChoice);
    const choice = def.choices[idx]!;
    if (answered === undefined) news(`No answer on "${p.title}" — went with "${choice.label}".`, "neutral", "company");
    applyEffects(state, choice.effects, p, rng, (t, tone) => news(t, tone, "company"), p.title, p.defId);
  }
  state.pendingEvents = [];
}

const P_SHOP = 0.18;
const P_CITY = 0.12;
const P_WORLD = 0.07;

export function rollEvents(state: GameState, cities: CityId[], rng: Rng, news: (t: string, tone: NewsItem["tone"], scope: NewsItem["scope"]) => void): void {
  // Chains first.
  const due = state.scheduledEvents.filter((s) => s.week <= state.week);
  state.scheduledEvents = state.scheduledEvents.filter((s) => s.week > state.week);
  for (const s of due) {
    const def = eventDef(s.defId);
    if (def && (!s.shopId || state.shops[s.shopId])) fire(state, def, s, rng, news);
  }

  let choiceBudget = state.pendingEvents.length > 0 ? 0 : 1;
  const pick = (scope: EventDef["scope"][], target: EventTarget): void => {
    const c = contextFor(state, target);
    const pool = EVENTS.filter((e) =>
      scope.includes(e.scope) && !e.chainOnly &&
      (state.eventCooldowns[e.id] ?? -1) <= state.week &&
      (choiceBudget > 0 || !e.choices?.length) &&
      (!e.when || e.when(c)));
    const total = pool.reduce((a, e) => a + e.weight, 0);
    if (total <= 0) return;
    let r = rng.next() * total;
    for (const e of pool) {
      r -= e.weight;
      if (r <= 0) {
        if (e.choices?.length) choiceBudget -= 1;
        fire(state, e, target, rng, news);
        return;
      }
    }
  };

  for (const shop of Object.values(state.shops)) {
    if (shop.status === "open" && rng.chance(P_SHOP)) pick(["shop"], { shopId: shop.id, districtId: shop.districtId, city: shop.city });
  }
  for (const city of cities) {
    if (!rng.chance(P_CITY)) continue;
    const here = (d: DistrictState) => Object.values(state.shops).some((s) => s.districtId === d.id);
    // Nobody tells you about the outer quarter as long as you have no café there.
    const districts = Object.values(state.districts).filter((d) => d.city === city && (d.kind !== "suburb" || here(d)));
    const mine = districts.filter(here);
    const d = mine.length && rng.chance(0.6) ? rng.pick(mine) : rng.pick(districts);
    pick(["district", "city"], { districtId: d.id, city });
  }
  if (rng.chance(P_WORLD)) pick(["world"], { city: state.startCity });
}
