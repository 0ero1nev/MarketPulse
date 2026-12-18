# Architecture

`apps/web` owns the React application, `apps/server` owns market generation and transport, and `packages/shared` owns runtime contracts and inferred types. A single backend process exposes Fastify REST routes and a ws upgrade endpoint on the same listener. Vite proxies both endpoints during development. Production uses Vercel for the static SPA and Render for the Node service. The SPA routes deep links to its entry and uses configured HTTPS and WSS endpoints on Render. The server listens on the platform-provided PORT and applies an explicit browser-origin allowlist to CORS and WebSocket upgrades. Local development retains Vite's same-origin proxy. See the [deployment decision](decisions/0006-split-hosted-deployment.md).

## Backend and data

The server-side `MarketDataProvider` port exposes stock metadata, point-in-time quote and history reads, batched tick notifications, and lifecycle control. The simulator tracks 72 US equity fixtures, with a two-second batch cadence, integer-cent prices, synthetic volume, and UTC-day previous closes. Its random walk caps moves at roughly 0.12% per live tick before cent rounding, pulls prices toward each fixture's anchor, and clamps them to 45–200% of the anchor.

Bootstrap generates fine history near the current time and progressively coarser history for older dates. Live trades update minute, 15-minute, hourly, and daily candles in the same tick that increments the quote sequence. Daily candles roll up to epoch-aligned weekly candles for ALL. Each stored resolution is trimmed to its longest supported lookback, including the full leading weekly bucket for ALL. The simulator records observed ticks after a server pause without manufacturing intervening trades. [Simulation decision](decisions/0003-simulation-retention.md)

The system uses one process, one clock, and one random generator per market. The simulator accepts an injected clock, seed, scheduler, and stream ID for tests. Each normal backend run creates a new stream ID and uses a fresh seed. REST and WebSocket read the same revisions within that run. Prices and history are rebuilt on restart. Multiple replicas would need a shared authoritative provider to serve a coherent stream.

