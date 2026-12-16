import { rangeSettings, ranges, type Candle } from "@marketpulse/shared";
import { describe, expect, it, vi } from "vitest";
import { marketFixture } from "../test/market-fixture.js";

describe("simulated market", () => {
  it("replays identical history and bounded quote revisions from the same seed and clock", () => {
    const first = marketFixture();
    const second = marketFixture();
    first.provider.start();
    second.provider.start();
    const initial = first.provider.getStock("NVDA")!.quote;
    let last = initial;
    for (let sequence = 1; sequence <= 30; sequence++) {
      first.advance();
      second.advance();
      const quote = first.provider.getStock("NVDA")!.quote;
      expect(quote.sequence).toBe(sequence);
      expect(Math.abs(quote.priceCents - last.priceCents)).toBeLessThanOrEqual(
        Math.ceil(last.priceCents * 0.0012),
      );
      last = quote;
    }
    expect(first.provider.listStocks()).toEqual(second.provider.listStocks());
    expect(first.provider.getHistory("NVDA", "ALL")).toEqual(
      second.provider.getHistory("NVDA", "ALL"),
    );
    expect(last.asOfMs).toBe(initial.asOfMs + 60_000);
    expect(first.provider.getHistory("UNKNOWN", "1D")).toBeUndefined();
    first.provider.stop();
    second.provider.stop();
  });

  it("rolls the previous close at UTC midnight and reconciles every history range to that revision", () => {
    const { provider, advance } = marketFixture();
    provider.start();
    const initial = provider.getStock("AAPL")!.quote;
    const before = provider.getHistory("AAPL", "1D")!.candles.at(-1);
    advance();
    const quote = provider.getStock("AAPL")!.quote;
    expect(quote.previousCloseCents).toBe(initial.priceCents);
    expect(quote.sequence).toBe(1);

    for (const range of ranges) {
      const { bucketSeconds, lookbackSeconds } = rangeSettings[range];
      const now = quote.asOfMs / 1_000;
      const history = provider.getHistory("AAPL", range)!;
      const candles = history.candles;
      expect(history.throughSequence).toBe(quote.sequence);
      expect(candles[0]?.time).toBe(
        Math.floor((now - lookbackSeconds) / bucketSeconds) * bucketSeconds,
      );
      expect(candles.at(-1)).toMatchObject({
        time: Math.floor(now / bucketSeconds) * bucketSeconds,
        closeCents: quote.priceCents,
      });
      for (let index = 1; index < candles.length; index++) {
        expect(candles[index]!.time - candles[index - 1]!.time).toBe(
          bucketSeconds,
        );
      }
    }

    const minute = provider.getHistory("AAPL", "1D")!.candles;
    expect(minute.at(-2)).toEqual(before);
    expect(minute.at(-1)).toMatchObject({
      openCents: quote.priceCents,
      highCents: quote.priceCents,
      lowCents: quote.priceCents,
    });
    advance();
    expect(provider.getStock("AAPL")!.quote.previousCloseCents).toBe(
      initial.priceCents,
    );
    provider.stop();
  });

  it("rolls up exact OHLCV from minute buckets and keeps returned candles isolated", () => {
    const { provider, advance } = marketFixture(
      Date.UTC(2026, 1, 2, 12, 14, 58),
    );
    provider.start();
    advance();
    advance(60_000);
    const minute = provider.getHistory("AAPL", "1D")!.candles.slice(-2);
    const quarter = provider.getHistory("AAPL", "1W")!.candles.at(-1)!;
    expect(quarter).toEqual({
      time: minute[0]!.time,
      openCents: minute[0]!.openCents,
      closeCents: minute[1]!.closeCents,
      highCents: Math.max(...minute.map((candle) => candle.highCents)),
      lowCents: Math.min(...minute.map((candle) => candle.lowCents)),
      volume: minute.reduce((total, candle) => total + candle.volume, 0),
    } satisfies Candle);
    const originalVolume = quarter.volume;
    quarter.volume = 0;
    expect(provider.getHistory("AAPL", "1W")!.candles.at(-1)?.volume).toBe(
      originalVolume,
    );
    provider.stop();
  });

  it("ignores non-increasing time and cleans up scheduler and subscription state", () => {
    const { provider, advance } = marketFixture();
    const listener = vi.fn();
    const unsubscribe = provider.subscribe(listener);
    provider.start();
    provider.start();
    advance(-1);
    advance(1);
    expect(listener).not.toHaveBeenCalled();
    advance();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener.mock.calls[0]?.[0]).toHaveLength(
      provider.listStocks().length,
    );
    unsubscribe();
    advance();
    expect(listener).toHaveBeenCalledTimes(1);

    provider.stop();
    advance();
    expect(provider.ready).toBe(false);
    expect(provider.getStock("AAPL")?.quote.sequence).toBe(2);
  });
});
