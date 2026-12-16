import type { HistoryResponse } from "@marketpulse/shared";
import { describe, expect, it } from "vitest";
import type { QuoteRevision } from "../../stores/market-store";
import { firstStream, minute, quote } from "../../test/live-fixture";
import { projectHistory } from "./project-history";

const history: HistoryResponse = {
  symbol: "AAPL",
  streamId: firstStream,
  simulated: true,
  range: "1D",
  throughSequence: 5,
  candles: [
    {
      time: minute / 1_000,
      openCents: 100,
      highCents: 103,
      lowCents: 99,
      closeCents: 102,
      volume: 50,
    },
  ],
};

const tick = (
  sequence: number,
  priceCents: number,
  asOfMs?: number,
): QuoteRevision => ({
  quote: quote("AAPL", sequence, priceCents, asOfMs),
  type: "price_update",
});

describe("chart reconciliation", () => {
  it("replays buffered updates only above the REST watermark, preserving the open and volume", () => {
    const projected = projectHistory(history, [
      tick(5, 500),
      tick(6, 110),
      tick(7, 98),
      tick(8, 107),
    ]);
    expect(projected).toEqual({
      refresh: false,
      tail: {
        time: minute / 1_000,
        openCents: 100,
        closeCents: 107,
        highCents: 110,
        lowCents: 98,
        volume: 50,
      },
    });
    expect(history.candles[0]?.closeCents).toBe(102);
  });

  it("requests authoritative history at a gap, reconnect snapshot or UTC bucket boundary", () => {
    expect(projectHistory(history, [tick(7, 90)])).toEqual({
      tail: undefined,
      refresh: true,
    });
    expect(
      projectHistory(history, [{ quote: quote("AAPL", 6), type: "snapshot" }]),
    ).toEqual({ tail: undefined, refresh: true });
    const boundary = tick(7, 300, minute + 60_000);
    const result = projectHistory(history, [tick(6, 110), boundary]);
    expect(result.refresh).toBe(true);
    expect(result.tail).toMatchObject({
      time: minute / 1_000,
      closeCents: 110,
    });
    const refreshed = {
      ...history,
      throughSequence: 7,
      candles: [
        ...history.candles,
        { ...history.candles[0]!, time: minute / 1_000 + 60, closeCents: 300 },
      ],
    };
    expect(
      projectHistory(refreshed, [boundary, tick(8, 315, minute + 61_000)]),
    ).toMatchObject({
      refresh: false,
      tail: { time: minute / 1_000 + 60, closeCents: 315 },
    });
  });
});
