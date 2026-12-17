import { describe, expect, it } from "vitest";
import {
  clientMessageSchema,
  historyResponseSchema,
  serverMessageSchema,
} from "./index.js";

const streamId = "b44dbf8a-d666-4a93-87be-f65116cc7025";

describe("market contracts", () => {
  it("validates versioned and direction-specific frames", () => {
    const subscribe = { v: 1, type: "subscribe", symbols: ["AAPL"] };
    expect(clientMessageSchema.safeParse(subscribe).success).toBe(true);
    expect(clientMessageSchema.safeParse({ ...subscribe, v: 2 }).success).toBe(
      false,
    );
    expect(
      clientMessageSchema.safeParse({ ...subscribe, symbols: [] }).success,
    ).toBe(false);
    expect(serverMessageSchema.safeParse(subscribe).success).toBe(false);
  });

  it("requires valid stream identity and integer prices on snapshots", () => {
    const quote = {
      symbol: "AAPL",
      priceCents: 23010,
      previousCloseCents: 22910,
      asOfMs: 60000,
      sequence: 0,
    };
    const snapshot = {
      v: 1,
      type: "snapshot",
      streamId,
      simulated: true,
      quotes: [quote],
    };
    expect(serverMessageSchema.safeParse(snapshot).success).toBe(true);
    expect(
      serverMessageSchema.safeParse({ ...snapshot, streamId: "old-stream" })
        .success,
    ).toBe(false);
    expect(
      serverMessageSchema.safeParse({
        ...snapshot,
        quotes: [{ ...quote, priceCents: 230.1 }],
      }).success,
    ).toBe(false);
  });

  it("requires aligned, ordered, internally consistent candles", () => {
    const candle = {
      time: 60,
      openCents: 100,
      highCents: 102,
      lowCents: 99,
      closeCents: 101,
      volume: 10,
    };
    const history = {
      streamId,
      simulated: true,
      range: "1D",
      symbol: "AAPL",
      throughSequence: 1,
    };
    const accepts = (candles: unknown[]) =>
      historyResponseSchema.safeParse({ ...history, candles }).success;
    expect(accepts([])).toBe(true);
    expect(accepts([candle, { ...candle, time: 120 }])).toBe(true);
    expect(accepts([candle, candle])).toBe(false);
    expect(accepts([{ ...candle, time: 61 }])).toBe(false);
    expect(accepts([{ ...candle, highCents: 100 }])).toBe(false);
  });
});
