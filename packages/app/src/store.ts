import type { BoardOutcome } from "@b2b/engine";
import { create } from "zustand";
import { PLAY_ON_WEEKS, SCHEMA_VERSION, addPlayed, applyInstant, canPlayOn, haltNow, knownNow, migrateState, newGame, resolveWeek, startPlayed, type PlayOnFor, type PlayedOn, type Avatar, type BlocId, type CityId, type Decision, type GameState, type LandmarkId, type MegaKind, type ProductId, type SportId, type WeekReport } from "@b2b/engine";
import { dropWaiting, onSaved, saveGame, saveSoon } from "./lib/saveStore";
import { loadMentor, loadSeen, loadTheme, saveMentor, saveSeen, saveTheme, type ThemePref } from "./lib/settings";

export type Screen = "title" | "newGame" | "game";
export type Tab = "desk" | "shop" | "city" | "finance";
/** "desk" is the building with all floors, "today" the desk itself. */
export type Department = "desk" | "today" | "chain" | "csuite" | "growth" | "rnd" | "supply" | "owners" | "market" | "finance" | "marketing" | "hr" | "floors" | "franchise" | "trophies";
/** A building / location on the city map that opens as its own page. */
export type Place =
  | { kind: "office"; dept: Department }
  | { kind: "shop"; shopId: string }
  | { kind: "bank"; tab?: "debts" }
  | { kind: "agency" }
  | { kind: "land" }
  | { kind: "plot"; plotId: string }
  | { kind: "lease"; listingId: string }
  | { kind: "exchange" }
  | { kind: "funds" }
  | { kind: "law" }
  | { kind: "politics"; bloc?: BlocId }
  | { kind: "world" }
  | { kind: "rivals" }
  | { kind: "crown" }
  | { kind: "dining" }
  | { kind: "property" }
  | { kind: "hotels" }
  | { kind: "hotel"; hotelId: string }
  | { kind: "stores"; tab?: "regions"; /** The city on the map of the regions. */ city?: CityId }
  | { kind: "region"; regionId: string }
  | { kind: "sports"; /** Only the clubs that play in this stadium. */ at?: { city: CityId; sport: SportId } }
  | { kind: "club"; clubId: string; /** Open it at the stadium. */ ground?: true }
  | { kind: "air"; tab?: "routes" | "planes" | "airports" | "company" }
  | { kind: "airRoute"; routeId: string }
  | { kind: "newRoute"; a?: CityId; b?: CityId }
  | { kind: "airport"; city: CityId }
  | { kind: "energy"; tab?: "oil" | "power" | "company" }
  | { kind: "block"; id: string }
  | { kind: "plants"; city: CityId }
  | { kind: "industry"; tab?: "make" | "orders" | "company" }
  | { kind: "factory"; city: CityId; product?: ProductId }
  | { kind: "mega"; project?: MegaKind; /** The station of the railway you came from. */ city?: CityId }
  | { kind: "chain"; chainId: string }
  | { kind: "label"; labelId: string }
  | { kind: "newLabel" }
  | { kind: "ai"; tab?: "compute" }
  | { kind: "building"; buildingId: string }
  | { kind: "buildingListing"; listingId: string }
  | { kind: "hotelListing"; listingId: string }
  | { kind: "package"; packId: string }
  | { kind: "restaurant"; restaurantId: string }
  | { kind: "newRestaurant"; listingId: string }
  | { kind: "listed"; listedId: string }
  | { kind: "monument"; id: LandmarkId }
  | { kind: "restyle"; shopId: string }
  | { kind: "hub" }
  | { kind: "startup"; startupId: string };

export type Sheet = { kind: "networth" } | { kind: "money" } | { kind: "rich" } | { kind: "stats" } | { kind: "meeting"; companyId: string } | { kind: "agenda"; companyId: string } | { kind: "outcomes"; items: BoardOutcome[] };

export const AUTOSAVE_SLOT = "autosave";

/** Decisions of the same kind/target replace each other while queued. */
function decisionKey(d: Decision): string {
  switch (d.type) {
    case "setPrice": case "setMenuItem": return `${d.type}:${d.shopId}:${d.item}`;
    case "setBeanTier": case "setHours": case "setMarketing": case "upgradeMachine":
      return `${d.type}:${d.shopId}`;
    case "setPolicy": return `${d.type}:${d.shopId}:${Object.keys(d.policy).join(",")}`;
    case "openShop": return `open:${d.listingId}`;
    case "resolveEvent": return `event:${d.eventId}`;
    default: return `${d.type}:${Math.random()}`;
  }
}

