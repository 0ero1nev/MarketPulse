import {
  rangeSettings,
  type Candle,
  type HistoryResponse,
} from "@marketpulse/shared";
import type { QuoteRevision } from "../../stores/market-store";

export function projectHistory(
  history: HistoryResponse,
  revisions: readonly QuoteRevision[],
) {
  const base = history.candles.at(-1);
  let tail: Candle | undefined;
  let sequence = history.throughSequence;
  if (!base) return { tail, refresh: false };

  const interval = rangeSettings[history.range].bucketSeconds;
  for (const { quote, type } of revisions) {
    if (quote.symbol !== history.symbol || quote.sequence <= sequence) continue;
    const bucket = Math.floor(quote.asOfMs / 1_000 / interval) * interval;
    if (
      type === "snapshot" ||
      quote.sequence !== sequence + 1 ||
      bucket !== base.time
    ) {
      return { tail, refresh: true };
    }
    const current = tail ?? base;
    tail = {
      ...current,
      closeCents: quote.priceCents,
      highCents: Math.max(current.highCents, quote.priceCents),
      lowCents: Math.min(current.lowCents, quote.priceCents),
    };
    sequence = quote.sequence;
  }
  return { tail, refresh: false };
}
