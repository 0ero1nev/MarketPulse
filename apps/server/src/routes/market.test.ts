import {
  apiErrorSchema,
  healthResponseSchema,
  historyResponseSchema,
  maxSubscriptionSymbols,
  stockResponseSchema,
  stocksResponseSchema,
} from "@marketpulse/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "../app.js";
import { marketFixture, streamId } from "../test/market-fixture.js";

describe("market HTTP API", () => {
  let fixture: ReturnType<typeof marketFixture>;
  let app: ReturnType<typeof buildApp>;

  beforeEach(() => {
    fixture = marketFixture();
    app = buildApp({ provider: fixture.provider, logger: false });
  });

  afterEach(async () => {
    await app.close();
  });

  it("returns validated health, stock list, detail, and default history from the same stream", async () => {
    const health = await app.inject("/api/health");
    expect(health.statusCode).toBe(200);
    expect(healthResponseSchema.parse(health.json())).toEqual({
      status: "ok",
      simulated: true,
      streamId,
    });
    const list = await app.inject("/api/stocks");
    expect(list.statusCode).toBe(200);
    expect(list.headers["cache-control"]).toBe("no-store");
    const market = stocksResponseSchema.parse(list.json());
    expect(market.streamId).toBe(streamId);
    expect(market.stocks).toHaveLength(72);
    expect(market.stocks.length).toBeLessThanOrEqual(maxSubscriptionSymbols);
    expect(new Set(market.stocks.map(({ stock }) => stock.symbol)).size).toBe(
      market.stocks.length,
    );

    const detail = await app.inject("/api/stocks/BRK.B");
    expect(detail.statusCode).toBe(200);
    const stock = stockResponseSchema.parse(detail.json());
    expect(stock.data).toEqual(
      market.stocks.find((row) => row.stock.symbol === "BRK.B"),
    );
    fixture.advance();
    const next = stockResponseSchema.parse(
      (await app.inject("/api/stocks/BRK.B")).json(),
    );
    const history = await app.inject("/api/stocks/BRK.B/history");
    expect(history.statusCode).toBe(200);
    expect(history.headers["cache-control"]).toBe("no-store");
    const data = historyResponseSchema.parse(history.json());
    expect(data).toMatchObject({
      streamId,
      range: "1D",
      throughSequence: next.data.quote.sequence,
    });
    expect(data.candles.at(-1)?.closeCents).toBe(next.data.quote.priceCents);
  });

  it("allows only configured browser origins for REST and preflight", async () => {
    await app.close();
    fixture = marketFixture();
    const origin = "https://market.example";
    app = buildApp({
      provider: fixture.provider,
      logger: false,
      allowedOrigins: [origin],
    });
    const allowed = await app.inject({
      url: "/api/stocks",
      headers: { origin },
    });
    expect(allowed.statusCode).toBe(200);
    expect(allowed.headers["access-control-allow-origin"]).toBe(origin);
    expect(allowed.headers.vary).toContain("Origin");
    const preflight = await app.inject({
      method: "OPTIONS",
      url: "/api/stocks",
      headers: {
        origin,
        "access-control-request-method": "GET",
        "access-control-request-headers": "accept",
      },
    });
    expect(preflight.statusCode).toBe(204);
    expect(preflight.headers["access-control-allow-origin"]).toBe(origin);
    expect(preflight.headers["access-control-allow-methods"]).toContain("GET");
    for (const rejected of [
      "https://market.example.evil.test",
      "http://market.example",
      "null",
    ]) {
      const response = await app.inject({
        url: "/api/stocks",
        headers: { origin: rejected },
      });
      expect(response.headers["access-control-allow-origin"]).toBeUndefined();
      const options = await app.inject({
        method: "OPTIONS",
        url: "/api/stocks",
        headers: { origin: rejected, "access-control-request-method": "GET" },
      });
      expect(options.headers["access-control-allow-origin"]).toBeUndefined();
    }
    const health = await app.inject("/api/health");
    expect(health.statusCode).toBe(200);
  });

  it.each([
    ["/api/stocks/aapl", 400, "INVALID_REQUEST"],
    ["/api/stocks/AAPL/history?range=5D", 400, "INVALID_REQUEST"],
    ["/api/stocks/AAPL/history?range=1D&range=1W", 400, "INVALID_REQUEST"],
    ["/api/stocks/AAPL/history?extra=1", 400, "INVALID_REQUEST"],
    ["/api/stocks/MISSING", 404, "NOT_FOUND"],
    ["/api/stocks/MISSING/history", 404, "NOT_FOUND"],
    ["/api/unknown", 404, "NOT_FOUND"],
  ])("maps %s to its structured error", async (url, status, code) => {
    const response = await app.inject(url);
    expect(response.statusCode).toBe(status);
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(apiErrorSchema.parse(response.json()).error.code).toBe(code);
  });

  it("returns 503 for an unavailable provider and hides unexpected provider errors", async () => {
    await app.ready();
    fixture.provider.stop();
    for (const url of [
      "/api/health",
      "/api/stocks",
      "/api/stocks/AAPL",
      "/api/stocks/AAPL/history",
    ]) {
      const response = await app.inject(url);
      expect(response.statusCode).toBe(503);
      expect(apiErrorSchema.parse(response.json()).error.code).toBe(
        "UNAVAILABLE",
      );
    }
    fixture.provider.start();
    vi.spyOn(fixture.provider, "listStocks").mockImplementation(() => {
      throw new Error("Private provider error");
    });
    const failed = await app.inject("/api/stocks");
    expect(failed.statusCode).toBe(500);
    expect(apiErrorSchema.parse(failed.json()).error.code).toBe("INTERNAL");
    expect(failed.body).not.toContain("Private provider error");
  });
});