interface AppStore {
  screen: Screen;
  tab: Tab;
  game: GameState | null;
  lastReport: WeekReport | null;
  pending: Decision[];
  busy: boolean;
  selectedShopId: string | null;
  showWeekReport: boolean;
  place: Place | null;
  menuOpen: boolean;
  /** You are changing how you look. */
  face: boolean;
  /** You are in the control room of your spaceport. */
  countdown: boolean;
  /** You go to a parliament yourself, from its page. */
  summons: boolean;
  toast: { text: string; tone: "good" | "bad" } | null;
  /** The phone could not keep the last save. */
  unsaved: boolean;
  viewCity: CityId | null;
  theme: ThemePref;
  mentorOn: boolean;
  /** Tips and steps of the guide you put away, each with the number of its game. */
  seen: string[];
  see: (id: string) => void;
  /** The page that explains the game, and where on it. */
  how: null | "top" | "road";
  setHow: (at: null | "top" | "road") => void;
  /** Event decision pop-ups shown before the weekly report. */
  showEvents: boolean;
  setTheme: (t: ThemePref) => void;
  setMentor: (on: boolean) => void;
  finishEvents: () => void;
  citySheet: boolean;
  sheet: Sheet | null;
  setSheet: (s: Sheet | null) => void;
  setViewCity: (c: CityId) => void;
  setCitySheet: (open: boolean) => void;
  /** Apply decisions immediately (bank, office floors) and show the outcome. */
  act: (...d: Decision[]) => boolean;
  open: (p: Place | null) => void;
  setMenu: (open: boolean) => void;
  setFace: (open: boolean) => void;
  setCountdown: (open: boolean) => void;
  setSummons: (open: boolean) => void;
  selectShop: (id: string) => void;
  closeWeekReport: () => void;
  go: (screen: Screen) => void;
  setTab: (tab: Tab) => void;
  start: (opts: { city: CityId; companyName: string; playerName: string; avatar?: Avatar }) => void;
  load: (state: GameState) => void;
  queue: (...d: Decision[]) => void;
  unqueue: (pred: (d: Decision) => boolean) => void;
  nextWeek: () => Promise<void>;
  /** Weeks that run by themselves: how far they are, and afterwards what happened in them. */
  playing: PlayedOn | null; played: PlayedOn | null;
  playOn: (what: PlayOnFor) => Promise<void>;
  stopPlaying: () => void;
  /** `report`: on to the report of the last of those weeks. */
  closePlayed: (report?: boolean) => void;
}

/** Give the screen the time to draw. */
const breathe = () => new Promise<void>((done) => requestAnimationFrame(() => setTimeout(done)));
let stopped = false;

