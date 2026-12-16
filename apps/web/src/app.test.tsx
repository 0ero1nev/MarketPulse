// @vitest-environment jsdom
import {
  rangeSettings,
  type Range,
  type StockWithQuote,
} from "@marketpulse/shared";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "./app/app";
import { useMarketStore } from "./stores/market-store";
import { useWatchlist } from "./features/watchlist/watchlist-store";

vi.mock("./features/stock-detail/use-price-chart", async (original) => {
  const actual =
    await original<typeof import("./features/stock-detail/use-price-chart")>();
  return {
    ...actual,
    usePriceChart: () => ({ host: { current: null }, showPoint: vi.fn() }),
  };
});

const streamId = "94040cef-e9d1-4ff8-b6e6-ec7431045cf8";
const asOfMs = Date.UTC(2026, 1, 2, 15);
const simulate = { streamId, simulated: true };

function stock(
  symbol: string,
  name: string,
  priceCents: number,
  previousCloseCents: number,
): StockWithQuote {
  return {
    stock: {
      symbol,
      name,
      exchange: "NASDAQ",
      currency: "USD",
      sector: "Technology",
    },
    quote: { symbol, priceCents, previousCloseCents, asOfMs, sequence: 10 },
  };
}

const apple = stock("AAPL", "Apple", 12345, 12000);
const microsoft = stock("MSFT", "Microsoft", 23100, 24000);

function history(range: Range, closeCents: number) {
  const { bucketSeconds } = rangeSettings[range];
  const time = Math.floor(asOfMs / 1_000 / bucketSeconds) * bucketSeconds;
  return Response.json({
    ...simulate,
    range,
    symbol: "AAPL",
    throughSequence: 10,
    candles: [
      {
        time,
        openCents: closeCents,
        highCents: closeCents,
        lowCents: closeCents,
        closeCents,
        volume: 10,
      },
    ],
  });
}

let queryClient: QueryClient;
const fetchMock = vi.fn<typeof fetch>();

function openApp(path = "/") {
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return user;
}

beforeEach(() => {
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  localStorage.clear();
  useWatchlist.setState({ symbols: [] });
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  useMarketStore.setState(useMarketStore.getInitialState(), true);
  queryClient.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("M2 routes", () => {
  it("renders REST quotes, sorts by price and filters by ticker or name", async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({ ...simulate, stocks: [microsoft, apple] }),
    );
    const user = openApp();
    expect(screen.getByText("Simulated market data")).toBeDefined();
    await screen.findByRole("table");
    const table = () => screen.getByRole("table");
    const rows = () =>
      within(table())
        .getAllByRole("row")
        .slice(1)
        .map((row) => row.textContent);
    expect(rows()[0]).toContain("AAPL");
    expect(rows()[0]).toContain("+2.88%");
    await user.selectOptions(screen.getByLabelText("Sort by"), "priceHigh");
    expect(rows()[0]).toContain("MSFT");
    expect(
      within(table())
        .getByRole("columnheader", { name: "Price" })
        .getAttribute("aria-sort"),
    ).toBe("descending");
    await user.type(screen.getByRole("searchbox"), "msft");
    expect(screen.queryByRole("link", { name: "AAPL Apple" })).toBeNull();
    await user.clear(screen.getByRole("searchbox"));
    await user.type(screen.getByRole("searchbox"), "app");
    expect(screen.getByRole("link", { name: "AAPL Apple" })).toBeDefined();
    await user.type(screen.getByRole("searchbox"), "zz");
    expect(screen.getByText("No stocks match your search")).toBeDefined();
    await user.click(screen.getByRole("button", { name: "Clear search" }));
    expect(rows()).toHaveLength(2);
  });

  it("keeps the live revision when REST arrives late and reorders a price sort on a tick", async () => {
    const { receive } = useMarketStore.getState();
    receive("snapshot", streamId, [
      {
        ...apple.quote,
        priceCents: 25000,
        sequence: 11,
      },
    ]);
    fetchMock.mockResolvedValueOnce(
      Response.json({ ...simulate, stocks: [apple, microsoft] }),
    );
    const user = openApp();
    const table = await screen.findByRole("table");
    await user.selectOptions(screen.getByLabelText("Sort by"), "priceHigh");
    const firstStock = () => within(table).getAllByRole("row")[1]?.textContent;
    expect(firstStock()).toContain("AAPL");
    expect(firstStock()).toContain("$250.00");
    act(() =>
      receive("price_update", streamId, [
        {
          ...microsoft.quote,
          priceCents: 26000,
          sequence: 11,
        },
      ]),
    );
    expect(firstStock()).toContain("MSFT");
  });

  it("handles loading and a recoverable market error", async () => {
    fetchMock
      .mockRejectedValueOnce(new TypeError("network error"))
      .mockResolvedValueOnce(Response.json({ ...simulate, stocks: [apple] }));
    const user = openApp();
    expect(screen.getByText("Loading market data…")).toBeDefined();
    expect((await screen.findByRole("alert")).textContent).toContain(
      "Market data couldn't load",
    );
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("link", { name: "AAPL Apple" }),
    ).toBeDefined();
  });

  it("synchronizes saved stocks between the market and watchlist views", async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({ ...simulate, stocks: [apple] }),
    );
    const user = openApp();
    const watch = await screen.findByRole("button", { name: "Watch AAPL" });
    await user.click(watch);
    expect(watch.getAttribute("aria-pressed")).toBe("true");
    await user.click(screen.getByRole("link", { name: /^Watchlist$/ }));
    expect(
      await screen.findByRole("button", { name: "Watch AAPL" }),
    ).toBeDefined();
    await user.click(screen.getByRole("button", { name: "Watch AAPL" }));
    expect(screen.getByText("Your watchlist is empty")).toBeDefined();
    await user.click(screen.getByRole("link", { name: "Browse market" }));
    expect(
      (await screen.findByRole("button", { name: "Watch AAPL" })).getAttribute(
        "aria-pressed",
      ),
    ).toBe("false");
  });

  it("cancels a pending period and displays history only for the selected range", async () => {
    let cancelled: AbortSignal | null | undefined;
    fetchMock.mockImplementation((input, options) => {
      const path = String(input);
      if (path.endsWith("range=1D")) {
        cancelled = options?.signal;
        return new Promise((_, reject) => {
          cancelled?.addEventListener(
            "abort",
            () => reject(cancelled?.reason),
            { once: true },
          );
        });
      }
      if (path.endsWith("range=1Y"))
        return Promise.resolve(history("1Y", 11111));
      return Promise.resolve(Response.json({ ...simulate, data: apple }));
    });
    const user = openApp("/stocks/AAPL");
    expect(await screen.findByText("Loading price history…")).toBeDefined();
    await waitFor(() => expect(cancelled?.aborted).toBe(false));
    await user.click(screen.getByRole("button", { name: "1Y" }));
    expect(await screen.findByText("$111.11")).toBeDefined();
    expect(cancelled?.aborted).toBe(true);
    expect(
      screen.getByRole("button", { name: "1Y" }).getAttribute("aria-pressed"),
    ).toBe("true");
  });
});
