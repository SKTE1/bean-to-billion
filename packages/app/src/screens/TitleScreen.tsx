import { useEffect, useState } from "react";
import { CITIES, type CityId } from "@b2b/engine";
import { AUTOSAVE_SLOT, canLoadVersion, useApp } from "../store";
import { getMeta, loadGame, type SaveMeta } from "../lib/saveStore";
import { applyTheme } from "../lib/settings";
import { usdShort } from "../lib/format";
import { useRestore } from "../components/BackupCard";
import { Art } from "../ui/Art";
import { Icon } from "../ui/Icon";

/** The name of the game; the o of "Billion" is a coffee bean. */
export function Wordmark() {
  return (
    <h1 className="wordmark" aria-label="Bean to Billion">
      <span aria-hidden>Bean</span>
      <span aria-hidden>
        <i>to</i>Billi
        <svg viewBox="0 0 56 62"><g transform="rotate(24 28 31)"><path d="M28 2C43 2 52 14 52 31S43 60 28 60 4 48 4 31 13 2 28 2Z" fill="currentColor" /><path d="M31 4C20 17 40 27 29 39c-5 6-5 12-2 19" fill="none" strokeWidth="5.5" strokeLinecap="round" /></g></svg>
        n
      </span>
    </h1>
  );
}

export function TitleScreen() {
  const go = useApp((s) => s.go), load = useApp((s) => s.load), theme = useApp((s) => s.theme);
  const [meta, setMeta] = useState<SaveMeta | null>(null);
  const { pick, input, msg } = useRestore();

  useEffect(() => { getMeta(AUTOSAVE_SLOT).then(setMeta).catch(() => setMeta(null)); }, []);
  // The map may have left the sky in the status bar.
  useEffect(() => applyTheme(theme), [theme]);

  const resume = async () => { const state = await loadGame(AUTOSAVE_SLOT); if (state) load(state); };
  const ok = !!meta && canLoadVersion(meta.schemaVersion);

  return (
    <main className="title-screen">
      <Art name="title" />
      <header>
        <Wordmark />
        <p className="title-line">From one espresso machine to a global empire</p>
      </header>
      <div className="title-actions">
        {meta && !ok && <p className="title-note">Your save is from an older preview and can't be loaded. Start a new game.</p>}
        {msg && <p className="title-note" role="status">{msg}</p>}
        {ok && (
          <button className="btn primary resume" onClick={resume}>
            <span>Continue<span className="btn-sub">{meta.companyName} · week {meta.week + 1}{meta.worth !== undefined ? ` · worth ${usdShort(meta.worth)}` : ` · ${CITIES[meta.city as CityId]?.name ?? ""}`}</span></span>
            <span className="go"><Icon name="play" size={22} /></span>
          </button>
        )}
        <button className={ok ? "btn" : "btn primary"} onClick={() => go("newGame")}>New game</button>
        <div className="title-foot">
          <button onClick={pick}><Icon name="download" size={19} />Load a backup</button>
          <span>Version 0.32.3</span>
        </div>
        {input}
      </div>
    </main>
  );
}
