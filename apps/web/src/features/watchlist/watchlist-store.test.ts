// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { createWatchlistStore, watchlistStorageKey } from "./watchlist-store";

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("watchlist preferences", () => {
  it("persists symbol changes across new store instances", () => {
    const first = createWatchlistStore();
    first.getState().toggle("AAPL");
    first.getState().toggle("MSFT");
    const second = createWatchlistStore();
    expect(second.getState().symbols).toEqual(["AAPL", "MSFT"]);
    second.getState().toggle("AAPL");
    expect(createWatchlistStore().getState().symbols).toEqual(["MSFT"]);
  });

  it("recovers from malformed data and retains only valid unique symbols", () => {
    localStorage.setItem(watchlistStorageKey, "{");
    expect(createWatchlistStore().getState().symbols).toEqual([]);
    localStorage.setItem(
      watchlistStorageKey,
      JSON.stringify(["AAPL", 5, "invalid", "AAPL", "BRK.B"]),
    );
    expect(createWatchlistStore().getState().symbols).toEqual([
      "AAPL",
      "BRK.B",
    ]);
  });

  it("can save a favorite for the session when storage writes fail", () => {
    const store = createWatchlistStore();
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("Storage blocked");
    });
    store.getState().toggle("AAPL");
    expect(store.getState().symbols).toEqual(["AAPL"]);
  });
});
