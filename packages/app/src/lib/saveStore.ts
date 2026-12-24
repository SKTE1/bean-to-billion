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
  return new Promise((resolve, reject) => {
    const req = fn(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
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

export const saveGame = (slot: string, state: GameState) =>
  tx("readwrite", (s) => s.put({ state, savedAt: Date.now() }, slot));

export async function loadGame(slot: string): Promise<GameState | null> {
  const rec = await tx<{ state: GameState } | undefined>("readonly", (s) => s.get(slot));
  return rec?.state ?? null;
}

export async function getMeta(slot: string): Promise<SaveMeta | null> {
  const rec = await tx<{ state: GameState; savedAt: number } | undefined>("readonly", (s) => s.get(slot));
  if (!rec) return null;
  let worth: number | undefined;
  try { const w = netWorth(rec.state); if (Number.isFinite(w)) worth = w; } catch { /* older save */ }
  return { slot, worth, playerName: rec.state.playerName, savedAt: rec.savedAt, week: rec.state.week, companyName: rec.state.companyName, city: rec.state.startCity, schemaVersion: rec.state.schemaVersion };
}

export const deleteSave = (slot: string) => tx("readwrite", (s) => s.delete(slot));
