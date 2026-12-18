import {
  apiErrorSchema,
  historyResponseSchema,
  stockResponseSchema,
  stocksResponseSchema,
  type Range,
} from "@marketpulse/shared";
import { queryOptions } from "@tanstack/react-query";

import { useMarketStore } from "../../stores/market-store";

import { simulateLoading } from "../loading-simulation";
import { resolveApiOrigin } from "../market-endpoints";

export const marketQueryKey = ["market"] as const;

export class MarketApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "MarketApiError";
  }
}

async function request<T extends { streamId: string }>(
  operation: "stocks" | "stock" | "history",
  path: string,
  schema: { parse(input: unknown): T },
  signal: AbortSignal,
) {
  const latency = simulateLoading(operation, signal);
  if (latency) await latency;
  signal.throwIfAborted();
  const origin = resolveApiOrigin(
    import.meta.env.VITE_API_URL,
    globalThis.location?.protocol === "https:",
  );
  const response = await fetch(origin + path, {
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
  const data = schema.parse(payload);
  const active = useMarketStore.getState().streamId;
  if (active && data.streamId !== active) {
    throw new Error("REST data belongs to a different market stream");
  }
  return data;
}

const stockPath = (symbol: string) =>
  `/api/stocks/${encodeURIComponent(symbol)}`;

export const stocksQuery = () =>
  queryOptions({
    queryKey: [...marketQueryKey, "stocks"],
    queryFn: ({ signal }) =>
      request("stocks", "/api/stocks", stocksResponseSchema, signal),
  });

export const stockQuery = (symbol: string) =>
  queryOptions({
    queryKey: [...marketQueryKey, "stock", symbol],
    async queryFn({ signal }) {
      const result = await request(
        "stock",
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
    queryKey: [...marketQueryKey, "history", symbol, range],
    staleTime: 30_000,
    async queryFn({ signal }) {
      const result = await request(
        "history",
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
