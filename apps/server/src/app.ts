import cors from "@fastify/cors";
import Fastify from "fastify";
import type { MarketDataProvider } from "./providers/market-data.js";
import { SimulatedMarket } from "./providers/simulated-market.js";
import { registerMarketRoutes } from "./routes/market.js";
import { registerMarketSocket } from "./websocket/market-socket.js";

interface AppOptions {
  provider?: MarketDataProvider;
  logger?: boolean;
  allowedOrigins?: string[];
}

export function buildApp({
  provider = new SimulatedMarket(),
  logger = true,
  allowedOrigins,
}: AppOptions = {}) {
  const app = Fastify({ logger });
  app.register(cors, {
    origin: allowedOrigins ?? [],
    methods: ["GET", "HEAD"],
    allowedHeaders: ["Accept"],
  });
  app.addHook("onReady", async () => provider.start());
  app.addHook("onClose", async () => provider.stop());

  registerMarketRoutes(app, provider);
  registerMarketSocket(app, provider, allowedOrigins);
  return app;
}
