import { netWorth, type GameState } from "@b2b/engine";

/** Minimal IndexedDB key-value store for save slots (no dependency). */
const DB_NAME = "bean-to-billion";
const STORE = "saves";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const t = db.transaction(STORE, mode), req = fn(t.objectStore(STORE));
      // It counts once the phone has really kept it: a full phone only says no at the very end.
      t.oncomplete = () => resolve(req.result);
      t.onabort = () => reject(t.error ?? req.error);
    });
  } finally { db.close(); }
}

export interface SaveMeta {
  slot: string;
  savedAt: number;
  week: number;
  companyName: string;
  city: string;
  schemaVersion: number;
  playerName: string;
  /** Net worth in cents; missing when an older save cannot tell before it is upgraded. */
  worth?: number;
}

let turn = 0, tell: (ok: boolean) => void = () => {};
/** Who wants to know whether the last save worked. */
export const onSaved = (fn: (ok: boolean) => void): void => { tell = fn; };
/** Saves the game. A phone can lose its storage for a moment, so it tries three times; true when it is kept. */
export async function saveGame(slot: string, state: GameState, pause = 700): Promise<boolean> {
  const mine = ++turn;
  for (let i = 0; i < 3; i++) {
    try {
      await tx("readwrite", (s) => s.put({ state, savedAt: Date.now() }, slot));
      if (mine === turn) tell(true);
      return true;
    } catch { await new Promise((r) => setTimeout(r, pause)); }
    // A newer save is on its way: an older game may never come after it.
    if (mine !== turn) return false;
  }
  tell(false);
  return false;
}

/** Saving a big game takes a moment, so a row of quick taps is saved once, right after the last one, and at once when the app goes to the background. */
const PAUSE_MS = 500;
let waiting: { slot: string; state: GameState } | null = null, timer: ReturnType<typeof setTimeout> | undefined;
export function saveNow(): void {
  clearTimeout(timer);
  const w = waiting;
  waiting = null;
  if (w) void saveGame(w.slot, w.state);
}
export function saveSoon(slot: string, state: GameState): void {
  waiting = { slot, state };
  clearTimeout(timer);
  timer = setTimeout(saveNow, PAUSE_MS);
}
/** A save that is still waiting is older than what is written now. */
export const dropWaiting = (): void => { clearTimeout(timer); waiting = null; };
if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") saveNow(); });
  window.addEventListener("pagehide", saveNow);
}

export async function loadGame(slot: string): Promise<GameState | null> {
  saveNow();
  const rec = await tx<{ state: GameState } | undefined>("readonly", (s) => s.get(slot));
  return rec?.state ?? null;
}

export async function getMeta(slot: string): Promise<SaveMeta | null> {
  saveNow();
  const rec = await tx<{ state: GameState; savedAt: number } | undefined>("readonly", (s) => s.get(slot));
  if (!rec) return null;
  let worth: number | undefined;
  try { const w = netWorth(rec.state); if (Number.isFinite(w)) worth = w; } catch { /* older save */ }
  return { slot, worth, playerName: rec.state.playerName, savedAt: rec.savedAt, week: rec.state.week, companyName: rec.state.companyName, city: rec.state.startCity, schemaVersion: rec.state.schemaVersion };
}

export const deleteSave = (slot: string) => tx("readwrite", (s) => s.delete(slot));
