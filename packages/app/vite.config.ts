import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

// GitHub Pages serves from /<repo>/ — override with BASE_PATH in CI.
const base = process.env.BASE_PATH ?? "/";

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.svg", "apple-touch-icon-180x180.png"],
      manifest: {
        name: "Bean to Billion",
        short_name: "Bean2Billion",
        description: "Grow a single coffee shop into a global empire.",
        theme_color: "#86cfe6",
        background_color: "#86cfe6",
        display: "standalone",
        orientation: "portrait",
        start_url: base,
        scope: base,
        icons: [
          { src: "pwa-64x64.png", sizes: "64x64", type: "image/png" },
          { src: "pwa-192x192.png", sizes: "192x192", type: "image/png" },
          { src: "pwa-512x512.png", sizes: "512x512", type: "image/png" },
          { src: "maskable-icon-512x512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,woff2}"],
        maximumFileSizeToCacheInBytes: 6_000_000,
        // Pictures of the cities: fetched when first seen, then kept for offline play.
        runtimeCaching: [{ urlPattern: /\/art\/.*\.webp$/, handler: "StaleWhileRevalidate", options: { cacheName: "art", expiration: { maxEntries: 260 } } }],
      },
    }),
  ],
});