export const useApp = create<AppStore>((set, get) => ({
  screen: "title",
  tab: "desk",
  game: null,
  lastReport: null,
  pending: [],
  busy: false,
  selectedShopId: null,
  showWeekReport: false,
  place: null,
  menuOpen: false,
  face: false,
  countdown: false,
  summons: false,
  toast: null,
  unsaved: false,
  viewCity: null,
  theme: loadTheme(),
  mentorOn: loadMentor(),
  seen: loadSeen(),
  see: (id) => { const key = `${id}${get().game?.seed ?? ""}`, seen = get().seen; if (!seen.includes(key)) { const next = [...seen, key].slice(-60); saveSeen(next); set({ seen: next }); } },
  how: null,
  setHow: (how) => set({ how }),
  showEvents: false,
  setTheme: (theme) => { saveTheme(theme); set({ theme }); },
  setMentor: (mentorOn) => { saveMentor(mentorOn); set({ mentorOn }); },
  finishEvents: () => set({ showEvents: false, showWeekReport: true }),
  citySheet: false,
  sheet: null,
  setSheet: (sheet) => set({ sheet }),
  setViewCity: (viewCity) => set({ viewCity, citySheet: false, place: null }),
  setCitySheet: (citySheet) => set({ citySheet }),
  act: (...ds) => {
    const g = get().game;
    if (!g) return false;
    const r = applyInstant(g, ds);
    const ok = r.warnings.length === 0;
    // The page of your rivals shows itself what came of it.
    const quiet = ok && (ds.every((d) => ["bidAirport", "setSmall", "crownVote", "crownAgain", "answerRival", "rivalMove", "answerShow", "closeShow", "goFinal"].includes(d.type)) || r.news.length === 0) && ds.every((d) => ["setTemplate", "setFounderHours", "resolveEvent", "partySeen", "partSeen", "tipSeen", "askQuarter", "fillQuarters", "answerShow", "closeShow", "goFinal", "setAvatar", "setFranchise", "setListing", "answerRival", "rivalMove", "crownVote", "crownAgain", "crownSeen", "crownLook", "crownTeam"].includes(d.type));
    set({ game: r.state, toast: quiet ? get().toast : { text: ok ? (r.news[0] ?? "Done.") : r.warnings[0]!, tone: ok ? "good" : "bad" } });
    setTimeout(() => set({ toast: null }), 2600);
    saveSoon(AUTOSAVE_SLOT, r.state);
    return ok;
  },
  open: (place) => set({ place, menuOpen: false, ...(place?.kind === "shop" ? { selectedShopId: place.shopId } : {}) }),
  setMenu: (menuOpen) => set({ menuOpen }),
  setFace: (face) => set({ face }),
  setCountdown: (countdown) => set({ countdown }),
  setSummons: (summons) => set({ summons }),
  selectShop: (id) => set({ selectedShopId: id, place: { kind: "shop", shopId: id } }),
  closeWeekReport: () => set({ showWeekReport: false }),
  go: (screen) => set({ screen }),
  // Legacy tab navigation maps onto places.
  setTab: (tab) => {
    const g = get().game;
    const shopId = get().selectedShopId ?? (g ? Object.keys(g.shops)[0] : undefined);
    const place: Place = tab === "city" ? { kind: "agency" }
      : tab === "finance" ? { kind: "office", dept: "finance" }
      : tab === "shop" && shopId ? { kind: "shop", shopId }
      : tab === "shop" ? { kind: "agency" } : { kind: "office", dept: "desk" };
    set({ tab, place, menuOpen: false });
  },
  start: ({ city, companyName, playerName, avatar }) => {
    const game = newGame({ seed: (Math.random() * 2 ** 31) >>> 0, startCity: city, companyName, playerName, ...(avatar ? { avatar } : {}) });
    set({ game, viewCity: null, screen: "game", tab: "desk", lastReport: null, pending: [], selectedShopId: null, showWeekReport: false, place: null, menuOpen: false });
    dropWaiting();
    void saveGame(AUTOSAVE_SLOT, game);
  },
  load: (game) => { dropWaiting(); set({ game: migrateState(game), viewCity: null, screen: "game", tab: "desk", lastReport: null, pending: [], selectedShopId: null, showWeekReport: false, place: null, menuOpen: false }); },
  queue: (...ds) => {
    let pending = [...get().pending];
    for (const d of ds) {
      const k = decisionKey(d);
      pending = [...pending.filter((p) => decisionKey(p) !== k), d];
    }
    set({ pending });
  },
  unqueue: (pred) => set({ pending: get().pending.filter((d) => !pred(d)) }),
  nextWeek: async () => {
    const prev = get().game;
    if (!prev || get().busy || prev.gameOver) return;
    set({ busy: true });
    const r = resolveWeek(prev, get().pending);
    const events = r.state.pendingEvents.length > 0;
    set({ game: r.state, lastReport: r.report, pending: [], busy: false, place: null, showEvents: events, showWeekReport: !events });
    dropWaiting();
    await saveGame(AUTOSAVE_SLOT, r.state);
  },
  playing: null, played: null,
  playOn: async (what) => {
    const from = get().game;
    if (!from || get().busy || !canPlayOn(from)) return;
    stopped = false;
    const known = knownNow(from), p = startPlayed(from);
    set({ busy: true, playing: { ...p }, played: null, place: null, sheet: null });
    let game = from, report = get().lastReport, queue = get().pending;
    dropWaiting();
    while (p.weeks < PLAY_ON_WEEKS && !stopped) {
      await breathe();
      const r = resolveWeek(game, queue); queue = [];
      game = r.state; report = r.report;
      addPlayed(p, game, r.report.small);
      p.halt = haltNow(game, known, what, r.report);
      set({ playing: { ...p, week: [...p.week], heads: [...p.heads] } });
      if (p.halt) break;
      // A big game takes a while to save: now and then is enough on the way.
      if (p.weeks % 8 === 0) await saveGame(AUTOSAVE_SLOT, game);
    }
    // One week needs no summary: that is an ordinary week.
    const one = p.weeks === 1, events = game.pendingEvents.length > 0;
    set({ game, lastReport: report, pending: [], busy: false, playing: null, played: one ? null : p, ...(one ? { showEvents: events, showWeekReport: !events } : {}) });
    await saveGame(AUTOSAVE_SLOT, game);
  },
  stopPlaying: () => { stopped = true; },
  closePlayed: (report) => {
    const p = get().played, s = get().game, events = !!s?.pendingEvents.length;
    // A final that was played, or a week you want to read: the report shows it.
    set({ played: null, showEvents: events, showWeekReport: !events && (!!report || !!p?.halt?.report) });
  },
}));

onSaved((ok) => { if (useApp.getState().unsaved === ok) useApp.setState({ unsaved: !ok }); });

/** Saves we can open (current version, or one migrateState can upgrade). */
export const canLoadVersion = (v: number) => v >= 5 && v <= SCHEMA_VERSION;
export const isCompatibleSave = (s: GameState | null) => !!s && canLoadVersion(s.schemaVersion);
