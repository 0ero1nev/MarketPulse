import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { stocksQuery } from "../services/api/market";
import { useMarketStore } from "../stores/market-store";
import {
  firstStream,
  listing,
  quote,
  secondStream,
} from "../test/live-fixture";
import { reconcileMarketQueries } from "./market-connection";

const response = (streamId: string) =>
  Response.json({
    streamId,
    simulated: true,
    stocks: [listing("AAPL", "Apple", 12000)],
  });

afterEach(() => {
  vi.unstubAllGlobals();
  useMarketStore.setState(useMarketStore.getInitialState(), true);
});

it("rejects a delayed REST reply that belongs to the previous stream", async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  let complete: ((response: Response) => void) | undefined;
  vi.stubGlobal(
    "fetch",
    vi.fn(
      () =>
        new Promise((resolve: (value: Response) => void) => {
          complete = resolve;
        }),
    ),
  );
  const pending = client.fetchQuery(stocksQuery());
  useMarketStore
    .getState()
    .receive("snapshot", secondStream, [quote("AAPL", 0)]);
  complete?.(response(firstStream));
  await expect(pending).rejects.toThrow("different market stream");
  expect(client.getQueryData(stocksQuery().queryKey)).toBeUndefined();
  client.clear();
});

it("cancels active old-stream requests and refreshes subscribed queries after a restart", async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  const { receive } = useMarketStore.getState();
  receive("snapshot", firstStream, [quote("AAPL", 1)]);
  let originalSignal: AbortSignal | null | undefined;
  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockResolvedValueOnce(response(firstStream))
    .mockImplementationOnce((_input, options) => {
      originalSignal = options?.signal;
      return new Promise((_, reject) => {
        originalSignal?.addEventListener(
          "abort",
          () => reject(originalSignal?.reason),
          { once: true },
        );
      });
    })
    .mockResolvedValueOnce(response(secondStream));
  vi.stubGlobal("fetch", fetch);
  const observer = new QueryObserver(client, {
    ...stocksQuery(),
    staleTime: Infinity,
  });
  const unobserve = observer.subscribe(() => undefined);
  const disconnect = reconcileMarketQueries(client);
  try {
    await vi.waitFor(() =>
      expect(observer.getCurrentResult().data?.streamId).toBe(firstStream),
    );
    void observer.refetch();
    expect(originalSignal?.aborted).toBe(false);
    receive("snapshot", secondStream, [quote("AAPL", 0)]);
    await vi.waitFor(() =>
      expect(observer.getCurrentResult().data?.streamId).toBe(secondStream),
    );
    expect(originalSignal?.aborted).toBe(true);
    expect(fetch).toHaveBeenCalledTimes(3);
  } finally {
    unobserve();
    disconnect();
    client.clear();
  }
});

it("retries active failed requests when live service recovers on the same stream", async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  const { receive, setStatus } = useMarketStore.getState();
  receive("snapshot", firstStream, [quote("AAPL", 1)]);
  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockRejectedValueOnce(new TypeError("Unavailable"))
    .mockResolvedValueOnce(response(firstStream));
  vi.stubGlobal("fetch", fetch);
  const observer = new QueryObserver(client, stocksQuery());
  const unobserve = observer.subscribe(() => undefined);
  const disconnect = reconcileMarketQueries(client);
  try {
    await vi.waitFor(() =>
      expect(observer.getCurrentResult().isError).toBe(true),
    );
    setStatus("reconnecting");
    setStatus("live");
    await vi.waitFor(() =>
      expect(observer.getCurrentResult().isSuccess).toBe(true),
    );
    expect(fetch).toHaveBeenCalledTimes(2);
  } finally {
    unobserve();
    disconnect();
    client.clear();
  }
});
