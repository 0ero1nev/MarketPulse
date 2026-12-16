import { randomBytes, randomUUID } from "node:crypto";
import {
  rangeSettings,
  type Candle,
  type Quote,
  type Range,
  type Stock,
} from "@marketpulse/shared";
import { bucketStart, CandleHistory, day } from "./candles.js";
import type { MarketDataProvider } from "./market-data.js";
import { universe } from "./universe.js";

type TickListener = (quotes: readonly Quote[]) => void;
type Schedule = (tick: () => void, intervalMs: number) => () => void;

interface SimulationOptions {
  now?: () => number;
  seed?: number;
  schedule?: Schedule;
  streamId?: string;
}

interface ListingState {
  stock: Stock;
  anchorCents: number;
  quote: Quote;
  history: CandleHistory;
}

export const tickIntervalMs = 2_000;

const scheduleInterval: Schedule = (tick, intervalMs) => {
  const timer = setInterval(tick, intervalMs);
  return () => clearInterval(timer);
};

// A 32-bit seeded LCG gives repeatable fixtures without tying stream identity to the seed.
function seededRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return state / 2 ** 32;
  };
}

export class SimulatedMarket implements MarketDataProvider {
  readonly streamId: string;
  private readonly now: () => number;
  private readonly random: () => number;
  private readonly schedule: Schedule;
  private readonly listings = new Map<string, ListingState>();
  private readonly listeners = new Set<TickListener>();
  private cancelTick: (() => void) | undefined;

  constructor(options: SimulationOptions = {}) {
    this.streamId = options.streamId ?? randomUUID();
    this.now = options.now ?? Date.now;
    this.random = seededRandom(options.seed ?? randomBytes(4).readUInt32LE());
    this.schedule = options.schedule ?? scheduleInterval;
    this.seedHistory(this.now());
  }

  get ready() {
    return this.cancelTick !== undefined;
  }

  start() {
    this.cancelTick ??= this.schedule(() => this.advance(), tickIntervalMs);
  }

  stop() {
    this.cancelTick?.();
    this.cancelTick = undefined;
  }

  listStocks() {
    return Array.from(this.listings.values(), ({ stock, quote }) => ({
      stock: { ...stock },
      quote: { ...quote },
    }));
  }

  getStock(symbol: string) {
    const listing = this.listings.get(symbol);
    if (listing)
      return { stock: { ...listing.stock }, quote: { ...listing.quote } };
  }

  getHistory(symbol: string, range: Range) {
    const listing = this.listings.get(symbol);
    if (!listing) return;
    const { history, quote } = listing;
    return {
      candles: history.read(range, Math.floor(quote.asOfMs / 1_000)),
      throughSequence: quote.sequence,
    };
  }

  subscribe(listener: TickListener) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private price(open: number, anchor: number, maxMove: number) {
    const drift = Math.max(-0.15, Math.min(0.15, (anchor - open) / anchor));
    const move = maxMove * (0.85 * (2 * this.random() - 1) + drift);
    return Math.max(
      Math.round(anchor * 0.45),
      Math.min(anchor * 2, Math.round(open * (1 + move))),
    );
  }

  private historicalCandle(
    time: number,
    interval: number,
    open: number,
    anchor: number,
  ): Candle {
    const volatility = 0.018 * Math.sqrt(interval / day);
    const close = this.price(open, anchor, volatility);
    const spread = Math.round(open * volatility * this.random() * 0.5);
    return {
      time,
      openCents: open,
      highCents: Math.min(anchor * 2, Math.max(open, close) + spread),
      lowCents: Math.max(
        Math.round(anchor * 0.45),
        Math.min(open, close) - spread,
      ),
      closeCents: close,
      volume: Math.round(interval * (2 + this.random() * 12)),
    };
  }

  private seedHistory(asOfMs: number) {
    const now = Math.floor(asOfMs / 1_000);
    const today = bucketStart(now, day);
    const periods = CandleHistory.seedPeriods(now);
    for (const { stock, anchorCents } of universe) {
      const history = new CandleHistory();
      let priceCents = anchorCents;
      let previousCloseCents = anchorCents;
      for (const { from, until, interval } of periods) {
        for (let time = from; time < until; time += interval) {
          if (time === today) previousCloseCents = priceCents;
          const elapsed = Math.min(interval, Math.max(1, now - time + 1));
          const candle = this.historicalCandle(
            time,
            elapsed,
            priceCents,
            anchorCents,
          );
          history.append(candle, interval);
          priceCents = candle.closeCents;
        }
      }
      const quote = {
        symbol: stock.symbol,
        priceCents,
        previousCloseCents,
        asOfMs,
        sequence: 0,
      };
      this.listings.set(stock.symbol, { stock, anchorCents, quote, history });
    }
  }

  private advance() {
    const asOfMs = this.now();
    const now = Math.floor(asOfMs / 1_000);
    const quotes: Quote[] = [];
    for (const listing of this.listings.values()) {
      const { history, quote, anchorCents } = listing;
      if (asOfMs <= quote.asOfMs) continue;
      const priorDay = bucketStart(Math.floor(quote.asOfMs / 1_000), day);
      const previousCloseCents =
        now >= priorDay + day ? quote.priceCents : quote.previousCloseCents;
      const open = quote.priceCents;
      const priceCents = this.price(open, anchorCents, 0.0012);
      // Start a new UTC bucket at its first observed trade. Including the
      // previous close in its extrema would count a trade from the prior bucket.
      history.append(
        {
          time: now,
          openCents: priceCents,
          highCents: priceCents,
          lowCents: priceCents,
          closeCents: priceCents,
          volume: 1 + Math.floor(this.random() * 35),
        },
        rangeSettings["1D"].bucketSeconds,
      );
      listing.quote = {
        ...quote,
        priceCents,
        previousCloseCents,
        asOfMs,
        sequence: quote.sequence + 1,
      };
      quotes.push({ ...listing.quote });
    }
    if (quotes.length) {
      for (const listener of this.listeners) listener(quotes);
    }
  }
}
