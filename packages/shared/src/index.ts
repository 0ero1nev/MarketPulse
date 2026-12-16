import { z } from "zod";

export const protocolVersion = 1;
export const maxSubscriptionSymbols = 100;
export const marketSocketPath = "/ws";
export const maxClientMessageBytes = 4_096;
export const heartbeatIntervalMs = 15_000;
export const staleConnectionMs = 40_000;

export const ranges = ["1D", "1W", "1M", "3M", "1Y", "ALL"] as const;
export const rangeSchema = z.enum(ranges);
export type Range = z.infer<typeof rangeSchema>;

const day = 86_400;
export const rangeSettings = {
  "1D": { lookbackSeconds: day, bucketSeconds: 60 },
  "1W": { lookbackSeconds: 7 * day, bucketSeconds: 900 },
  "1M": { lookbackSeconds: 30 * day, bucketSeconds: 3_600 },
  "3M": { lookbackSeconds: 90 * day, bucketSeconds: day },
  "1Y": { lookbackSeconds: 365 * day, bucketSeconds: day },
  ALL: { lookbackSeconds: 730 * day, bucketSeconds: 7 * day },
} as const satisfies Record<
  Range,
  { lookbackSeconds: number; bucketSeconds: number }
>;

export const symbolSchema = z.string().regex(/^[A-Z][A-Z0-9.]{0,9}$/);
const unsignedInteger = z.int().nonnegative();
const priceCents = z.int().positive();
const streamId = z.uuid();
const simulation = z.literal(true);

export const stockSchema = z.strictObject({
  symbol: symbolSchema,
  name: z.string().min(1),
  exchange: z.string().min(1),
  sector: z.string().min(1),
  currency: z.literal("USD"),
});

export const quoteSchema = z.strictObject({
  symbol: symbolSchema,
  priceCents,
  previousCloseCents: priceCents,
  asOfMs: unsignedInteger,
  sequence: unsignedInteger,
});

export const candleSchema = z
  .strictObject({
    time: unsignedInteger,
    openCents: priceCents,
    highCents: priceCents,
    lowCents: priceCents,
    closeCents: priceCents,
    volume: unsignedInteger,
  })
  .refine(
    (candle) =>
      candle.lowCents <= Math.min(candle.openCents, candle.closeCents) &&
      candle.highCents >= Math.max(candle.openCents, candle.closeCents),
    "Invalid OHLC bounds",
  );

const stockWithQuote = z
  .strictObject({ stock: stockSchema, quote: quoteSchema })
  .refine(
    ({ stock, quote }) => stock.symbol === quote.symbol,
    "Stock and quote symbols differ",
  );

const market = { simulated: simulation, streamId };
export const stocksResponseSchema = z.strictObject({
  ...market,
  stocks: z.array(stockWithQuote),
});
export const stockResponseSchema = z.strictObject({
  ...market,
  data: stockWithQuote,
});
export const historyResponseSchema = z
  .strictObject({
    ...market,
    symbol: symbolSchema,
    range: rangeSchema,
    throughSequence: unsignedInteger,
    candles: z.array(candleSchema).min(1),
  })
  .refine(
    ({ candles, range }) =>
      candles.every(
        ({ time }, index) =>
          time % rangeSettings[range].bucketSeconds === 0 &&
          (index === 0 || time > candles[index - 1]!.time),
      ),
    "Candles must be aligned in ascending order",
  );

export const stockParamsSchema = z.strictObject({ symbol: symbolSchema });
export const historyQuerySchema = z.strictObject({
  range: rangeSchema.default("1D"),
});
export const healthResponseSchema = z.strictObject({
  status: z.literal("ok"),
  ...market,
});
export const apiErrorSchema = z.strictObject({
  error: z.strictObject({
    code: z.enum(["INVALID_REQUEST", "NOT_FOUND", "UNAVAILABLE", "INTERNAL"]),
    message: z.string().min(1),
  }),
});

const version = z.literal(protocolVersion);
const symbols = z.array(symbolSchema).min(1).max(maxSubscriptionSymbols);
const nonce = z.string().min(1).max(64);
const quoteFrame = {
  v: version,
  ...market,
  quotes: z.array(quoteSchema).min(1).max(maxSubscriptionSymbols),
};

export const clientMessageSchema = z.discriminatedUnion("type", [
  z.strictObject({ v: version, type: z.literal("subscribe"), symbols }),
  z.strictObject({ v: version, type: z.literal("unsubscribe"), symbols }),
  z.strictObject({ v: version, type: z.literal("ping"), nonce }),
]);

export const serverMessageSchema = z.discriminatedUnion("type", [
  z.strictObject({ ...quoteFrame, type: z.literal("snapshot") }),
  z.strictObject({ ...quoteFrame, type: z.literal("price_update") }),
  z.strictObject({ v: version, type: z.literal("pong"), nonce }),
  z.strictObject({
    v: version,
    type: z.literal("error"),
    code: z.enum([
      "INVALID_MESSAGE",
      "UNKNOWN_SYMBOL",
      "SUBSCRIPTION_LIMIT",
      "UNAVAILABLE",
    ]),
    message: z.string().min(1),
  }),
]);

export type Stock = z.infer<typeof stockSchema>;
export type StockWithQuote = z.infer<typeof stockWithQuote>;
export type Quote = z.infer<typeof quoteSchema>;
export type Candle = z.infer<typeof candleSchema>;
export type StocksResponse = z.infer<typeof stocksResponseSchema>;
export type StockResponse = z.infer<typeof stockResponseSchema>;
export type HistoryResponse = z.infer<typeof historyResponseSchema>;
export type HealthResponse = z.infer<typeof healthResponseSchema>;
export type ApiError = z.infer<typeof apiErrorSchema>;
export type ClientMessage = z.infer<typeof clientMessageSchema>;
export type ServerMessage = z.infer<typeof serverMessageSchema>;
export type SocketError = Extract<ServerMessage, { type: "error" }>;
