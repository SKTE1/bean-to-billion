import { create } from "zustand";
import { newGame, resolveWeek, type CityId, type GameState, type WeekReport } from "@b2b/engine";
import { saveGame } from "./lib/saveStore";

export type Screen = "title" | "newGame" | "game";
export type Tab = "desk" | "shop" | "city" | "finance";

export const AUTOSAVE_SLOT = "autosave";

interface AppStore {
  screen: Screen;
  tab: Tab;
  game: GameState | null;
  lastReport: WeekReport | null;
  busy: boolean;
  go: (screen: Screen) => void;
  setTab: (tab: Tab) => void;
  start: (opts: { city: CityId; companyName: string; playerName: string }) => void;
  load: (state: GameState) => void;
  nextWeek: (count?: number) => Promise<void>;
}

export const useApp = create<AppStore>((set, get) => ({
  screen: "title",
  tab: "desk",
  game: null,
  lastReport: null,
  busy: false,
  go: (screen) => set({ screen }),
  setTab: (tab) => set({ tab }),
  start: ({ city, companyName, playerName }) => {
    const game = newGame({ seed: (Math.random() * 2 ** 31) >>> 0, startCity: city, companyName, playerName });
    set({ game, screen: "game", tab: "desk", lastReport: null });
    void saveGame(AUTOSAVE_SLOT, game);
  },
  load: (game) => set({ game, screen: "game", tab: "desk", lastReport: null }),
  nextWeek: async (count = 1) => {
    let game = get().game;
    if (!game || get().busy) return;
    set({ busy: true });
    let report: WeekReport | null = null;
    for (let i = 0; i < count; i++) {
      const r = resolveWeek(game, []);
      game = r.state;
      report = r.report;
    }
    set({ game, lastReport: report, busy: false });
    await saveGame(AUTOSAVE_SLOT, game);
  },
}));
