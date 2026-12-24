import { useState } from "react";
import { useTheme } from "../lib/settings";

/** Address of a picture made by packages/city/tools/art.mjs: public/art/<name>-<light|dark>.webp */
export const artUrl = (name: string, theme: "light" | "dark") => `${import.meta.env.BASE_URL}art/${name}-${theme}.webp`;

/** A picture of the game world in the current theme. Shows nothing but its soft backdrop when the picture is not there. */
export function Art({ name, alt = "", className }: { name: string; alt?: string; className?: string }) {
  const src = artUrl(name, useTheme());
  const [gone, setGone] = useState<string | null>(null);
  return <span className={`art ${className ?? ""}`}>{gone === src ? null : <img src={src} alt={alt} draggable={false} onError={() => setGone(src)} />}</span>;
}
