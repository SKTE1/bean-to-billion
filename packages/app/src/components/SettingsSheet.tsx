import { useState } from "react";
import { useApp } from "../store";
import { BackupCard } from "./BackupCard";
import { Toggle } from "./ShopCards";
import type { ThemePref } from "../lib/settings";

export function SettingsSheet() {
  const theme = useApp((s) => s.theme);
  const setTheme = useApp((s) => s.setTheme);
  const mentorOn = useApp((s) => s.mentorOn);
  const setMentor = useApp((s) => s.setMentor);
  const [askSkip, setAskSkip] = useState(() => localStorage.getItem("b2b.skipConfirm") !== "off");
  const close = useApp((s) => s.setMenu);
  const go = useApp((s) => s.go);
  const opts: { id: ThemePref; label: string; icon: string }[] = [
    { id: "system", label: "System", icon: "⚙️" }, { id: "light", label: "Light", icon: "☀️" }, { id: "dark", label: "Dark", icon: "🌙" },
  ];
  return (
    <div className="sheet-backdrop" onClick={() => close(false)}>
      <div className="sheet menu" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grip" />
        <div className="row between"><h2>Settings</h2><button className="link" onClick={() => close(false)}>Done</button></div>
        <div className="card">
          <strong>Appearance</strong>
          <div className="seg">
            {opts.map((o) => (
              <button key={o.id} className={theme === o.id ? "on" : ""} onClick={() => setTheme(o.id)}>{o.icon}<small>{o.label}</small></button>
            ))}
          </div>
        </div>
        <div className="card">
          <div className="row between"><span><b>Mentor tips</b><br /><small className="muted">Rosa's hints on the CEO desk</small></span><Toggle on={mentorOn} onChange={setMentor} /></div>
          <div className="row between"><span><b>Ask before a new week</b><br /><small className="muted">"Skip to the next week?"</small></span><Toggle on={askSkip} onChange={(v) => { localStorage.setItem("b2b.skipConfirm", v ? "on" : "off"); setAskSkip(v); }} /></div>
        </div>
        <BackupCard />
        <button className="btn ghost" onClick={() => { close(false); go("title"); }}>Save & quit to title</button>
        <p className="tiny muted center">More settings coming later.</p>
      </div>
    </div>
  );
}
