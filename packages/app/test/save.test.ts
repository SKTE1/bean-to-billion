import { beforeEach, describe, expect, it } from "vitest";
import type { GameState } from "@b2b/engine";
import { loadGame, onSaved, saveGame } from "../src/lib/saveStore";

/** A small phone: keeps things only when a write is finished, and can refuse a few times. */
const kept = new Map<string, unknown>();
let refuse = 0;
const later = (f: () => void) => setTimeout(f, 0);
const store = (t: { oncomplete?: () => void; onabort?: () => void; error?: unknown }) => ({
  put: (v: unknown, k: string) => { const no = refuse > 0; if (no) refuse--; later(() => { if (no) { t.error = new Error("full"); t.onabort?.(); } else { kept.set(k, v); t.oncomplete?.(); } }); return { result: k }; },
  get: (k: string) => { later(() => t.oncomplete?.()); return { result: kept.get(k) }; },
});
(globalThis as unknown as { indexedDB: unknown }).indexedDB = {
  open: () => { const req: { result?: unknown; onsuccess?: () => void } = { result: { transaction: () => { const t = { objectStore: () => store(t) }; return t; }, close: () => {} } }; later(() => req.onsuccess?.()); return req; },
};
const week = (n: number) => ({ week: n }) as unknown as GameState;

describe("keeping the game", () => {
  let said: boolean[] = [];
  beforeEach(() => { kept.clear(); refuse = 0; said = []; onSaved((ok) => said.push(ok)); });

  it("keeps it and says so", async () => {
    expect(await saveGame("a", week(3), 1)).toBe(true);
    expect((await loadGame("a"))?.week).toBe(3);
    expect(said).toEqual([true]);
  });

  it("tries again when the phone refuses for a moment", async () => {
    refuse = 2;
    expect(await saveGame("a", week(4), 1)).toBe(true);
    expect((await loadGame("a"))?.week).toBe(4);
    expect(said).toEqual([true]);
  });

  it("says so when it cannot be kept, and again when it works", async () => {
    refuse = 3;
    expect(await saveGame("a", week(5), 1)).toBe(false);
    expect(await loadGame("a")).toBeNull();
    await saveGame("a", week(6), 1);
    expect(said).toEqual([false, true]);
  });

  it("an older game never comes after a newer one", async () => {
    refuse = 1;
    const old = saveGame("a", week(7), 5), now = saveGame("a", week(8), 5);
    await Promise.all([old, now]);
    await new Promise((r) => setTimeout(r, 20));
    expect((await loadGame("a"))?.week).toBe(8);
  });
});
