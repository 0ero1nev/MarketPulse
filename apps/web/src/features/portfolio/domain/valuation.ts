import { micro, type Ledger } from "./ledger";

export interface PriceMark {
  priceCents: number;
  previousCloseCents: number;
  asOfMs: number;
}

export const utcDay = (ms: number) => Math.floor(ms / 86_400_000) * 86_400_000;
export const markValue = (shares: bigint, priceCents: number) =>
  shares * BigInt(priceCents) * (micro / 100n);

export function valuePortfolio(
  ledger: Ledger,
  quotes: ReadonlyMap<string, PriceMark>,
  now: number,
) {
  let basis = 0n;
  let total = 0n;
  let missing = 0;
  const holdings = Array.from(ledger.positions, ([symbol, position]) => {
    const quote = quotes.get(symbol);
    const marketValue = quote && markValue(position.shares, quote.priceCents);
    basis += position.basis;
    if (marketValue === undefined) missing++;
    else total += marketValue;
    return {
      symbol,
      ...position,
      quote,
      marketValue,
      unrealized:
        marketValue === undefined ? undefined : marketValue - position.basis,
    };
  });

  const start = utcDay(now);
  const opening = new Map<string, bigint>();
  let tradeFlow = 0n;
  for (const { transaction, sharesDelta, tradeFlow: flow } of ledger.trades) {
    if (transaction.executedAt < start) {
      opening.set(
        transaction.symbol,
        (opening.get(transaction.symbol) ?? 0n) + sharesDelta,
      );
    } else {
      tradeFlow += flow;
    }
  }
  let openingValue = 0n;
  let dailyAvailable =
    !missing &&
    holdings.every(({ quote }) => quote && utcDay(quote.asOfMs) === start);
  for (const [symbol, shares] of opening) {
    if (!shares) continue;
    const quote = quotes.get(symbol);
    if (!quote || utcDay(quote.asOfMs) !== start) {
      dailyAvailable = false;
      continue;
    }
    openingValue += markValue(shares, quote.previousCloseCents);
  }

  return {
    holdings,
    total: missing ? undefined : total,
    basis,
    realized: ledger.realized,
    unrealized: missing ? undefined : total - basis,
    daily: dailyAvailable ? total - openingValue - tradeFlow : undefined,
  };
}

export function valuationSymbols(ledger: Ledger, today: number) {
  const symbols = new Set(ledger.positions.keys());
  for (const { transaction } of ledger.trades) {
    if (transaction.side === "SELL" && transaction.executedAt >= today)
      symbols.add(transaction.symbol);
  }
  return [...symbols].sort();
}
