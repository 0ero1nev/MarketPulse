import type { HistoryResponse } from "@marketpulse/shared";
import { describe, expect, it } from "vitest";
import { averageLabel, money, percentage } from "../domain/format";
import { historySymbols, portfolioHistory } from "../domain/history";
import {
  dollar,
  micro,
  parseUnits,
  replayLedger,
  type Transaction,
} from "../domain/ledger";
import { valuePortfolio, valuationSymbols } from "../domain/valuation";

const today = Date.UTC(2026, 10, 1);
const time = today + 12 * 60 * 60 * 1_000;
const trade = (
  id: string,
  side: Transaction["side"],
  quantity: string,
  price: string,
  executedAt = time,
): Transaction => ({ id, side, quantity, price, executedAt, symbol: "AAPL" });

describe("weighted average ledger", () => {
  it("records the initial fractional purchase exactly", () => {
    const ledger = replayLedger([trade("first", "BUY", "1.25", "12.04")]);
    const position = ledger.positions.get("AAPL");
    expect(position).toEqual({
      shares: 1_250_000n,
      basis: 15_050_000_000_000n,
    });
    expect(ledger.realized).toBe(0n);
  });

  it("uses chronological replay, weighted average, and the original order for equal times", () => {
    const ledger = replayLedger([
      trade("second", "BUY", "2", "20"),
      trade("first", "BUY", "3", "10", time - 1),
      trade("sell", "SELL", "2", "18"),
    ]);
    const position = ledger.positions.get("AAPL");
    expect(position).toEqual({ shares: 3n * micro, basis: 42n * dollar });
    expect(averageLabel(position!.basis, position!.shares)).toBe("$14.00");
    expect(ledger.realized).toBe(8n * dollar);
  });

  it("allocates a repeating cost without losing it when a position closes", () => {
    const original = [trade("a", "BUY", "1", "1"), trade("b", "BUY", "2", "2")];
    const partial = replayLedger([...original, trade("c", "SELL", "1", "2")]);
    expect(partial.positions.get("AAPL")?.basis).toBe(3_333_333_333_333n);
    const closed = replayLedger([
      ...original,
      trade("c", "SELL", "1", "2"),
      trade("d", "SELL", "2", "2"),
    ]);
    expect(closed.positions.size).toBe(0);
    expect(closed.realized).toBe(dollar);
  });

  it("rejects nonpositive values, unsupported decimal text, oversells and duplicate IDs", () => {
    for (const input of [
      "0",
      "-1",
      "1e3",
      "0.0000001",
      "1\n",
      "1000000000.000001",
    ]) {
      expect(parseUnits(input)).toBeUndefined();
    }
    expect(() => replayLedger([trade("a", "BUY", "1", "0")])).toThrow(
      /positive/,
    );
    expect(() =>
      replayLedger([trade("a", "SELL", "1", "1"), trade("b", "BUY", "1", "1")]),
    ).toThrow(/sells more/);
    expect(() =>
      replayLedger([trade("a", "BUY", "1", "1"), trade("a", "BUY", "1", "1")]),
    ).toThrow(/Duplicate/);
  });

  it("rounds displayed monetary halves away from zero and rounds percentages once", () => {
    expect(money(1_005_000_000_000n)).toBe("$1.01");
    expect(money(-1_005_000_000_000n, true)).toBe("−$1.01");
    expect(percentage(1n, 6n, true)).toBe("+16.67%");
  });
});

describe("portfolio valuation", () => {
  it("updates marks, separates realized and unrealized P&L and removes daily trade flow", () => {
    const ledger = replayLedger([
      trade("buy", "BUY", "2", "100", today - 1),
      trade("sell", "SELL", "1", "115"),
    ]);
    const initial = new Map([
      [
        "AAPL",
        { priceCents: 12_000, previousCloseCents: 11_000, asOfMs: time },
      ],
    ]);
    const later = new Map([
      [
        "AAPL",
        { priceCents: 12_500, previousCloseCents: 11_000, asOfMs: time + 1 },
      ],
    ]);
    expect(valuePortfolio(ledger, initial, time)).toMatchObject({
      total: 120n * dollar,
      basis: 100n * dollar,
      realized: 15n * dollar,
      unrealized: 20n * dollar,
      daily: 15n * dollar,
    });
    expect(valuePortfolio(ledger, later, time)).toMatchObject({
      total: 125n * dollar,
      unrealized: 25n * dollar,
      daily: 20n * dollar,
    });
    expect(valuePortfolio(ledger, new Map(), time).total).toBeUndefined();
    const sold = replayLedger([
      trade("buy", "BUY", "2", "100", today - 1),
      trade("sell", "SELL", "2", "115"),
    ]);
    expect(valuationSymbols(sold, today)).toEqual(["AAPL"]);
    expect(valuePortfolio(sold, later, time).daily).toBe(10n * dollar);
    expect(valuePortfolio(sold, initial, time + 86_400_000).daily).toBe(0n);
  });

  it("uses holdings and closing prices at each historical bucket with separate net trades", () => {
    const base = time / 1000;
    const ledger = replayLedger([
      trade("a", "BUY", "2", "100", time + 30_000),
      trade("b", "SELL", "1", "120", time + 120_000),
    ]);
    const history: HistoryResponse = {
      range: "1D",
      symbol: "AAPL",
      simulated: true,
      streamId: "fixture",
      throughSequence: 3,
      candles: [10000, 11000, 12000, 13000, 14000].map((closeCents, index) => ({
        time: base + index * 60,
        openCents: closeCents,
        closeCents,
        highCents: closeCents,
        lowCents: closeCents,
        volume: 100,
      })),
    };
    const now = time + 4 * 60_000 + 5_000;
    expect(historySymbols(ledger, "1D", now)).toEqual(["AAPL"]);
    const result = portfolioHistory(ledger, [history], "1D", now);
    expect(result).toEqual({
      missing: 0,
      points: [
        { time: base, marketValue: 200n * dollar, tradeFlow: 200n * dollar },
        { time: base + 60, marketValue: 220n * dollar, tradeFlow: 0n },
        {
          time: base + 120,
          marketValue: 120n * dollar,
          tradeFlow: -120n * dollar,
        },
        { time: base + 180, marketValue: 130n * dollar, tradeFlow: 0n },
      ],
    });
    expect(portfolioHistory(ledger, [], "1D", now)).toEqual({
      missing: 4,
      points: [],
    });
  });
});
