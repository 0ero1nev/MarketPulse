# Architecture

`apps/web` owns the React application, `apps/server` owns market generation and transport, and `packages/shared` owns runtime contracts and inferred types. A single backend process exposes Fastify REST routes and a ws upgrade endpoint on the same listener. Vite proxies both endpoints during development. For deployment, plan a static host or reverse proxy that serves the SPA and routes API and socket traffic to one backend origin. Use TLS and forward upgrade headers. Serve the SPA entry for deep client routes.

## Backend and data

Define a server-side `MarketDataProvider` port for stock metadata, atomic quote/history reads, tick batches, and lifecycle. The simulated provider uses a clock and seeded RNG. Seed deterministic history to the initial quote, then advance the same prices and OHLCV state in a single tick loop. Clamp per-tick motion and lifetime price bounds. Update canonical minute buckets, derive larger buckets from them, and bound storage by retention. Use a compact representation or downsample completed periods when measured memory warrants it. Rates, exact fixture universe, and retained storage representation are M1 choices.

Each backend run assigns a fresh stream ID. Within the run, REST and socket reads observe the same quote revisions. Keep the REST routes and ws broadcaster stateless outside transport-specific bookkeeping. The simulation resets on restart and behaves independently across processes, so multiple replicas would require a shared provider or authoritative feed.

## Browser state

| Owner                           | State                                                                                   |
| ------------------------------- | --------------------------------------------------------------------------------------- |
| TanStack Query                  | Stock metadata, initial REST quotes, and historical responses keyed by symbol and range |
| Zustand market store            | Live quote and sequence per symbol, active stream, connection status                    |
| Zustand watchlist store         | Persisted set of selected symbols                                                       |
| Router or local component state | Page, search, sort, and chart range as appropriate                                      |
| Shared WebSocket client         | Socket, connection generation, symbol interest counts, heartbeat, and retry timers      |

Apply quote precedence from the [protocol](protocol.md) during selection. A row selects its own symbol and favorite state. Use stable keys and isolate table ordering. Live price sorts can update list order when needed. Pass abort signals into history fetches and bind chart callbacks to the active symbol and range. The chart adapter owns instance creation, resize, crosshair, and disposal. Replace the dataset on a range change or reconciliation. Use an incremental series update for a compatible newest close and preserve the visible window during streaming. Keep TradingView attribution visible. [Lightweight Charts release notes](https://tradingview.github.io/lightweight-charts/docs/release-notes)

## Planned application layout

- Web composition and routes in `src/app` and `src/pages`. Market, stock detail, and watchlist UI in `src/features`. Shared networking stays in `src/services`, with colocated shared stores and reusable UI where needed.
- Server composition in `src/app.ts`. REST routes, socket transport, and provider implementation in `src/routes`, `src/websocket`, and `src/providers`. Add a service module when a transport-independent use case needs one.
- Shared starts with one exported contract module. Split REST, socket, and domain schemas when size or ownership justifies separate modules.
