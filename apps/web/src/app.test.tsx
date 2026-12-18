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
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "./app/app";
import { historyQuery } from "./services/api/market";
import { useMarketStore } from "./stores/market-store";
import { usePortfolio } from "./features/portfolio/stores/portfolio-store";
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
    expect(screen.getByText("Simulated data")).toBeDefined();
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

function pendingRequest<T>() {
  let reject: (error: Error) => void = () => {};
  const promise = new Promise<T>((_, fail) => {
    reject = fail;
  });
  return { promise, reject };
}

describe("asynchronous feedback", () => {
  it("keeps the latest snapshot during a failed refresh and allows recovery", async () => {
    const refresh = pendingRequest<Response>();
    fetchMock
      .mockResolvedValueOnce(Response.json({ ...simulate, stocks: [apple] }))
      .mockReturnValueOnce(refresh.promise)
      .mockResolvedValueOnce(Response.json({ ...simulate, stocks: [] }));

    const user = openApp();
    const stockLink = await screen.findByRole("link", { name: "AAPL Apple" });
    await user.click(screen.getByRole("button", { name: "Refresh data" }));
    expect(
      screen.getByRole<HTMLButtonElement>("button", { name: "Refreshing…" })
        .disabled,
    ).toBe(true);
    expect(stockLink.isConnected).toBe(true);
    refresh.reject(new TypeError("network error"));

    expect((await screen.findByRole("alert")).textContent).toContain(
      "Showing the last available snapshot",
    );
    expect(stockLink.isConnected).toBe(true);
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("No stocks are available")).toBeDefined();
    expect(stockLink.isConnected).toBe(false);
  });

  it("keeps compatible chart data through a background failure and retry", async () => {
    const pending = pendingRequest<Response>();
    fetchMock
      .mockResolvedValueOnce(Response.json({ ...simulate, data: apple }))
      .mockImplementationOnce(async () => history("1D", 11111))
      .mockReturnValueOnce(pending.promise)
      .mockImplementationOnce(async () => history("1D", 11222));

    const user = openApp("/stocks/AAPL");
    expect(await screen.findByText("$111.11")).toBeDefined();
    const chart = within(
      screen.getByRole("figure", { name: "AAPL price chart" }),
    );
    act(() => {
      void queryClient.invalidateQueries({
        queryKey: historyQuery("AAPL", "1D").queryKey,
      });
    });
    expect(await chart.findByText("Refreshing price history…")).toBeDefined();
    expect(chart.getByText("$111.11")).toBeDefined();

    pending.reject(new Error("History temporarily unavailable"));
    expect((await chart.findByRole("alert")).textContent).toContain(
      "Showing the last available history",
    );
    expect(chart.getByText("$111.11")).toBeDefined();
    await user.click(chart.getByRole("button", { name: "Retry chart" }));
    expect(await chart.findByText("$112.22")).toBeDefined();
    expect(chart.queryByText("$111.11")).toBeNull();
  });

  it("disables a pending transaction and accepts one retry after failure", async () => {
    const initialStore = usePortfolio.getState();
    const pending = pendingRequest<void>();
    const save = vi
      .fn()
      .mockReturnValueOnce(pending.promise)
      .mockResolvedValueOnce(undefined);
    usePortfolio.setState({ save, transactions: [] });
    try {
      fetchMock.mockResolvedValueOnce(
        Response.json({ ...simulate, stocks: [apple] }),
      );
      const user = openApp("/portfolio");
      const add = await screen.findByRole<HTMLButtonElement>("button", {
        name: "Add transaction",
      });
      await waitFor(() => expect(add.disabled).toBe(false));
      await user.click(add);
      const form = screen.getByRole<HTMLFormElement>("form", {
        name: "Add transaction",
      });
      const fields = within(form);
      await user.selectOptions(
        fields.getByRole("combobox", { name: "Stock" }),
        "AAPL",
      );
      await user.type(fields.getByLabelText("Quantity"), "2");
      await user.type(fields.getByLabelText("Execution price (USD)"), "100");

      act(() => {
        fireEvent.submit(form);
        fireEvent.submit(form);
      });
      await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
      expect(
        fields.getByRole<HTMLButtonElement>("button", {
          name: "Saving transaction…",
        }).disabled,
      ).toBe(true);
      fireEvent.submit(form);
      expect(save).toHaveBeenCalledTimes(1);

      pending.reject(new Error("Sale exceeds available shares"));
      expect((await fields.findByRole("alert")).textContent).toBe(
        "Sale exceeds available shares",
      );
      expect(fields.getByLabelText<HTMLInputElement>("Quantity").value).toBe(
        "2",
      );
      await user.click(
        fields.getByRole("button", { name: "Save transaction" }),
      );
      await waitFor(() => expect(form.isConnected).toBe(false));
      expect(save).toHaveBeenCalledTimes(2);
    } finally {
      usePortfolio.setState(initialStore, true);
    }
  });
});
