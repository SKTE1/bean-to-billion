import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import { App } from "./App";
import { Oops } from "./components/Oops";
import "./styles.css";
import "./css/ui.css";
import "./css/place.css";
import "./css/start.css";
import "./css/sheets.css";
import "./css/hud.css";
import "./css/map.css";
import "./css/cities.css";
import "./css/monuments.css";
import "./css/builder.css";
import "./css/report.css";
import "./css/bank.css";
import "./css/teams.css";
import "./css/office.css";
import "./css/money.css";
import "./css/pages.css";
import "./css/hub.css";
import "./css/rivals.css";
import "./lib/settings";


registerSW({ immediate: true });
// Remember where the finger touched so pages can zoom open from that spot.
window.addEventListener("pointerdown", (e) => {
  document.documentElement.style.setProperty("--tap-x", `${e.clientX}px`);
  document.documentElement.style.setProperty("--tap-y", `${e.clientY}px`);
  // Centre the button ripple on the finger.
  const b = (e.target as HTMLElement | null)?.closest?.(".btn") as HTMLElement | null;
  if (b) { const r = b.getBoundingClientRect(); b.style.setProperty("--rx", `${e.clientX - r.left}px`); b.style.setProperty("--ry", `${e.clientY - r.top}px`); }
}, { passive: true });
// Ask iOS/Chrome not to evict our saves under storage pressure.
navigator.storage?.persist?.().catch(() => {});

// Dev only: lets a test script load a saved game.
if (import.meta.env.DEV) void import("./store").then((m) => { (window as unknown as { __app: unknown }).__app = m.useApp; });

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Oops><App /></Oops>
  </StrictMode>,
);
