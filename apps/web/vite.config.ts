import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const backend = `127.0.0.1:${process.env.MARKETPULSE_API_PORT ?? 3001}`;

const proxy = {
  "/api": { target: `http://${backend}` },
  "/ws": { target: `ws://${backend}`, ws: true },
};

export default defineConfig({
  envDir: "../..",
  plugins: [react(), tailwindcss()],
  server: { host: "127.0.0.1", strictPort: true, proxy },
  preview: { proxy },
});
