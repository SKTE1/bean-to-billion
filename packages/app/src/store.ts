import { create } from "zustand";
import { SCHEMA_VERSION, newGame, resolveWeek, type CityId, type Decision, type GameState, type WeekReport } from "@b2b/engine";
import { saveGame } from "./lib/saveStore";

export type Screen = "title" | "newGame" | "game";
export type Tab = "desk" | "shop" | "city" | "finance";

export const AUTOSAVE_SLOT = "autosave";

/** Decisions of the same kind/target replace each other while queued. */
function decisionKey(d: Decision): string {
  switch (d.type) {
    case "setPrice": case "setMenuItem": return `${d.type}:${d.shopId}:${d.item}`;
    case "setBeanTier": case "setHours": case "setMarketing": case "setFounderHours": case "upgradeMachine":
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
  selectShop: (id: string) => void;
  closeWeekReport: () => void;
  go: (screen: Screen) => void;
  setTab: (tab: Tab) => void;
  start: (opts: { city: CityId; companyName: string; playerName: string }) => void;
  load: (state: GameState) => void;
  queue: (...d: Decision[]) => void;
  unqueue: (pred: (d: Decision) => boolean) => void;
  nextWeek: () => Promise<void>;
}

export const useApp = create<AppStore>((set, get) => ({
  screen: "title",
  tab: "desk",
  game: null,
  lastReport: null,
  pending: [],
  busy: false,
  selectedShopId: null,
  showWeekReport: false,
  selectShop: (id) => set({ selectedShopId: id }),
  closeWeekReport: () => set({ showWeekReport: false }),
  go: (screen) => set({ screen }),
  setTab: (tab) => set({ tab }),
  start: ({ city, companyName, playerName }) => {
    const game = newGame({ seed: (Math.random() * 2 ** 31) >>> 0, startCity: city, companyName, playerName });
    set({ game, screen: "game", tab: "desk", lastReport: null, pending: [], selectedShopId: null, showWeekReport: false });
    void saveGame(AUTOSAVE_SLOT, game);
  },
  load: (game) => set({ game, screen: "game", tab: "desk", lastReport: null, pending: [], selectedShopId: null, showWeekReport: false }),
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
    set({ game: r.state, lastReport: r.report, pending: [], busy: false, showWeekReport: true });
    await saveGame(AUTOSAVE_SLOT, r.state);
  },
}));

export const isCompatibleSave = (s: GameState | null) => !!s && s.schemaVersion === SCHEMA_VERSION;
