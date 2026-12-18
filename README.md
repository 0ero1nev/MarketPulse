# MarketPulse

MarketPulse is a full-stack simulated stock dashboard. Browse, search, and sort live quotes for 72 stocks in a scrollable, virtualized directory, inspect six chart ranges, and save a browser-local watchlist. The responsive interface uses the cream, yellow, and cobalt theme adapted from Web3RPG. The browser starts with REST snapshots and follows a shared WebSocket feed. It preserves the last known prices while paused or reconnecting.

## Simulated portfolio

Open **Portfolio** to start with **$10,000** in simulated cash, 10 AAPL shares, 5 MSFT shares, and 15 NVDA shares. Choose **Buy** or **Sell** on a stock in Market, Watchlist, stock details, or Holdings to open its order form. Choose a quantity and submit at the displayed simulated quote. Available cash, holdings, account value, and transaction history update together and survive a reload in the same browser.

Existing ledgers keep their positions and receive the simulated cash balance. Use **Add transaction** in Transaction history to record an external past trade for position tracking. Historical charts show the market value of the holdings at completed candle closes. [Simulated account rules](docs/decisions/0005-simulated-trading-account.md)

## Screenshots

![Desktop market view with live connection status, market breadth, and stock quotes](docs/screenshots/market-desktop.png)

[Mobile stock detail and chart](docs/screenshots/detail-mobile.png)

## Getting started

Use Node.js 24 LTS or a newer compatible Node release and pnpm 11.25.0. The repository declares the pnpm version and includes `.node-version` for version managers that support it.

```sh
npm install --global pnpm@11.25.0
pnpm install --frozen-lockfile
pnpm dev
```

