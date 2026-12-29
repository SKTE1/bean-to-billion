import { useSyncExternalStore } from "react";

export type ThemePref = "system" | "light" | "dark";

const KEY_THEME = "b2b.theme";
const KEY_MENTOR = "b2b.mentor.off";

export const loadTheme = (): ThemePref => (localStorage.getItem(KEY_THEME) as ThemePref) || "system";
export const loadMentor = (): boolean => localStorage.getItem(KEY_MENTOR) !== "1";

/** Resolve the preference and set data-theme on <html> (+ the iOS status-bar colour). */
export function applyTheme(pref: ThemePref): void {
  const dark = pref === "dark" || (pref === "system" && window.matchMedia?.("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", getComputedStyle(document.documentElement).getPropertyValue("--bg").trim() || (dark ? "#141826" : "#fbf6ee"));
}

export function saveTheme(pref: ThemePref): void {
  localStorage.setItem(KEY_THEME, pref);
  applyTheme(pref);
}

export function saveMentor(on: boolean): void {
  if (on) localStorage.removeItem(KEY_MENTOR);
  else localStorage.setItem(KEY_MENTOR, "1");
}

// Follow the OS when the preference is "system".
window.matchMedia?.("(prefers-color-scheme: dark)").addEventListener?.("change", () => applyTheme(loadTheme()));
applyTheme(loadTheme());

const themeNow = (): "light" | "dark" => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");
const onTheme = (f: () => void) => { const o = new MutationObserver(f); o.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] }); return () => o.disconnect(); };
/** The theme on screen right now ("system" already resolved). */
export const useTheme = (): "light" | "dark" => useSyncExternalStore(onTheme, themeNow);

const KEY_SEEN = "b2b.mentor.seen";
/** What Rosa told you already. */
export function loadSeen(): string[] { try { const l: unknown = JSON.parse(localStorage.getItem(KEY_SEEN) ?? "[]"); return Array.isArray(l) ? l.filter((x): x is string => typeof x === "string") : []; } catch { return []; } }
export const saveSeen = (l: string[]): void => localStorage.setItem(KEY_SEEN, JSON.stringify(l));