Fastify runs the provider lifecycle. The ws server shares its HTTP listener, closes upgraded sockets in `preClose`, and releases the simulation timer on shutdown. [Fastify lifecycle hooks](https://fastify.dev/docs/latest/Reference/Hooks/)

## Browser state

| Owner                           | State                                                                                   |
| ------------------------------- | --------------------------------------------------------------------------------------- |
| TanStack Query                  | Stock metadata, initial REST quotes, and historical responses keyed by symbol and range |
| Zustand market store            | Live quote and sequence per symbol, active stream, connection status                    |
| Zustand watchlist store         | Persisted set of selected symbols                                                       |
| Zustand portfolio store         | Persisted transaction ledger and storage status                                         |
| Router or local component state | Page, search, sort, and chart range as appropriate                                      |
| Shared WebSocket client         | Socket, connection generation, symbol interest counts, heartbeat, and retry timers      |

The API functions validate response shapes and check the requested symbol and range. Query keys isolate history by symbol and range, and fetch consumes TanStack Query's abort signal. React Router uses `/`, `/stocks/:symbol`, `/watchlist`, and `/portfolio`. Stock detail saves the active range in `?range=` for reloads and direct links. Each watch button selects membership for its own symbol. The watchlist store writes only symbols into localStorage and validates persisted values during initialization. [TanStack Query cancellation](https://tanstack.com/query/latest/docs/framework/react/guides/query-cancellation)

The detail route loads the chart code on demand. The adapter owns chart creation, automatic resizing, the crosshair listener, and disposal. A new REST dataset replaces the close series, and a range switch clears the old data while the new query loads. The same readout supports pointer and keyboard inspection in UTC. A text link below the chart credits TradingView and keeps the plot free of external links. [Lightweight Charts](https://tradingview.github.io/lightweight-charts/docs/)

One socket client owns connections and timers. Views register symbol interests, and the client reconciles subscription changes after the current React commit. Zustand publishes accepted quotes in a single store update per frame and retains a bounded 32-revision journal per symbol. A stock row selects its effective quote and movement. Market breadth listens for count changes. Numeric sorting recomputes live order while the shallow order selector and memoized rows avoid commits when the order and their own prices are unchanged.

The stock directory computes search and sort across all results. The table mounts rows in a scroll window with a three-row buffer, and spacer rows preserve the scroll extent. The table retains a focused row while scrolling and exposes row positions and the total through accessibility attributes. Quote subscriptions cover the full universe. At widths up to 528 px, stock labels, two equal quote columns, and trade controls occupy successive lines. Virtualized rows and spacers use matching heights.

Quote selectors enforce the [protocol's stream and sequence rules](protocol.md) independently of REST request timing. A new stream clears live state, gates incompatible cached quotes and history, cancels old requests, and refreshes active market queries.

The chart projects contiguous same-bucket updates above the REST watermark. It holds the authoritative series through missing data and requests history at a sequence gap, reconnect snapshot, or candle rollover. The adapter updates the latest point with `series.update` and preserves the visible window during ticks. Larger or revised history datasets are reapplied when the REST reconciliation completes.

## Loading and recovery

The full-screen startup splash is rendered from `index.html` with inline critical styles and a decorative SVG chart. The entry module loads the dashboard stylesheet before mounting React. An optional minimum display duration elapses before React mounts. The first shell commit dismisses the splash with a short fade, even while route bundles, REST requests, or the socket are pending. A slow-start message appears after four seconds. Bundle and initialization failures, including a 20-second startup timeout, offer a full page reload. React Suspense handles the lazy stock detail and portfolio routes inside the mounted dashboard. A route error boundary keeps navigation available and offers a reload if a route bundle fails. Feature-specific skeletons use the same panel, control, and table geometry as the loaded views. Decorative placeholders stay out of the accessibility tree, and status messages announce progress. Reduced-motion preferences suppress feedback animation.

TanStack Query supplies the pending, fetching, paused, and error flags. A section uses a skeleton while waiting for its initial data. A chart also uses its skeleton when the available history belongs to a different dataset. A background refresh keeps compatible data visible with a compact indicator. If the request fails, retry is available alongside the last compatible result or in the section's error state. Valid empty responses have their own messaging. Stock chart identity includes the symbol, range, and stream. Portfolio chart identity also tracks the relevant symbols so the displayed series follows the selected range and holdings.

The portfolio ledger is read locally. Its transaction history can render while quotes and histories are pending. Recording or editing an external trade uses a local mutation that can run offline. Simulated orders use the displayed quote and require a live stream at submission and execution. The editor locks submission until the ledger accepts or rejects it, and a failed save preserves the input for correction. The app-owned socket retains the last validated prices through disconnects, and the masthead labels their possible staleness until the feed catches up.

The browser's loading simulation policy supplies cancellable waits before REST requests and socket dial attempts. The original fetch timeout starts when the request is sent, and the socket heartbeat starts after the handshake. Portfolio initialization uses the lazy route skeleton on the first visit, and simulated transaction writes run against the current ledger after the wait. Navigation cancels unused request timers and unmounted editors cancel pending writes. TanStack Query continues to show compatible cached data during background refresh.

## Application layout

- Web composition and routes in `src/app` and `src/pages`. Market, stock detail, watchlist, and portfolio UI in `src/features`. Shared networking stays in `src/services`, with colocated shared stores and reusable UI where needed.
- Server composition is in `src/app.ts`. REST routes, socket transport, and provider implementation are in `src/routes`, `src/websocket`, and `src/providers`. Add a service module when a transport-independent use case needs one.
- Shared starts with one exported contract module. Split REST, socket, and domain schemas when size or ownership justifies separate modules.

## Portfolio

The lazy `/portfolio` route composes transaction entry, responsive holdings and allocation, and the historical market-value view. The feature's `domain` modules own chronological validation, accounting, marks, and historical replay. The portfolio store persists starter positions, recorded external transactions, and simulated fills in the same ledger. The domain derives available cash by replaying simulated fills against the opening balance. Account value adds cash to marked holdings. The market store still owns the live stream, and TanStack Query continues to own REST data and history. The valuation component subscribes only to effective quotes for its relevant symbols. Quote batches can refresh totals and positions without re-rendering the transaction editor or replaying the history chart. The historical chart reuses the Lightweight Charts adapter and inspects completed buckets. [Portfolio ADR](decisions/0004-local-portfolio-ledger.md)

Stock-level Buy and Sell actions open a route-owned dialog with a preset stock and side. The dialog stays mounted while directory rows move or leave the virtual window. The dialog and Portfolio share the order form, quote selector, and ledger write. Portfolio URLs that specify a valid symbol and side still prefill an order draft. Transaction history reuses the shared table window for lists longer than eight entries, with a sticky header and focused row retention.
