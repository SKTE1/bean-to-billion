import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import { App } from "./App";
import "./styles.css";
import "./lib/settings";

registerSW({ immediate: true });
// Remember where the finger touched so pages can zoom open from that spot.
window.addEventListener("pointerdown", (e) => {
  document.documentElement.style.setProperty("--tap-x", `${e.clientX}px`);
  document.documentElement.style.setProperty("--tap-y", `${e.clientY}px`);
}, { passive: true });
// Ask iOS/Chrome not to evict our saves under storage pressure.
navigator.storage?.persist?.().catch(() => {});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
