import { gunzipSync, gzipSync } from "fflate";
import type { GameState } from "@b2b/engine";

/**
 * The game as a file to keep or to send. A long game is 30 MB of text, more than most apps let you send, and nearly all of it repeats
 * itself: packed it is a fifth of that. It stays an ordinary .json file, so every phone knows what to do with it.
 */
interface Packed { beanToBillion: 1; company: string; week: number; packed: string }

export function packSave(game: GameState): string {
  const bytes = gzipSync(new TextEncoder().encode(JSON.stringify(game)), { level: 6 }), parts: string[] = [];
  // In pieces: a phone cannot turn millions of bytes into letters in one go. A multiple of 3, so that the pieces fit together.
  for (let i = 0; i < bytes.length; i += 24_576) parts.push(btoa(String.fromCharCode(...bytes.subarray(i, i + 24_576))));
  return JSON.stringify({ beanToBillion: 1, company: game.companyName, week: game.week + 1, packed: parts.join("") } satisfies Packed);
}

/** Reads a packed file, and the plain ones from before. */
export function unpackSave(text: string): GameState {
  const data = JSON.parse(text) as GameState | Packed;
  if (!("packed" in data)) return data;
  const raw = atob(data.packed), bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return JSON.parse(new TextDecoder().decode(gunzipSync(bytes))) as GameState;
}
