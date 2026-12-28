import type { Avatar } from "@b2b/engine";
import { useApp } from "../store";
import { Portrait } from "./Portrait";

/** Your own face, as you chose it. */
export function You({ size, className, look }: { size?: number; className?: string; look?: Avatar }) {
  const game = useApp((s) => s.game);
  return <Portrait name={game?.playerName || "You"} role="player" size={size} className={className} look={look ?? game?.avatar} />;
}
