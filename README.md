# MarketPulse

MarketPulse is a full-stack simulated stock dashboard. Browse, search, and sort live quotes for 12 stocks, inspect six chart ranges, and save a browser-local watchlist. The responsive interface uses the cream, yellow, and cobalt theme adapted from Web3RPG. The browser starts with REST snapshots and follows a shared WebSocket feed. It preserves the last known prices while paused or reconnecting.

## Getting started

Use Node.js 24 LTS or a newer compatible Node release and pnpm 11.25.0. The repository declares the pnpm version and includes `.node-version` for version managers that support it.

```sh
npm install --global pnpm@11.25.0
pnpm install --frozen-lockfile
pnpm dev
```

Open [the web app](http://127.0.0.1:5173). Fastify listens locally on port 3001. Vite proxies `/api` and `/ws` to Fastify. Try the [market snapshot](http://127.0.0.1:5173/api/stocks) or [AAPL history](http://127.0.0.1:5173/api/stocks/AAPL/history?range=1D).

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

The production web output is `apps/web/dist/`; the server output is `apps/server/dist/`. Build from the workspace root so both apps can resolve the compiled shared package. See the architecture for the intended same-origin hosting configuration.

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

Read the [requirements](docs/requirements.md), [architecture](docs/architecture.md), [decisions](docs/decisions/), and [milestone plan](docs/development-plan.md) for scope and trade-offs. [AGENTS.md](AGENTS.md) documents the project skills and engineering workflow. The [AI-assisted development log](docs/ai-workflow.md) records actual usage and verification.

The simulation runs 24/7 in UTC, emits a batch every two seconds, and starts a new stream on each server restart. Historical data is retained in memory, and the ALL range covers 730 days. Watchlists persist in localStorage on the same browser and origin. Beyond the take-home scope, potential improvements include a real provider with exchange calendars, deployment observability, and account-backed watchlists.
