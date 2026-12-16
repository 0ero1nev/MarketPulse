import {
  apiErrorSchema,
  healthResponseSchema,
  historyQuerySchema,
  historyResponseSchema,
  stockParamsSchema,
  stockResponseSchema,
  stocksResponseSchema,
  type ApiError,
} from "@marketpulse/shared";
import type { FastifyInstance, FastifyReply } from "fastify";
import type { MarketDataProvider } from "../providers/market-data.js";

function sendError(
  reply: FastifyReply,
  status: number,
  code: ApiError["error"]["code"],
  message: string,
) {
  return reply
    .code(status)
    .send(apiErrorSchema.parse({ error: { code, message } }));
}

export function registerMarketRoutes(
  app: FastifyInstance,
  provider: MarketDataProvider,
) {
  const market = { simulated: true, streamId: provider.streamId } as const;

  app.addHook("onRequest", async (_request, reply) => {
    reply.header("Cache-Control", "no-store");
  });

  app.setNotFoundHandler((_request, reply) =>
    sendError(reply, 404, "NOT_FOUND", "Unknown route"),
  );
  app.setErrorHandler((error, request, reply) => {
    if (
      error instanceof Error &&
      "statusCode" in error &&
      error.statusCode === 400
    ) {
      return sendError(reply, 400, "INVALID_REQUEST", "Invalid request");
    }
    request.log.error(error);
    return sendError(reply, 500, "INTERNAL", "Unexpected market service error");
  });

  app.get("/api/health", (_request, reply) => {
    if (!provider.ready)
      return sendError(reply, 503, "UNAVAILABLE", "Market is not ready");
    return healthResponseSchema.parse({ status: "ok", ...market });
  });

  app.get("/api/stocks", (_request, reply) => {
    if (!provider.ready)
      return sendError(reply, 503, "UNAVAILABLE", "Market is not ready");
    return stocksResponseSchema.parse({
      ...market,
      stocks: provider.listStocks(),
    });
  });

  app.get("/api/stocks/:symbol", (request, reply) => {
    const params = stockParamsSchema.safeParse(request.params);
    if (!params.success)
      return sendError(reply, 400, "INVALID_REQUEST", "Invalid stock symbol");
    if (!provider.ready)
      return sendError(reply, 503, "UNAVAILABLE", "Market is not ready");
    const data = provider.getStock(params.data.symbol);
    if (!data)
      return sendError(reply, 404, "NOT_FOUND", "Unknown stock symbol");
    return stockResponseSchema.parse({ ...market, data });
  });

  app.get("/api/stocks/:symbol/history", (request, reply) => {
    const params = stockParamsSchema.safeParse(request.params);
    const query = historyQuerySchema.safeParse(request.query);
    if (!params.success || !query.success) {
      return sendError(
        reply,
        400,
        "INVALID_REQUEST",
        "Invalid stock symbol or history range",
      );
    }
    if (!provider.ready)
      return sendError(reply, 503, "UNAVAILABLE", "Market is not ready");
    const { symbol } = params.data;
    const { range } = query.data;
    const history = provider.getHistory(symbol, range);
    if (!history)
      return sendError(reply, 404, "NOT_FOUND", "Unknown stock symbol");
    return historyResponseSchema.parse({
      ...market,
      symbol,
      range,
      ...history,
    });
  });
}
