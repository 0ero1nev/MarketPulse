import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv } from "vite";
import {
  resolveApiOrigin,
  resolveSocketUrl,
} from "./src/services/market-endpoints.ts";

const backend = `127.0.0.1:${process.env.MARKETPULSE_API_PORT ?? 3001}`;
const envDir = fileURLToPath(new URL("../..", import.meta.url));

const proxy = {
  "/api": { target: `http://${backend}` },
  "/ws": { target: `ws://${backend}`, ws: true },
};

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, envDir, "VITE_");
  if (process.env.VERCEL === "1") {
    const apiOrigin = resolveApiOrigin(env.VITE_API_URL, true);
    if (!apiOrigin) throw new Error("Vercel requires VITE_API_URL");
    resolveSocketUrl(env.VITE_WS_URL, apiOrigin, apiOrigin);
  }

  return {
    envDir,
    plugins: [react(), tailwindcss()],
    server: { host: "127.0.0.1", strictPort: true, proxy },
    preview: { proxy },
  };
});
