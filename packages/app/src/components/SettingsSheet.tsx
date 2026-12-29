import { useId, useState } from "react";
import { SheetBar } from "./SheetBar";
import { useApp } from "../store";
import { BackupCard } from "./BackupCard";
import { Toggle } from "./ShopCards";
import type { ThemePref } from "../lib/settings";
import { Icon, IconTile } from "../ui/Icon";
import { Portrait } from "../ui/Portrait";
import { You } from "../ui/You";
import { canChangeFace } from "./AvatarEditor";

const DAY = { sky: "#8fd0e0", land: "#a9cf7c", road: "#f3e6cd", roof: "#cf6a43", wall: "#f8e3bd", side: "#e2b777", glass: "#8a5a34", paper: "#fbf6ee", ink: "#d8c6ab", key: "#b9482f" };
const NIGHT = { sky: "#1b2a52", land: "#27465a", road: "#3a4566", roof: "#6d3f56", wall: "#46507a", side: "#333c61", glass: "#ffd27a", paper: "#1e2436", ink: "#434d6d", key: "#f2a65a" };

/** A small phone with a corner of the city on it. */
const scene = (c: typeof DAY) => (
  <>
    <rect width="96" height="128" fill={c.sky} />
    <path d="M-10 62 48 28l70 40v34L48 140-10 106Z" fill={c.land} />
    <path d="M-10 84 106 26v11L-10 96Z" fill={c.road} />
    {[[30, 72, 1], [68, 74, 1.25], [66, 26, 0.8]].map(([x, y, s]) => (
      <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
        <path d="M-13-5v14L0 16V2Z" fill={c.wall} /><path d="M13-5v14L0 16V2Z" fill={c.side} />
        <path d="M-15-6 0-19 15-6 0 3Z" fill={c.roof} /><path d="M-9 2v5l4 2V4Z M4 5v5l4-2V3Z" fill={c.glass} />
      </g>
    ))}
    <rect x="7" y="8" width="44" height="13" rx="6.5" fill={c.paper} /><circle cx="13.500" cy="14.500" r="4.500" fill={c.key} /><rect x="22" y="12.500" width="21" height="4" rx="2" fill={c.ink} />
    <rect x="7" y="104" width="82" height="16" rx="8" fill={c.paper} /><rect x="16" y="110" width="26" height="4" rx="2" fill={c.ink} /><rect x="60" y="107" width="26" height="10" rx="5" fill={c.key} />
  </>
);
function Preview({ look }: { look: ThemePref }) {
  const id = useId();
  return (
    <svg viewBox="0 0 96 128" aria-hidden>
      <clipPath id={`${id}a`}><rect width="96" height="128" rx="15" /></clipPath><clipPath id={`${id}b`}><path d="M96 0v128H18L78 0Z" /></clipPath>
      <g clipPath={`url(#${id}a)`}>{scene(look === "dark" ? NIGHT : DAY)}{look === "system" && <g clipPath={`url(#${id}b)`}>{scene(NIGHT)}</g>}</g>
    </svg>
  );
}

const LOOKS: { id: ThemePref; label: string }[] = [{ id: "light", label: "Day" }, { id: "dark", label: "Night" }, { id: "system", label: "Like phone" }];

export function SettingsSheet() {
  const theme = useApp((s) => s.theme), setTheme = useApp((s) => s.setTheme);
  const mentorOn = useApp((s) => s.mentorOn), setMentor = useApp((s) => s.setMentor);
  const [askSkip, setAskSkip] = useState(() => localStorage.getItem("b2b.skipConfirm") !== "off");
  const close = useApp((s) => s.setMenu), go = useApp((s) => s.go), game = useApp((s) => s.game), face = useApp((s) => s.setFace), how = useApp((s) => s.setHow);
  return (
    <div className="sheet-backdrop" onClick={() => close(false)}>
      <div className="sheet menu" onClick={(e) => e.stopPropagation()}>
        <SheetBar title="Settings" onClose={() => close(false)} />
        <div className="card">
          <strong>Look</strong>
          <div className="looks" role="radiogroup" aria-label="Look">
            {LOOKS.map((o) => <button key={o.id} role="radio" aria-checked={theme === o.id} className={`look ${theme === o.id ? "on" : ""}`} onClick={() => setTheme(o.id)}><Preview look={o.id} />{o.label}</button>)}
          </div>
        </div>
        {game && canChangeFace(game) && <button className="card set-you" onClick={() => { close(false); face(true); }}><You size={58} /><span className="grow"><b>{game.playerName || "You"}</b><small>Change how you look</small></span><Icon name="next" size={20} /></button>}
        <button className="card set-you" onClick={() => { close(false); how("top"); }}><IconTile name="book" tone="gold" size={46} /><span className="grow"><b>How to play</b><small>The whole game on one page</small></span><Icon name="next" size={20} /></button>
        <div className="card lines">
          <div className="set-row"><Portrait name="Rosa" role="mentor" size={40} /><span className="grow"><b>Tips from Rosa</b><small>Your mentor helps you with your first cafés</small></span><Toggle on={mentorOn} onChange={setMentor} /></div>
          <div className="set-row"><IconTile name="calendar" tone="blue" /><span className="grow"><b>Ask before a new week</b><small>So you never skip one by accident</small></span><Toggle on={askSkip} onChange={(v) => { localStorage.setItem("b2b.skipConfirm", v ? "on" : "off"); setAskSkip(v); }} /></div>
        </div>
        <BackupCard />
        <button className="btn ghost" onClick={() => { close(false); go("title"); }}>Save and go to the title</button>
      </div>
    </div>
  );
}
