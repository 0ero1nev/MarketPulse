// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { dollar, micro, replayLedger } from "../domain/ledger";
import {
  createPortfolioStore,
  portfolioStorageKey,
} from "../stores/portfolio-store";

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

it("persists accepted edits and rejects changes that would invalidate a later sale", () => {
  localStorage.setItem(portfolioStorageKey, "[]");
  const store = createPortfolioStore();
  const buy = {
    symbol: "AAPL",
    side: "BUY",
    quantity: "3",
    price: "100",
    executedAt: 1000,
  } as const;
  const { save, remove } = store.getState();
  save(buy);
  save({ ...buy, side: "SELL", quantity: "2", price: "120", executedAt: 2000 });
  const [original, sell] = store.getState().transactions;
  const before = localStorage.getItem(portfolioStorageKey);
  expect(() => save({ ...buy, quantity: "1" }, original!.id)).toThrow(
    /sells more/,
  );
  expect(() => remove(original!.id)).toThrow(/sells more/);
  expect(localStorage.getItem(portfolioStorageKey)).toBe(before);
  save({ ...buy, quantity: "4" }, original!.id);
  const loaded = createPortfolioStore().getState();
  expect(replayLedger(loaded.transactions).positions.get("AAPL")?.shares).toBe(
    2_000_000n,
  );
  expect(loaded.transactions[0]?.id).toBe(original!.id);
  loaded.remove(sell!.id);
  expect(
    replayLedger(createPortfolioStore().getState().transactions).positions.get(
      "AAPL",
    )?.shares,
  ).toBe(4_000_000n);
});

it("opens the account once and replays simulated fills against its cash and shares", () => {
  const store = createPortfolioStore();
  const opening = store.getState();
  expect(opening.transactions.map(({ symbol }) => symbol)).toEqual([
    "AAPL",
    "MSFT",
    "NVDA",
  ]);
  expect(replayLedger(opening.transactions).cash).toBe(10_000n * dollar);
  expect(createPortfolioStore().getState().transactions).toEqual(
    opening.transactions,
  );

  const order = {
    symbol: "AAPL",
    side: "BUY",
    quantity: "25",
    priceCents: 40_000,
  } as const;
  const fill = opening.execute(order);
  const afterBuy = replayLedger(store.getState().transactions);
  expect(afterBuy.cash).toBe(0n);
  expect(afterBuy.positions.get("AAPL")?.shares).toBe(35n * micro);
  const stored = localStorage.getItem(portfolioStorageKey);

  expect(() => opening.execute({ ...order, quantity: "0.000001" })).toThrow(
    /Insufficient cash/,
  );
  expect(() =>
    opening.execute({ ...order, side: "SELL", quantity: "35.000001" }),
  ).toThrow(/sells more/);
  expect(() => opening.execute({ ...order, priceCents: 1.5 })).toThrow(
    /valid simulated quote/,
  );
  expect(() => opening.remove(fill.id)).toThrow(/cannot be deleted/);
  expect(localStorage.getItem(portfolioStorageKey)).toBe(stored);
  expect(store.getState().transactions).toHaveLength(4);

  opening.execute({
    ...order,
    side: "SELL",
    quantity: "2.5",
    priceCents: 41_210,
  });
  const reloaded = replayLedger(createPortfolioStore().getState().transactions);
  expect(reloaded.cash).toBe((103_025n * dollar) / 100n);
  expect(reloaded.positions.get("AAPL")?.shares).toBe(32_500_000n);
});

it("preserves legacy holdings and flags a simulated fill saved for this session only", () => {
  localStorage.setItem(
    portfolioStorageKey,
    JSON.stringify([
      {
        id: "legacy",
        symbol: "AAPL",
        side: "BUY",
        quantity: "2",
        price: "250",
        executedAt: 1000,
      },
    ]),
  );
  const store = createPortfolioStore();
  expect(store.getState().transactions.map(({ id }) => id)).toEqual(["legacy"]);
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("Storage is full");
  });
  store.getState().execute({
    symbol: "AAPL",
    side: "SELL",
    quantity: "1",
    priceCents: 25_000,
  });
  const current = replayLedger(store.getState().transactions);
  expect(current.cash).toBe(10_250n * dollar);
  expect(current.positions.get("AAPL")?.shares).toBe(micro);
  expect(store.getState().storageWarning).toContain("only in this session");
  expect(createPortfolioStore().getState().transactions).toHaveLength(1);
});

it("surfaces unreadable storage and disallows future entries", () => {
  localStorage.setItem(portfolioStorageKey, "{");
  const store = createPortfolioStore();
  expect(store.getState().storageWarning).toContain("could not be loaded");
  expect(() =>
    store.getState().save({
      symbol: "AAPL",
      side: "BUY",
      quantity: "1",
      price: "1",
      executedAt: Date.now() + 60_000,
    }),
  ).toThrow(/past/);
});
