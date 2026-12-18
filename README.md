# MarketPulse

MarketPulse is a simulated US equity dashboard and browser-local portfolio tracker. It runs without market data credentials, a database, or an account.

- **Market** shows breadth and streaming USD quotes for 72 equities. Search by ticker or company and sort the full result set by ticker, company, price, or daily change. The directory renders a window of rows as you scroll.
- **Stock detail** shows a live quote and historical closing prices across `1D`, `1W`, `1M`, `3M`, `1Y`, and `ALL`. Save stocks to the local watchlist and pause or resume live updates from the header.
- **Portfolio** starts with $10,000 in simulated cash, 10 AAPL shares, 5 MSFT shares, and 15 NVDA shares. Trade from Portfolio or choose **Buy** or **Sell** beside a stock to open its order dialog. Select 1, 5, or 10 shares or enter a custom quantity and review the estimate before confirming. Fills use the displayed simulated quote at submission and require a live connection. Portfolio shows cash, holdings, account value, allocation, and realized, unrealized, and daily P&L. The editable external transaction log changes holdings and cost basis. Only simulated fills affect cash. The historical chart values holdings at completed candle closes. [Account rules](docs/decisions/0005-simulated-trading-account.md)

![Desktop Market view with market breadth, search, sorting, and the virtualized quote directory](docs/screenshots/market-desktop.png)

[Mobile stock detail and price chart](docs/screenshots/detail-mobile.png) · [Desktop portfolio and trade form](docs/screenshots/portfolio-desktop.png)

## Run locally

Use Node.js 24 or newer and pnpm 11.25.0. The repository pins pnpm in `package.json` and declares Node 24 in `.node-version`.

```sh
npm install --global pnpm@11.25.0
pnpm install --frozen-lockfile
pnpm dev
```

