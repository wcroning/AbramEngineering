import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["apple-touch-icon.png"],
      manifest: {
        name: "Abram Engineering Jobs",
        short_name: "AE Jobs",
        description: "PBS Part B inspection jobs, from email to signed-off Part B",
        theme_color: "#0F2D52",
        background_color: "#F3F5F8",
        display: "standalone",
        start_url: "/",
        icons: [
          { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" },
        ],
      },
      workbox: {
        // The app shell works offline; API data is cached for offline use from milestone 4.
        navigateFallback: "/index.html",
        navigateFallbackDenylist: [/^\/api\//, /^\/auth\//, /^\/google\//],
      },
    }),
  ],
  server: {
    port: 5173,
    proxy: { "/api": "http://localhost:8080", "/auth": "http://localhost:8080", "/google": "http://localhost:8080" },
  },
  test: { name: "web", environment: "jsdom", include: ["src/**/*.test.tsx"] },
} as never);
