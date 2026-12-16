# MarketPulse

MarketPulse is a full-stack simulated stock dashboard. The product plan includes a searchable, sortable live market, stock details with six historical ranges, and a persistent browser watchlist. The current M0 foundation provides shared contracts, development tooling, and a minimal React and Fastify bootstrap. Market generation and the REST and WebSocket endpoints are scheduled for M1. The product views and live client follow in M2–M3.

## Getting started

Use Node.js 24 LTS or a newer compatible Node release and pnpm 11.25.0. The repository declares the pnpm version and includes `.node-version` for version managers that support it.

```sh
npm install --global pnpm@11.25.0
pnpm install --frozen-lockfile
pnpm dev
```

Open [the web app](http://127.0.0.1:5173). Fastify listens locally on port 3001. The scaffold registers zero HTTP routes. Vite is configured to proxy `/api` and `/ws` for the next milestone.

## Build and verify

| Command                                   | Purpose                                                                |
| ----------------------------------------- | ---------------------------------------------------------------------- |
| `pnpm dev`                                | Start Vite and Fastify in watch mode                                   |
| `pnpm check`                              | Check formatting, lint, typecheck, run Vitest, and build all packages  |
| `pnpm format`                             | Apply Prettier formatting                                              |
| `pnpm test`                               | Run Vitest tests                                                       |
| `pnpm exec playwright install chromium`   | Install the browser for Playwright                                     |
| `pnpm test:e2e`                           | Test the production web bundle on desktop and mobile Chromium profiles |
| `pnpm build`                              | Compile shared contracts and Fastify, and bundle the React SPA         |
| `pnpm --filter @marketpulse/server start` | Run the built Fastify server                                           |
| `pnpm --filter @marketpulse/web preview`  | Preview the built SPA locally                                          |

To use a locally installed Google Chrome for the browser checks, set `PLAYWRIGHT_USE_SYSTEM_CHROME=1`.

The production web output is `apps/web/dist/`; the server output is `apps/server/dist/`. Build from the workspace root so both apps can resolve the compiled shared package. See the architecture for the intended same-origin hosting configuration.

## Architecture and decisions

- **Web** uses React, strict TypeScript, Vite and Tailwind. React Router, TanStack Query, Zustand, and Lightweight Charts are installed for the approved feature milestones.
- **Server** uses Node.js and Fastify, with ws reserved for the shared server listener. One simulated provider will own prices and historical candles, with no market data credentials required.
- **Shared** defines Zod schemas for stock metadata, integer-cent quotes, OHLCV, HTTP responses, and versioned messages.

The planned REST routes are `GET /api/stocks`, `GET /api/stocks/:symbol`, `GET /api/stocks/:symbol/history?range=1D`, and `GET /api/health`. The planned WebSocket route is `/ws`. See the [protocol](docs/protocol.md) for field definitions, errors, message lifecycle, and recovery rules.

Read the [requirements](docs/requirements.md), [architecture](docs/architecture.md), [decisions](docs/decisions/), and [milestone plan](docs/development-plan.md) for scope and trade-offs. [AGENTS.md](AGENTS.md) documents the project skills and engineering workflow. The [AI-assisted development log](docs/ai-workflow.md) records actual usage and verification.

The planned simulation uses an always-running UTC clock and a browser-local watchlist. Each server restart begins a new stream. Beyond the take-home scope, potential improvements include a real provider with exchange calendars, deployment observability, and account-backed watchlists.
