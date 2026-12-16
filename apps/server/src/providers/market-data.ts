import type { Candle, Quote, Range, StockWithQuote } from "@marketpulse/shared";

export interface MarketDataProvider {
  readonly streamId: string;
  readonly ready: boolean;
  start(): void;
  stop(): void;
  listStocks(): StockWithQuote[];
  getStock(symbol: string): StockWithQuote | undefined;
  getHistory(
    symbol: string,
    range: Range,
  ): { candles: Candle[]; throughSequence: number } | undefined;
  subscribe(listener: (quotes: readonly Quote[]) => void): () => void;
}
