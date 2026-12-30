import { useRef, useState } from "react";
import type { GameState } from "@b2b/engine";
import { packSave, unpackSave } from "../lib/saveFile";
import { saveGame } from "../lib/saveStore";
import { AUTOSAVE_SLOT, canLoadVersion, useApp } from "../store";
import { Icon, IconTile } from "../ui/Icon";

/** Loading a backup from a file: `pick` opens the files, `input` has to be somewhere on the page. */
export function useRestore() {
  const load = useApp((s) => s.load);
  const ref = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState("");
  const importSave = async (file: File) => {
    try {
      const data = unpackSave(await file.text());
      if (!canLoadVersion(data.schemaVersion) || !data.entities || !data.shops) throw new Error("incompatible");
      if (!confirm(`Load "${data.companyName}" (week ${data.week + 1})? This replaces the game on this device.`)) return;
      load(data);
      // Keep it at once: whoever closes the app right after loading must find this game again.
      await saveGame(AUTOSAVE_SLOT, useApp.getState().game!);
      setMsg("Backup loaded.");
    } catch {
      setMsg("That file isn't a compatible Bean to Billion save.");
    }
  };

  const input = <input ref={ref} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void importSave(f); e.target.value = ""; }} />;
  return { pick: () => ref.current?.click(), input, msg, setMsg };
}

/** The game as a file on the phone. */
export function saveCopy(game: GameState): void {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([packSave(game)], { type: "application/json" }));
  a.download = `bean-to-billion-${game.companyName.replace(/\W+/g, "-").toLowerCase()}-w${game.week + 1}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export function BackupCard() {
  const game = useApp((s) => s.game)!;
  const { pick, input, msg, setMsg } = useRestore();

  const exportSave = () => {
    saveCopy(game);
    setMsg("Backup saved. Keep it in Files or iCloud Drive.");
  };

  return (
    <div className="card">
      <div className="line"><IconTile name="safe" tone="teal" /><span className="grow"><b>Backup</b><small className="muted">The game saves itself on this device. Your phone may clear it if you stay away for weeks, so keep a copy.</small></span></div>
      <div className="row">
        <button className="btn small grow" onClick={exportSave}><Icon name="upload" size={19} />Save a copy</button>
        <button className="btn small grow" onClick={pick}><Icon name="download" size={19} />Load a copy</button>
      </div>
      {input}
      {msg && <p className="tiny muted" role="status">{msg}</p>}
    </div>
  );
}