Open [http://127.0.0.1:5173](http://127.0.0.1:5173). Vite proxies `/api` and `/ws` to Fastify at `127.0.0.1:3001`. Check the [health endpoint](http://127.0.0.1:5173/api/health) or [stock snapshot](http://127.0.0.1:5173/api/stocks) through the proxy. If the API port is occupied, run `MARKETPULSE_API_PORT=3002 pnpm dev` to change it for both processes.

Run `pnpm build` to create the production build. Start the API and preview in separate terminals.

```sh
pnpm --filter @marketpulse/server start
```

```sh
pnpm --filter @marketpulse/web preview --host 127.0.0.1 --port 4173 --strictPort
```

Open [http://127.0.0.1:4173](http://127.0.0.1:4173). Build outputs are `packages/shared/dist`, `apps/server/dist`, and `apps/web/dist`. The local preview uses the same proxy as development. [Architecture](docs/architecture.md)

## Production deployment (Vercel + Render)

Deploy the React SPA to Vercel and the persistent Fastify process to Render. The browser calls Render directly over HTTPS and WSS. Both platforms must build from the repository root so pnpm can resolve the shared workspace dependency.

### 1. Render backend

Connect the GitHub repository to Render using **New → Blueprint**. The repository's [`render.yaml`](render.yaml) defines a free Node web service with the following settings:

| Setting        | Value                                                                                                                           |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Root directory | Repository root                                                                                                                 |
| Build command  | `npx --yes pnpm@11.25.0 install --frozen-lockfile --prod=false && npx --yes pnpm@11.25.0 --filter @marketpulse/server... build` |
| Start command  | `node apps/server/dist/index.js`                                                                                                |
| Health check   | `/api/health`                                                                                                                   |
| Node           | 24                                                                                                                              |
| Instance type  | Free                                                                                                                            |

Set `MARKETPULSE_ALLOWED_ORIGINS` to the exact HTTPS origin of the Vercel project, for example `https://your-marketpulse.vercel.app`. Choose or reserve the Vercel project name first, and update the allowlist if its final domain differs. Separate additional authorized origins with commas, without paths or wildcard domains.

Render provides `PORT`, and the server binds to `0.0.0.0` in the platform environment. Render terminates TLS at its edge. Copy the backend's actual public HTTPS URL from the service dashboard after its health check passes. [Render web services](https://render.com/docs/web-services) · [WebSockets](https://render.com/docs/websocket)

### 2. Vercel frontend

Import the same GitHub repository into Vercel. Select the Vite framework preset, Node.js 24.x, and the **repository root** as the Root Directory. The root [`vercel.json`](vercel.json) defines the commands and SPA fallback.

| Setting          | Value                                                           |
| ---------------- | --------------------------------------------------------------- |
| Install command  | `npx --yes pnpm@11.25.0 install --frozen-lockfile --prod=false` |
| Build command    | `npx --yes pnpm@11.25.0 --filter @marketpulse/web... build`     |
| Output directory | `apps/web/dist`                                                 |

Set these frontend build-time environment variables in Vercel. Replace the example domain with the actual Render service URL.

| Variable                 | Example                                      |
| ------------------------ | -------------------------------------------- |
| `VITE_API_URL`           | `https://your-marketpulse-api.onrender.com`  |
| `VITE_WS_URL` (optional) | `wss://your-marketpulse-api.onrender.com/ws` |
| `VITE_LOADING_MODE`      | `normal`                                     |

When the socket URL is omitted, the app derives `/ws` from the API origin and uses WSS for HTTPS. Vercel builds validate the configured endpoints and require an HTTPS API origin. The browser also rejects insecure endpoints from an HTTPS page. The frontend variables are public and must contain no secrets. Redeploy the frontend when they change.

The rewrite to `/index.html` supports direct navigation and refreshes on routes such as `/stocks/AAPL`, `/watchlist`, and `/portfolio`. [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite)

### 3. Verify the deployment

- Open the Render service's `/api/health` endpoint and confirm HTTP 200 with `status: "ok"`.
- Open the actual Vercel domain, verify stock prices, and confirm the browser connects to Render over WSS and displays live updates.
- Refresh a stock detail URL and Portfolio directly to exercise the SPA fallback.
- If cross-origin requests or upgrades fail, check that the page's exact origin appears in `MARKETPULSE_ALLOWED_ORIGINS`. Preview deployment domains and custom domains require explicit entries. The same allowlist controls REST CORS and WebSocket browser origins.

The free Render instance can sleep while idle and take time to wake up. A restart creates a new simulated market stream, and the app reconnects and reconciles its cached data. [Render free instance behavior](https://render.com/docs/free)

For local development, leave both frontend URL variables blank in [`.env.example`](.env.example) to use Vite's same-origin proxy. The backend reads its runtime environment from the process (export server variables in the shell or set them in Render).

## Architecture and technology stack

The pnpm workspace shares one lockfile and strict TypeScript configuration. The browser and server depend on the public exports of the shared package.

| Package                              | Stack and ownership                                                                                                                                                                                                                                       |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`apps/web`](apps/web)               | React 19, React Router, Vite, Tailwind CSS and shared CSS tokens, Lucide icons, and TradingView Lightweight Charts. TanStack Query owns request-backed data. Zustand owns live quotes, connection state, and browser-local watchlist and portfolio state. |
| [`apps/server`](apps/server)         | Node.js, Fastify, `@fastify/cors`, and `ws`. One in-memory provider serves both REST and WebSocket traffic from the same market state.                                                                                                                    |
| [`packages/shared`](packages/shared) | Zod schemas and inferred TypeScript types for HTTP payloads, OHLCV history, and versioned socket frames. Wire prices use integer cents.                                                                                                                   |

## Technical and design decisions

### Technical decisions and trade-offs

| Decision                                                        | Rationale and trade-offs                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Modular monorepo with shared Zod contracts                      | Keep the browser and server independently organized while sharing one version of the API contracts, runtime validation, and tooling. This avoids coordinating releases across separate repositories. The shared package must build before its consumers. [ADR 0001](docs/decisions/0001-modular-monorepo.md)                                                                                                                                                                                             |
| Single in-memory market provider                                | A shared source of quotes and candles makes REST and WebSocket responses consistent and lets reviewers run the assignment without credentials or a database. A provider interface leaves room for another data source. Restarting loses the generated market state, and scaling to multiple replicas would require shared authoritative data. [ADR 0001](docs/decisions/0001-modular-monorepo.md)                                                                                                        |
| REST snapshots with WebSocket updates                           | REST supplies the initial dataset and historical candles. One subscription-based socket distributes frequent price changes without repeatedly fetching the whole market. Stream IDs and per-symbol sequences resolve late responses and server restarts, which timestamps alone cannot reliably handle. The cost is additional reconciliation and reconnect logic. [ADR 0002](docs/decisions/0002-snapshot-and-stream.md)                                                                                |
| TanStack Query and Zustand                                      | Request caching, retry, cancellation, and history keys belong to TanStack Query. Zustand supports frequent symbol-level updates and local preferences. This avoids implementing request caching in the live store and gives individual quote consumers narrow subscriptions. A shared quote selector reconciles the two sources. [ADR 0002](docs/decisions/0002-snapshot-and-stream.md)                                                                                                                  |
| Bounded, multi-resolution history and incremental chart updates | Retain minute candles for recent history and progressively coarser candles for older periods to limit initialization work and memory. The chart updates its latest point through Lightweight Charts and reloads authoritative history after gaps or bucket changes. This preserves consistency and the current chart viewport during normal ticks. Older history has lower resolution. [ADR 0003](docs/decisions/0003-simulation-retention.md)                                                           |
| Browser-local portfolio ledger with fixed-point accounting      | Persist transactions and derive balances, holdings, and P&L from replayed records. Integer arithmetic avoids floating-point error in fractional trades, and weighted-average basis keeps partial-sale accounting deterministic. Full-ledger validation catches invalid historical edits. Local storage simplifies setup, while account-backed persistence and lot-specific accounting would require additional infrastructure and bookkeeping. [ADR 0004](docs/decisions/0004-local-portfolio-ledger.md) |
| Virtualized tables for stocks and transaction history           | The directory expanded from 12 to 72 stocks. A reusable row window also bounds the number of mounted transaction rows as history grows. Search and sort still operate on the complete stock result set. Windowing adds row-height, scroll, and focus-management requirements, so short lists use their normal layout. [Development log](docs/ai-workflow.md#virtualized-stock-directory)                                                                                                                 |

### UI and interaction decisions

- **Visual identity.** The user requested the retro RPG-inspired visual direction of the earlier Web3RPG project. MarketPulse adapts its cream, yellow, cobalt, and navy palette, rectangular controls, outlined panels, and compact monospace labels. Shared CSS tokens and controls keep the distinct visual style consistent across features. Financial changes use signs and arrows alongside color, while yellow identifies selected controls and primary actions. [Design requirements](docs/requirements.md#layout-and-design) · [Design direction](docs/ai-workflow.md#ui-direction-update)
- **Responsive information hierarchy.** Quotes and daily changes are kept prominent for quick scanning. The trade controls sit after price and change on wider screens. On narrow phones, the stock name spans the row and the price and daily change share a separate line above the controls so wide financial values remain readable. The portfolio summary uses two columns on phones and four on wider screens to reduce the distance to the trade form. These choices followed browser checks that exposed wrapping and excessive vertical space. [Layout review](docs/ai-workflow.md#wide-quote-mobile-layout) · [Portfolio design](docs/ai-workflow.md#simulated-trading-account)
- **Contextual simulated trading.** Starter cash and holdings make the portfolio immediately demonstrable. Stock-level trade dialogs keep users on the current page, offer quick quantities and a custom input, and reuse the Portfolio order logic. Route-level ownership keeps the dialog open when a virtualized row leaves the viewport. Immediate quote-based fills simplify the simulation, while omitting order-book execution. [ADR 0005](docs/decisions/0005-simulated-trading-account.md) · [Dialog design](docs/ai-workflow.md#in-place-share-quantity-selection)
- **Loading and failure recovery.** The splash ends when the React shell is ready, allowing navigation while feature data is still loading. Scoped skeletons approximate the final layout, compatible data stays visible during refresh, and failed requests expose retry actions. This reduces layout movement and preserves useful context during connection interruptions. [Loading architecture](docs/architecture.md#loading-and-recovery)

## Real-time data and rendering

- REST provides the initial directory, stock details, and range-keyed history. One app-owned browser socket manages view subscriptions. The server sends an initial quote snapshot and filters the simulator's two-second tick batches by subscription. Heartbeats detect a lost connection, and reconnect backoff restores the current subscriptions. The app retains the last known prices during a temporary disconnect or pause.
- Each server run has a stream ID. Within a stream, per-symbol sequence numbers keep late REST replies and older socket messages from replacing fresher quotes. A new stream triggers reconciliation of incompatible queries. History carries a sequence watermark, so the chart can update the current bucket in place for contiguous ticks and refetch authoritative candles after a gap, reconnect snapshot, or bucket rollover.
- Quote rows select their own effective values from Zustand. Numeric sort and market breadth work across the relevant result set while the directory mounts only the visible window plus overscan for larger lists. Market still subscribes to the full directory for live sorting and breadth. Detail and Portfolio load lazily, and obsolete history requests can be canceled when the selection changes. [REST and WebSocket protocol](docs/protocol.md)

## Verification and visual QA

| Command                                 | What it runs                                                                                                                                 |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm check`                            | Prettier check, ESLint, TypeScript, Vitest, and the production build                                                                         |
| `pnpm test`                             | Vitest suites for contracts, seeded simulation, HTTP and socket behavior, React views and stores, chart projection, and portfolio accounting |
| `pnpm exec playwright install chromium` | Install the browser used by the default Playwright configuration                                                                             |
| `pnpm test:e2e`                         | Build and run Playwright against Fastify and Vite preview using desktop Chromium and Pixel 7 emulation                                       |

Playwright uses ports 4173 and 4301. Use `PLAYWRIGHT_USE_SYSTEM_CHROME=1 pnpm test:e2e` with installed Google Chrome. The [browser specs](tests/e2e) cover scrolling and focus in the directory, real socket reconnection, chart recovery, persistent watchlists and trades, startup and loading states, and narrow layouts. The [quality review](docs/m4-review.md) and [workflow log](docs/ai-workflow.md) record browser checks and their scope.

The final implementation was verified on macOS with Node.js 26.13.0, pnpm 11.25.0, and installed Google Chrome. The final normal-mode run and the separate demo-only checks are summarized below. The deployment build commands and a local split-origin HTTPS/WSS smoke test also passed with Node.js 24.24.0 and 26.13.0. Public Vercel and Render deployments remain unverified. [Deployment verification](docs/ai-workflow.md#production-deployment-preparation)

To inspect loading transitions, copy [`.env.example`](.env.example) to a root `.env` or run `VITE_LOADING_MODE=demo pnpm dev`. The default `normal` adds no artificial latency. `demo` adds short, operation-specific delays, and `slow` uses 1.5–3 seconds. `VITE_MIN_SPLASH_MS` overrides the splash minimum, and `VITE_LOADING_FIXED=1` uses each range's midpoint for repeatable QA. Set these variables before building for preview. The mode-specific spec exercises the delayed states.

```sh
VITE_LOADING_MODE=demo VITE_LOADING_FIXED=1 pnpm test:e2e loading-modes.spec.ts
```

### AI-Assisted Visual QA: A Practical Example

The same 320 px layout regression failed on both desktop Chrome and the emulated Pixel 7 profile. Large financial values overlapped and clipped because the price and percentage columns were too narrow.

Using the custom `visual-qa` skill and Playwright, Codex reproduced the issue, captured the rendered interface, and inspected cell geometry. The price and change columns were 96 px and 76 px wide, respectively. The fix places both financial values on a dedicated line with two equal 141 px columns at 320 px and keeps the trade controls below. The sticky header and virtualized row height were updated to match.

All existing test assertions were preserved, and additional checks for the complete percentage and table overflow were introduced to prevent regressions.

**Final verification**

| Check                                                                                                            | Result                                                                                               |
| ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `pnpm check`                                                                                                     | Passed formatting, linting, strict type checking, 78 Vitest tests in 17 files, and production builds |
| `PLAYWRIGHT_USE_SYSTEM_CHROME=1 pnpm test:e2e --workers=2`                                                       | 44 passed, 2 demo-only cases skipped                                                                 |
| `VITE_LOADING_MODE=demo VITE_LOADING_FIXED=1 PLAYWRIGHT_USE_SYSTEM_CHROME=1 pnpm test:e2e loading-modes.spec.ts` | 2 passed, 2 normal-only cases skipped                                                                |
| Browser visual QA                                                                                                | 8 viewport sizes verified, from 320×568 to 1920×1080                                                 |

All 46 distinct Playwright cases passed across normal and demo modes, with zero test failures.

The original assertions and the added checks passed on both desktop Chrome and emulated Pixel 7. [Before](docs/screenshots/wide-quotes-before.png) · [After](docs/screenshots/wide-quotes-after.png) · [Detailed QA record](docs/ai-workflow.md#wide-quote-mobile-layout)

## Agent rules and skills

- **Project rules and skills.** Root and package-level `AGENTS.md` files define ownership and verification. Custom skills cover architecture, React, WebSocket lifecycle, state management, financial accounting, UI development, testing, code review, and visual QA. [Skill selection](AGENTS.md#skill-selection)
- **External skills.** Anthropic Frontend Design guides visual direction. Vercel React Best Practices and Web Design Guidelines support React performance and interface review. Microsoft Playwright CLI supports exploratory browser checks in isolated sessions. Upstream revisions and content hashes are recorded in `skills-lock.json`. Web Design Guidelines is restored locally. [Setup and provenance](docs/ai-workflow.md#external-skills) · [License notices](docs/third-party-skills.md)

## Limitations and next steps

- The simulator runs continuously on a UTC clock and rebuilds in-memory state under a new stream ID on restart. `ALL` covers a 730-day lookback. A real feed would need exchange calendars and durable market state shared across replicas.
- Orders are immediate local fills for long USD equity positions. The model omits fees, slippage, and corporate actions. Historical portfolio values exclude cash and skip intervals that lack a required price. An account-backed ledger would enable cross-device sync and coordinated writes.
- Browser verification uses Chromium-family desktop and emulated mobile profiles. Coverage on other browser engines, physical phones, and native screen readers remains open.

[Original take-home scope](docs/requirements.md) · [Historical M5 submission audit](docs/submission-audit.md) · [Third-party notices](THIRD_PARTY_NOTICES.md)