Open [the web app](http://127.0.0.1:5173). Fastify listens locally on port 3001. Vite proxies `/api` and `/ws` to Fastify. Try the [market snapshot](http://127.0.0.1:5173/api/stocks) or [AAPL history](http://127.0.0.1:5173/api/stocks/AAPL/history?range=1D).

## Loading simulation

Copy [`.env.example`](.env.example) to `.env` in the repository root and set `VITE_LOADING_MODE`, or run `VITE_LOADING_MODE=demo pnpm dev` for a single session. Restart Vite after changing the file. For a production preview, set the variables before `pnpm build`.

| Mode     | Behavior                                              |
| -------- | ----------------------------------------------------- |
| `normal` | Default. No artificial latency.                       |
| `demo`   | Short delays that make the loading states visible.    |
| `slow`   | 1,500–3,000 ms per simulated operation for visual QA. |

In demo mode the splash stays up for at least 800–1,200 ms, the stock list takes an extra 600–1,000 ms, stock details 400–800 ms, chart history 300–600 ms, the first Portfolio visit 500–800 ms, transaction writes 300–500 ms, and socket connection attempts 500–1,000 ms. Compatible cached responses display immediately during refresh. Live ticks, search, sorting, scrolling, and watchlist edits run at their usual speed.

Set `VITE_MIN_SPLASH_MS` to an integer or decimal number from 0 through 3000 to override the splash minimum independently. A blank or invalid value uses the mode default. The splash hands off to the app shell without waiting for the API or live feed. Set `VITE_LOADING_FIXED=1` to use each range’s midpoint for repeatable timing.

Run the loading-specific Playwright checks and generate screenshots under `test-results/` with the commands below. Each run uses the desktop and mobile browser profiles.

```sh
for mode in normal demo slow; do
  VITE_LOADING_MODE="$mode" VITE_LOADING_FIXED=1 VITE_MIN_SPLASH_MS= pnpm test:e2e loading-modes.spec.ts --output "test-results/loading-$mode"
done
```

## Build and verify

| Command                                   | Purpose                                                                  |
| ----------------------------------------- | ------------------------------------------------------------------------ |
| `pnpm dev`                                | Start Vite and Fastify in watch mode                                     |
| `pnpm check`                              | Check formatting, lint, typecheck, run Vitest, and build all packages    |
| `pnpm format`                             | Apply Prettier formatting                                                |
| `pnpm test`                               | Run Vitest tests                                                         |
| `pnpm exec playwright install chromium`   | Install the browser for Playwright                                       |
| `pnpm test:e2e`                           | Build and test the app and API with desktop and mobile Chromium profiles |
| `pnpm build`                              | Compile shared contracts and Fastify, and bundle the React SPA           |
| `pnpm --filter @marketpulse/server start` | Run the built Fastify server                                             |
| `pnpm --filter @marketpulse/web preview`  | Preview the built SPA locally                                            |

To use a locally installed Google Chrome for the browser checks, set `PLAYWRIGHT_USE_SYSTEM_CHROME=1`. Browser tests use ports 4173 and 4301 so the development app can keep running. See the [M4 review](docs/m4-review.md) for browser and accessibility coverage.

## Run the production build locally

Build from the repository root, then start the API and preview in separate terminals.

```sh
pnpm build
```

```sh
pnpm --filter @marketpulse/server start
```

```sh
pnpm --filter @marketpulse/web preview --host 127.0.0.1 --port 4173 --strictPort
```

Open the [production preview](http://127.0.0.1:4173/). The outputs are `packages/shared/dist`, `apps/server/dist`, and `apps/web/dist`. Vite preview is for local verification. For hosting, serve the web output with an SPA fallback, route `/api` and `/ws` to the backend on the same public origin, preserve the public Host on WebSocket upgrades, and use TLS. The server binds to loopback and defaults to port 3001. Set `MARKETPULSE_API_PORT` for the server and local Vite proxy when using another port. [Architecture](docs/architecture.md)

## Architecture and decisions

- **Web** uses React, strict TypeScript, Vite and Tailwind. React Router handles navigation, TanStack Query caches validated REST data, Zustand owns live quotes and saved symbols, and Lightweight Charts updates the current historical close in place.
- **Server** uses Node.js and Fastify, with a ws endpoint on the same listener. One in-memory provider owns prices and historical candles for 12 US equities and runs without market data credentials.
- **Shared** defines Zod schemas for stock metadata, integer-cent quotes, OHLCV, HTTP responses, and versioned messages.

The REST routes are `GET /api/stocks`, `GET /api/stocks/:symbol`, `GET /api/stocks/:symbol/history?range=1D`, and `GET /api/health`. The WebSocket route is `/ws`. See the [protocol](docs/protocol.md) for field definitions, errors, message lifecycle, and recovery rules.

With the server running, use Node.js to subscribe to the simulated AAPL feed.

```sh
node --input-type=module <<'JS'
const socket = new WebSocket("ws://127.0.0.1:3001/ws");
socket.addEventListener("open", () => {
  socket.send(JSON.stringify({ v: 1, type: "subscribe", symbols: ["AAPL"] }));
});
socket.addEventListener("message", ({ data }) => console.log(data));
JS
```

Read the [requirements](docs/requirements.md), [architecture](docs/architecture.md), [decisions](docs/decisions/), and [milestone plan](docs/development-plan.md) for scope and trade-offs. The repository separates [global and package rules](AGENTS.md), [project skills](AGENTS.md#skill-selection), and the [AI workflow and case log](docs/ai-workflow.md). See [external skill setup](docs/ai-workflow.md#external-skills) to restore the pinned Codex skills. [Reusable prompts](docs/prompts/) cover future socket, portfolio, and UI work.

## Verification and limitations

M5 passed a frozen install, formatting, lint, strict type checking, 43 Vitest tests, production builds, and 10 Playwright tests in desktop and mobile Chrome profiles. A separate production-browser smoke run exercised all six chart ranges and checked 1366, 390, and 320 CSS px layouts. See the [submission audit](docs/submission-audit.md) for requirement coverage and unverified areas.

The simulation runs continuously in UTC, emits a batch every two seconds, and rebuilds its in-memory state under a new stream ID on restart. ALL covers 730 days. The watchlist persists in localStorage on the same browser and origin. Future work includes a real provider with exchange calendars, deployment observability, and account-backed watchlists.

The chart uses [TradingView Lightweight Charts](https://www.tradingview.com/). See [third-party notices](THIRD_PARTY_NOTICES.md).
