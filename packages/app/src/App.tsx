import { useEffect } from "react";
import { loadGame } from "./lib/saveStore";
import { warmUp } from "./map/plans";
import { AUTOSAVE_SLOT, useApp } from "./store";
import { TitleScreen } from "./screens/TitleScreen";
import { NewGameScreen } from "./screens/NewGameScreen";
import { GameShell } from "./screens/GameShell";

export function App() {
  const screen = useApp((s) => s.screen);
  // While you look at the title, the map of your saved game gets ready.
  const waiting = screen !== "game";
  useEffect(() => (waiting ? warmUp(async () => (await loadGame(AUTOSAVE_SLOT))?.cities ?? []) : undefined), [waiting]);
  if (screen === "newGame") return <NewGameScreen />;
  if (screen === "game") return <GameShell />;
  return <TitleScreen />;
}
