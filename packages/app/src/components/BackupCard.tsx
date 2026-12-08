import { useRef, useState } from "react";
import { SCHEMA_VERSION, type GameState } from "@b2b/engine";
import { useApp } from "../store";

export function BackupCard() {
  const game = useApp((s) => s.game)!;
  const load = useApp((s) => s.load);
  const input = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState("");

  const exportSave = () => {
    const blob = new Blob([JSON.stringify(game)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `bean-to-billion-${game.companyName.replace(/\W+/g, "-").toLowerCase()}-w${game.week + 1}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    setMsg("Backup saved. Keep it in Files or iCloud Drive.");
  };

  const importSave = async (file: File) => {
    try {
      const data = JSON.parse(await file.text()) as GameState;
      if (data.schemaVersion !== SCHEMA_VERSION || !data.entities || !data.shops) throw new Error("incompatible");
      if (!confirm(`Load "${data.companyName}" (week ${data.week + 1})? Your current game is replaced.`)) return;
      load(data);
      setMsg("Backup loaded.");
    } catch {
      setMsg("That file isn't a compatible Bean to Billion save.");
    }
  };

  return (
    <div className="card">
      <strong>Backup</strong>
      <p className="tiny muted">Your game autosaves on this device. iOS may clear web-app storage if you don't open it for weeks — export a backup now and then.</p>
      <div className="row">
        <button className="mini dark" onClick={exportSave}>Export save</button>
        <button className="mini" onClick={() => input.current?.click()}>Import save</button>
      </div>
      <input ref={input} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void importSave(f); e.target.value = ""; }} />
      {msg && <p className="tiny muted">{msg}</p>}
    </div>
  );
}
