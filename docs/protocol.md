# REST and WebSocket contract

The executable schema is [packages/shared/src/index.ts](../packages/shared/src/index.ts). This document specifies behavior for the M1 server and M2–M3 consumers.

## Conventions

- Symbols are uppercase tickers, up to 10 characters. The backend rejects validly formatted symbols outside its universe. USD price fields are safe positive integer cents. Derive the signed change as price minus previous close and percentage as change divided by previous close times 100. Round for display.
- `asOfMs` is a Unix timestamp in milliseconds. Candle `time` is a Unix timestamp in seconds. The previous close is the simulation price at the end of the previous UTC day.
- Market payloads contain `simulated: true` and a UUID `streamId` identifying the backend run. A quote contains `symbol`, `priceCents`, `previousCloseCents`, `asOfMs`, and `sequence`. Sequence starts at zero per symbol and increases by one per emitted quote revision. It is comparable only for the same symbol and stream.
- A stock contains `symbol`, `name`, `exchange`, `sector`, and `currency: "USD"`. A stock-and-quote pair is `{ stock, quote }`.

## HTTP

All successes are HTTP 200 JSON. Use `Cache-Control: no-store` for these changing or stream-scoped responses.

| Request                                    | Response                                                            |
| ------------------------------------------ | ------------------------------------------------------------------- |
| `GET /api/stocks`                          | `{ simulated, streamId, stocks: [{ stock, quote }] }`               |
| `GET /api/stocks/:symbol`                  | `{ simulated, streamId, data: { stock, quote } }`                   |
| `GET /api/stocks/:symbol/history?range=1D` | `{ simulated, streamId, symbol, range, throughSequence, candles }`  |
| `GET /api/health`                          | `{ status: "ok", simulated, streamId }` while the provider is ready |

Invalid route parameters or query fields return 400 `INVALID_REQUEST`. Unknown symbols and API routes return 404 `NOT_FOUND`. Provider unavailability returns 503 `UNAVAILABLE`. Unexpected failures return 500 `INTERNAL`. Errors have the shape `{ error: { code, message } }`.

History defaults to 1D. Return ascending, unique, UTC epoch-aligned bucket starts, including the current partial bucket. Include buckets intersecting the requested window. Each candle contains `time`, `openCents`, `highCents`, `lowCents`, `closeCents`, and nonnegative integer `volume`. `throughSequence` identifies the latest quote included in that atomic history read. Its closing price matches that quote.

| Range | Lookback | Candle interval                    |
| ----- | -------- | ---------------------------------- |
| 1D    | 24 hours | 1 minute                           |
| 1W    | 7 days   | 15 minutes                         |
| 1M    | 30 days  | 1 hour                             |
| 3M    | 90 days  | 1 day                              |
| 1Y    | 365 days | 1 day                              |
| ALL   | 730 days | 7 days, anchored to the Unix epoch |

## Socket

Upgrade `GET /ws` on the same origin. Frames are JSON text carrying `v: 1` and a `type` discriminator.

| Direction       | Type           | Other fields and behavior                                                                                    |
| --------------- | -------------- | ------------------------------------------------------------------------------------------------------------ |
| Client → server | `subscribe`    | `symbols`. Add symbols to the socket's subscription set and reply with a snapshot for all requested symbols. |
| Client → server | `unsubscribe`  | `symbols`. Remove symbols idempotently. No response on success.                                              |
| Server → client | `snapshot`     | `simulated`, `streamId`, `quotes`. Send before any later tick for the subscribed symbols.                    |
| Server → client | `price_update` | `simulated`, `streamId`, `quotes`. Batch revised quotes for subscribed symbols on each tick.                 |
| Client → server | `ping`         | `nonce`, a nonempty string up to 64 characters.                                                              |
| Server → client | `pong`         | Echo `nonce`.                                                                                                |
| Server → client | `error`        | `code`, `message`. Codes are `INVALID_MESSAGE`, `UNKNOWN_SYMBOL`, `SUBSCRIPTION_LIMIT`, and `UNAVAILABLE`.   |

Allow 1–100 symbols per request and at most 100 active symbols per client. Treat duplicates as one symbol. Reject invalid requests atomically, leaving existing subscriptions intact. Set a server payload limit, bound the outgoing buffer, and close slow connections so they can recover from a new snapshot. In public hosting, validate upgrade origins and configure rate limits at the deployment boundary.

## Connection lifecycle and reconciliation

1. Create one app-owned socket. Track symbol interest counts and send updates when counts cross zero. On each open, restore currently desired symbols and ping immediately. Continue pinging every 15 seconds. A valid matching pong resets retry attempts. Treat 40 seconds without a valid matching pong as stale, measured from open or the last matching pong.
2. Clean up listeners and timers on disconnect or disposal. Retry with jittered exponential delays capped at 30 seconds. Use a connection generation to ignore events from replaced sockets. Keep the last validated quotes visible during an outage and expose the connection state.
3. Establish stream identity from the first valid snapshot on the current socket. Ignore updates until that snapshot. When a subsequent connection establishes a different stream, clear old live quotes and invalidate old REST snapshots and histories. Discard late data for an incompatible stream once a new stream is established.
4. For the same symbol and stream, a newer live revision supersedes REST. If REST holds a higher revision in that same stream, display it until live catches up. Use REST for symbols without a live quote when its stream matches, or while no socket stream has been established. Comparisons across stream IDs are undefined.
5. For the visible chart, buffer updates while its history loads and replay only same-stream revisions newer than `throughSequence`. Apply contiguous ticks to the current bucket's close and extrema. On a bucket boundary, sequence gap, or reconnect snapshot ahead of history, refetch authoritative candles and reconcile buffered revisions against the new watermark. The quote stream carries no volume deltas. Preserve OHLCV accuracy with authoritative history refreshes and render live prices through the close series.
