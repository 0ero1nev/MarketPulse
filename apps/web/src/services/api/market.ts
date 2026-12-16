import {
  apiErrorSchema,
  historyResponseSchema,
  stockResponseSchema,
  stocksResponseSchema,
  type Range,
} from "@marketpulse/shared";
import { queryOptions } from "@tanstack/react-query";

export class MarketApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "MarketApiError";
  }
}

async function request<T>(
  path: string,
  schema: { parse(input: unknown): T },
  signal: AbortSignal,
) {
  const response = await fetch(path, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
  });
  if (!response.ok) {
    const error = apiErrorSchema.safeParse(
      await response.json().catch(() => undefined),
    );
    throw new MarketApiError(
      error.success ? error.data.error.message : "Market data is unavailable",
      response.status,
    );
  }
  const payload: unknown = await response.json();
  return schema.parse(payload);
}

const stockPath = (symbol: string) =>
  `/api/stocks/${encodeURIComponent(symbol)}`;

export const stocksQuery = () =>
  queryOptions({
    queryKey: ["market", "stocks"],
    queryFn: ({ signal }) =>
      request("/api/stocks", stocksResponseSchema, signal),
  });

export const stockQuery = (symbol: string) =>
  queryOptions({
    queryKey: ["market", "stock", symbol],
    async queryFn({ signal }) {
      const result = await request(
        stockPath(symbol),
        stockResponseSchema,
        signal,
      );
      if (result.data.stock.symbol !== symbol) {
        throw new Error("Unexpected stock in market response");
      }
      return result;
    },
  });

export const historyQuery = (symbol: string, range: Range) =>
  queryOptions({
    queryKey: ["market", "history", symbol, range],
    staleTime: 30_000,
    async queryFn({ signal }) {
      const result = await request(
        `${stockPath(symbol)}/history?range=${range}`,
        historyResponseSchema,
        signal,
      );
      if (result.symbol !== symbol || result.range !== range) {
        throw new Error("Unexpected symbol or range in history response");
      }
      return result;
    },
  });
