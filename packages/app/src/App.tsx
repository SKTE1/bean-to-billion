import { useApp } from "./store";
import { TitleScreen } from "./screens/TitleScreen";
import { NewGameScreen } from "./screens/NewGameScreen";
import { GameShell } from "./screens/GameShell";

export function App() {
  const screen = useApp((s) => s.screen);
  if (screen === "newGame") return <NewGameScreen />;
  if (screen === "game") return <GameShell />;
  return <TitleScreen />;
}
