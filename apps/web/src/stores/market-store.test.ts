import { describe, expect, it, vi } from "vitest";
import { firstStream, minute, quote, secondStream } from "../test/live-fixture";
import { createMarketStore, selectQuote } from "./market-store";

describe("normalized market state", () => {
  it("applies one state update per batch, preserves unrelated references, and rejects duplicates and stale data", () => {
    const store = createMarketStore();
    const { receive } = store.getState();
    const notify = vi.fn();
    store.subscribe(notify);
    receive("snapshot", firstStream, [quote("AAPL", 3), quote("MSFT", 3)]);
    const originalMicrosoft = store.getState().bySymbol.MSFT;
    receive("price_update", firstStream, [
      quote("AAPL", 4, 13000),
      quote("AAPL", 4),
    ]);
    receive("price_update", firstStream, [quote("AAPL", 3)]);
    receive("price_update", firstStream, [quote("AAPL", 5, 500, minute)]);
    receive("price_update", secondStream, [quote("AAPL", 9, 3000)]);
    expect(notify).toHaveBeenCalledTimes(2);
    expect(store.getState().bySymbol.MSFT).toBe(originalMicrosoft);
    expect(store.getState().bySymbol.AAPL).toMatchObject({
      quote: { sequence: 4 },
      movement: "up",
    });
  });

  it("selects the highest compatible revision and keeps old stream prices out after a restart", () => {
    const store = createMarketStore();
    const { receive } = store.getState();
    const earlier = quote("AAPL", 2);
    const later = quote("AAPL", 6);
    const live = quote("AAPL", 5);
    expect(selectQuote(store.getState(), "AAPL", earlier, firstStream)).toBe(
      earlier,
    );
    receive("snapshot", firstStream, [live, quote("MSFT", 5)]);
    expect(selectQuote(store.getState(), "AAPL", earlier, firstStream)).toBe(
      live,
    );
    expect(selectQuote(store.getState(), "AAPL", later, firstStream)).toBe(
      later,
    );
    const restarted = quote("AAPL", 0);
    receive("snapshot", secondStream, [restarted]);
    expect(selectQuote(store.getState(), "AAPL", later, firstStream)).toBe(
      restarted,
    );
    expect(
      selectQuote(store.getState(), "MSFT", quote("MSFT", 50), firstStream),
    ).toBeUndefined();
  });

  it("bounds the replay buffer across a long session", () => {
    const store = createMarketStore();
    const { receive } = store.getState();
    receive("snapshot", firstStream, [quote("AAPL", 0)]);
    for (let seq = 1; seq < 100; seq++)
      receive("price_update", firstStream, [quote("AAPL", seq)]);
    const entry = store.getState().bySymbol.AAPL;
    expect(entry?.revisions).toHaveLength(32);
    expect(entry?.revisions[0]?.quote.sequence).toBe(68);
    expect(entry?.quote.sequence).toBe(99);
  });
});
