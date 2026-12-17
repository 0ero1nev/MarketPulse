import {
  rangeSettings,
  type HistoryResponse,
  type Range,
} from "@marketpulse/shared";
import { type Ledger } from "./ledger";
import { markValue } from "./valuation";

export function historySymbols(ledger: Ledger, range: Range, now: number) {
  const { bucketSeconds, lookbackSeconds } = rangeSettings[range];
  const start =
    Math.floor((Math.floor(now / 1000) - lookbackSeconds) / bucketSeconds) *
    bucketSeconds *
    1000;
  const opening = new Map<string, bigint>();
  const symbols = new Set<string>();
  for (const { transaction, sharesDelta } of ledger.trades) {
    if (transaction.executedAt < start)
      opening.set(
        transaction.symbol,
        (opening.get(transaction.symbol) ?? 0n) + sharesDelta,
      );
    else symbols.add(transaction.symbol);
  }
  for (const [symbol, shares] of opening) {
    if (shares > 0n) symbols.add(symbol);
  }
  return [...symbols].sort();
}

export interface PortfolioPoint {
  time: number;
  marketValue: bigint;
  tradeFlow: bigint;
}

export function portfolioHistory(
  ledger: Ledger,
  histories: readonly HistoryResponse[],
  range: Range,
  now: number,
) {
  const { bucketSeconds, lookbackSeconds } = rangeSettings[range];
  const end = Math.floor(now / 1000 / bucketSeconds) * bucketSeconds;
  const start =
    Math.floor((Math.floor(now / 1000) - lookbackSeconds) / bucketSeconds) *
    bucketSeconds;
  const closes = new Map(
    histories.map(({ symbol, candles }) => [
      symbol,
      new Map(
        candles.slice(0, -1).map((candle) => [candle.time, candle.closeCents]),
      ),
    ]),
  );
  const holdings = new Map<string, bigint>();
  const points: PortfolioPoint[] = [];
  let missing = 0;
  let index = 0;
  for (let time = start; time < end; time += bucketSeconds) {
    const cutoff = (time + bucketSeconds) * 1000;
    let tradeFlow = 0n;
    while (index < ledger.trades.length) {
      const trade = ledger.trades[index]!;
      if (trade.transaction.executedAt >= cutoff) break;
      const { symbol, executedAt } = trade.transaction;
      const shares = (holdings.get(symbol) ?? 0n) + trade.sharesDelta;
      if (shares === 0n) holdings.delete(symbol);
      else holdings.set(symbol, shares);
      if (executedAt >= time * 1000) tradeFlow += trade.tradeFlow;
      index++;
    }
    if (index === 0) continue;
    let marketValue = 0n;
    for (const [symbol, shares] of holdings) {
      const close = closes.get(symbol)?.get(time);
      if (close === undefined) {
        missing++;
        marketValue = -1n;
        break;
      }
      marketValue += markValue(shares, close);
    }
    if (marketValue >= 0n) points.push({ time, marketValue, tradeFlow });
  }
  return { points, missing };
}
