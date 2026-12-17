// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { replayLedger } from "../domain/ledger";
import {
  createPortfolioStore,
  portfolioStorageKey,
} from "../stores/portfolio-store";

afterEach(() => localStorage.clear());

it("persists accepted edits and rejects changes that would invalidate a later sale", () => {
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
