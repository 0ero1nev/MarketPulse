# Architecture

`apps/web` owns the React application, `apps/server` owns market generation and transport, and `packages/shared` owns runtime contracts and inferred types. A single backend process exposes Fastify REST routes and a ws upgrade endpoint on the same listener. Vite proxies both endpoints during development. For deployment, plan a static host or reverse proxy that serves the SPA and routes API and socket traffic to one backend origin. Use TLS and forward upgrade headers. Serve the SPA entry for deep client routes.

## Backend and data

The server-side `MarketDataProvider` port exposes stock metadata, point-in-time quote and history reads, batched tick notifications, and lifecycle control. The simulator tracks 12 US equity fixtures, with a two-second batch cadence, integer-cent prices, synthetic volume, and UTC-day previous closes. Its random walk caps moves at roughly 0.12% per live tick before cent rounding, pulls prices toward each fixture's anchor, and clamps them to 45–200% of the anchor.

Bootstrap generates fine history near the current time and progressively coarser history for older dates. Live trades update minute, 15-minute, hourly, and daily candles in the same tick that increments the quote sequence. Daily candles roll up to epoch-aligned weekly candles for ALL. Each stored resolution is trimmed to its longest supported lookback, including the full leading weekly bucket for ALL. The simulator records observed ticks after a server pause without manufacturing intervening trades. [Simulation decision](decisions/0003-simulation-retention.md)

The system uses one process, one clock, and one random generator per market. The simulator accepts an injected clock, seed, scheduler, and stream ID for tests. Each normal backend run creates a new stream ID and uses a fresh seed. REST and WebSocket read the same revisions within that run. Prices and history are rebuilt on restart. Multiple replicas would need a shared authoritative provider to serve a coherent stream.

Fastify runs the provider lifecycle. The ws server shares its HTTP listener, closes upgraded sockets in `preClose`, and releases the simulation timer on shutdown. [Fastify lifecycle hooks](https://fastify.dev/docs/latest/Reference/Hooks/)

## Browser state

| Owner                           | State                                                                                   |
| ------------------------------- | --------------------------------------------------------------------------------------- |
| TanStack Query                  | Stock metadata, initial REST quotes, and historical responses keyed by symbol and range |
| Zustand market store            | Live quote and sequence per symbol, active stream, connection status                    |
| Zustand watchlist store         | Persisted set of selected symbols                                                       |
| Router or local component state | Page, search, sort, and chart range as appropriate                                      |
| Shared WebSocket client         | Socket, connection generation, symbol interest counts, heartbeat, and retry timers      |

Apply quote precedence from the [protocol](protocol.md) during selection. A row selects its own symbol and favorite state. Use stable keys and isolate table ordering. Live price sorts can update list order when needed. Pass abort signals into history fetches and bind chart callbacks to the active symbol and range. The chart adapter owns instance creation, resize, crosshair, and disposal. Replace the dataset on a range change or reconciliation. Use an incremental series update for a compatible newest close and preserve the visible window during streaming. Keep TradingView attribution visible. [Lightweight Charts release notes](https://tradingview.github.io/lightweight-charts/docs/release-notes)

## Application layout

- Web composition and routes in `src/app` and `src/pages`. Market, stock detail, and watchlist UI in `src/features`. Shared networking stays in `src/services`, with colocated shared stores and reusable UI where needed.
- Server composition is in `src/app.ts`. REST routes, socket transport, and provider implementation are in `src/routes`, `src/websocket`, and `src/providers`. Add a service module when a transport-independent use case needs one.
- Shared starts with one exported contract module. Split REST, socket, and domain schemas when size or ownership justifies separate modules.
