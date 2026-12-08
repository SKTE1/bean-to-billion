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
  go: (screen: Screen) => void;
  setTab: (tab: Tab) => void;
  start: (opts: { city: CityId; companyName: string; playerName: string }) => void;
  load: (state: GameState) => void;
  queue: (...d: Decision[]) => void;
  unqueue: (pred: (d: Decision) => boolean) => void;
  nextWeek: (count?: number) => Promise<void>;
}

export const useApp = create<AppStore>((set, get) => ({
  screen: "title",
  tab: "desk",
  game: null,
  lastReport: null,
  pending: [],
  busy: false,
  go: (screen) => set({ screen }),
  setTab: (tab) => set({ tab }),
  start: ({ city, companyName, playerName }) => {
    const game = newGame({ seed: (Math.random() * 2 ** 31) >>> 0, startCity: city, companyName, playerName });
    set({ game, screen: "game", tab: "desk", lastReport: null, pending: [] });
    void saveGame(AUTOSAVE_SLOT, game);
  },
  load: (game) => set({ game, screen: "game", tab: "desk", lastReport: null, pending: [] }),
  queue: (...ds) => {
    let pending = [...get().pending];
    for (const d of ds) {
      const k = decisionKey(d);
      pending = [...pending.filter((p) => decisionKey(p) !== k), d];
    }
    set({ pending });
  },
  unqueue: (pred) => set({ pending: get().pending.filter((d) => !pred(d)) }),
  nextWeek: async (count = 1) => {
    let game = get().game;
    if (!game || get().busy || game.gameOver) return;
    set({ busy: true });
    let report: WeekReport | null = null;
    let decisions = get().pending;
    for (let i = 0; i < count; i++) {
      const r = resolveWeek(game, decisions);
      decisions = [];
      game = r.state;
      report = r.report;
      // Skipping stops as soon as something needs attention.
      if (r.report.warnings.length || game.gameOver) break;
    }
    set({ game, lastReport: report, pending: [], busy: false });
    await saveGame(AUTOSAVE_SLOT, game);
  },
}));

export const isCompatibleSave = (s: GameState | null) => !!s && s.schemaVersion === SCHEMA_VERSION;
