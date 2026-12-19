import { useEffect, useState } from "react";
import { IsoShop, LogoMark } from "@b2b/art";
import { AUTOSAVE_SLOT, canLoadVersion, useApp } from "../store";
import { getMeta, loadGame, type SaveMeta } from "../lib/saveStore";
import { CITIES, SCHEMA_VERSION, type CityId } from "@b2b/engine";

export function TitleScreen() {
  const go = useApp((s) => s.go);
  const load = useApp((s) => s.load);
  const [meta, setMeta] = useState<SaveMeta | null>(null);

  useEffect(() => {
    getMeta(AUTOSAVE_SLOT).then(setMeta).catch(() => setMeta(null));
  }, []);

  const resume = async () => {
    const state = await loadGame(AUTOSAVE_SLOT);
    if (state) load(state);
  };

  return (
    <main className="title safe">
      <div className="title-hero">
        <LogoMark size={88} />
        <h1>Bean to Billion</h1>
        <p className="muted">From one espresso machine to a global empire.</p>
        <div className="title-shop"><IsoShop width={220} /></div>
      </div>
      <div className="stack">
        {meta && !canLoadVersion(meta.schemaVersion) && (
          <p className="tiny muted center">Your save is from an older preview and can't be loaded. Start a new game.</p>
        )}
        {meta && canLoadVersion(meta.schemaVersion) && (
          <button className="btn primary" onClick={resume}>
            Continue
            <span className="btn-sub">
              {meta.companyName} · {CITIES[meta.city as CityId]?.name} · Week {meta.week + 1}
            </span>
          </button>
        )}
        <button className={(meta && canLoadVersion(meta.schemaVersion)) ? "btn" : "btn primary"} onClick={() => go("newGame")}>New Game</button>
      </div>
      <p className="tiny muted center">v0.25.0 · Growth across the group</p>
    </main>
  );
}
