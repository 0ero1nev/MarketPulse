# AI-assisted development

## Configuration and workflow

| Layer    | Purpose                                                                | Location                                                                                                                             |
| -------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Rules    | Repository-wide constraints and package-specific responsibilities      | [Root rules](../AGENTS.md), [web](../apps/web/AGENTS.md), [server](../apps/server/AGENTS.md), [shared](../packages/shared/AGENTS.md) |
| Skills   | Focused methods for planning, implementation, verification, and review | [Skill selection](../AGENTS.md#skill-selection)                                                                                      |
| Workflow | Review checkpoints, delivery evidence, and the factual development log | This document and [reusable prompts](prompts/)                                                                                       |

The six skill paths from the original brief remain stable. The architecture skill also covers feature planning. The React, WebSocket, and UI skills cover the frontend, real-time, and visual workflows. State management and financial accounting have dedicated skills because they require separate correctness checks.

1. **Analyze.** Read the user's request, current code, and applicable package rules. Identify acceptance criteria and consult the architecture skill for new features or boundary changes.
2. **Plan.** Name affected modules, state ownership, contract impact, and the important failure cases. Explain significant decisions before implementation and stay within the approved milestone.
3. **Implement.** Use the relevant domain skills. Update affected consumers and preserve compatibility where the change calls for it.
4. **Verify.** Use the testing skill to choose exact-value fixtures, transport checks, or browser integration. Record commands, environments, failures, reruns, and gaps.
5. **Review.** Make a separate pass over the diff using the code-review skill. Check the affected races, render boundaries, validation, and accessibility. Record findings with evidence.
6. **Human review.** Give the reviewer enough evidence to verify the change and its trade-offs. Record human sign-off only when received. Keep any explicit approval gates for the next milestone or external submission.
7. **Document and commit.** Update changed behavior and contract docs, record meaningful decisions and actual verification, and make a coherent local commit.

## External skills

From the repository root, restore and list the project-level Codex skills with the pinned [Vercel Skills CLI](https://github.com/vercel-labs/skills). The lockfile records each upstream commit and content hash.

```sh
npx --yes skills@1.11.0 install --agent codex --frozen-lockfile
npx --yes skills@1.11.0 list --agent codex
```

| Skill                         | Upstream source                                                                              | Repository handling                                                                                               |
| ----------------------------- | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `frontend-design`             | [Anthropic](https://github.com/anthropics/skills/tree/main/skills/frontend-design)           | Tracked snapshot with its Apache-2.0 license                                                                      |
| `vercel-react-best-practices` | [Vercel](https://github.com/vercel-labs/agent-skills/tree/main/skills/react-best-practices)  | Tracked snapshot, declared MIT in the skill metadata                                                              |
| `web-design-guidelines`       | [Vercel](https://github.com/vercel-labs/agent-skills/tree/main/skills/web-design-guidelines) | Restored locally from the lockfile. The skill wrapper has no explicit redistribution terms in the reviewed source |
| `playwright-cli`              | [Microsoft](https://github.com/microsoft/playwright-cli/tree/main/skills/playwright-cli)     | Tracked snapshot, Apache-2.0 under the upstream repository license                                                |

See [third-party notices](third-party-skills.md) for the bundled licenses. Review the source, license, and lockfile diff together when updating a skill. Start a new Codex session after restoring skills so Codex can discover them from `.agents/skills`.

For interactive browser checks, run a command from the skill using the pinned [Microsoft Playwright CLI](https://playwright.dev/docs/getting-started-cli), for example:

```sh
npx --yes --package=@playwright/cli@0.1.26 playwright-cli --version
```

The skill's upstream examples include credential inspection and browser-profile deletion. The [Skills.sh audit](https://skills.sh/microsoft/playwright-cli/playwright-cli/security/snyk) flags those examples and third-party page content. Use the skill for isolated MarketPulse sessions with simulated data. The repository's automated coverage runs through its separate `@playwright/test` dependency and `pnpm test:e2e`.

## Engineering cases

| Case                                                                         | Control introduced                                                                                               | Evidence                                                                                                                                                                                              |
| ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| REST replies can race live quotes or arrive after a restart                  | Compare sequence within a stream, cancel incompatible active queries, and reject responses from replaced streams | [Store tests](../apps/web/src/stores/market-store.test.ts) and [REST reconciliation tests](../apps/web/src/app/market-connection.test.ts)                                                             |
| Frequent ticks can re-render unrelated rows                                  | Subscribe each row to its own effective values and preserve unchanged references                                 | [React Profiler regression](../apps/web/src/features/market/stock-row.test.tsx)                                                                                                                       |
| Editing a purchase can make a later sale invalid                             | Replay the candidate ledger before committing it and retain the last valid ledger after rejection                | [Ledger persistence tests](../apps/web/src/features/portfolio/tests/portfolio-store.test.ts) and [exact-value accounting fixtures](../apps/web/src/features/portfolio/tests/portfolio-domain.test.ts) |
| Styling a select field left the expanded system picker visually inconsistent | Theme the native picker where supported and check its open-state alignment and keyboard dismissal                | [Browser regression](../tests/e2e/quality.spec.ts)                                                                                                                                                    |

The milestone entries below describe observed work. The templates in `docs/prompts` are examples for future tasks. The recorded milestones used project-local instructions and a separate review pass. External skills supplement those instructions for future development and verification.

## M0 · Foundation

The prompt was the attached MarketPulse take-home brief. It requested the monorepo foundation, product and architecture planning, shared contract definition, and six repository skills. The user limited the current task to M0 and reserved approval for M1.

Codex inspected the empty Git workspace, used the host skill-creator guidance to write the repository skills, and authored the M0 deliverables. The six repository skills are intended for future milestone development and review. No human or independent agent review is recorded.

The main choices were a single simulated market process, shared Zod contracts, integer-cents prices, stream-scoped quote ordering, and separate REST and live state ownership. The architecture and ADRs describe the alternatives and trade-offs. Human review should focus on whether the simulated exchange clock, chart ranges, and protocol recovery rules suit the assignment, and on the deployment assumptions before public hosting.

### Issues and verification

- pnpm required an explicit build-script allowance for esbuild, which tsx uses to run the TypeScript server entry point. The workspace allows that package's build.
- The first dev smoke check reached an IPv4 loopback address while Vite's default localhost listener resolved differently on this machine. Vite and Fastify now both bind to IPv4 loopback. A follow-up request served the web shell with HTTP 200 and reached Fastify through Vite's proxy. The compiled Fastify process also returned the expected 404 for the smoke route.
- On Node 24.22.3 and pnpm 11.25.0, the frozen install and `pnpm check` passed. Vitest ran three shared contract tests and one React Testing Library smoke test.
- Two Playwright smoke checks passed against the production web bundle using installed Google Chrome with desktop and Pixel 7 viewport profiles. The bundled browser download was stopped after the system Chrome run.
- The host skill validator passed for all six skills.

### M0 limitations

M0 includes no market provider, HTTP market routes, socket server or client, or product views. Protocol recovery and simulation behavior will be verified against their implementations in later milestones. Browser coverage currently exercises the foundation at two viewport profiles.

## M1 · Backend

The follow-up prompt approved M1 and requested the shared contracts, simulated provider, REST API, WebSocket server, tests, and documentation. Codex applied the repository's architecture, websocket-development, testing, and code-review skills. No human or independent agent review is recorded.

Codex implemented a deterministic testable simulation with a two-second tick cadence and retained OHLCV resolutions, then connected the Fastify and ws transports to the same revisions. It chose coarser bootstrap data for older periods after considering minute-level storage for the full history and independent per-range fixtures. Human review should focus on the synthetic price assumptions and same-origin proxy configuration for deployment.

An initial type check caught Fastify's unknown error type and an ambiguous Buffer overload for ws data. The handlers now narrow both values explicitly.

- The frozen install and `pnpm check` passed on Node 24.22.3 with pnpm 11.25.0. Vitest ran 23 tests across five files, covering the shared schemas, React shell, simulator, REST endpoints, and real WebSocket connections.
- `PLAYWRIGHT_USE_SYSTEM_CHROME=1 pnpm test:e2e` passed both production-shell smoke tests on the desktop and Pixel 7 profiles.
- A separate smoke check ran the compiled server behind Vite preview. It verified health and 12 stocks, received a same-origin socket snapshot and live update, matched the update's sequence and close to ALL history, and observed close code 1001 on SIGTERM.

M1 retains market state in memory, rebuilds it on restart, and has no browser market views or reconnect client. Those UI and client workflows remain for M2 and M3.

## UI direction update

The user requested the Pokémon-inspired style from their previous Web3RPG project. Codex inspected the local Persona and Copilot styles, adapted their cream, yellow, cobalt, and navy palette into MarketPulse tokens, and updated the design requirements for Market, Stock Detail, and Watchlist. The shell now previews the market and detail layout with labeled sample data.

`pnpm check` passed with 23 Vitest tests, and both Playwright smoke tests passed in installed Chrome. Desktop and mobile screenshots were captured from the production bundle. Layout and horizontal overflow were checked at 1260, 390, and 320 pixels.

## M2 · Frontend

The follow-up prompt authorized M2 and asked for the design system, responsive shell, stock list, historical chart, and watchlist. Codex applied the architecture, react-development, ui-development, testing, and code-review skills. The visual direction follows the user's earlier Web3RPG request. No human or independent agent review is recorded.

The UI uses validated REST queries and a lazy-loaded chart adapter. The selected range is shareable in the URL. Watchlist state is independent of quote data, with validated symbols persisted in localStorage. The chart's UTC readout supports keyboard inspection alongside pointer use.

Component tests exposed that the ticker and company were announced as one word. The stock link now separates their text. A browser test exposed an unclickable chart retry overlay. The chart is inert while an error or loading state covers it.

- `pnpm check` passed with formatting, lint, strict type checking, 29 Vitest tests, and all production builds.
- `PLAYWRIGHT_USE_SYSTEM_CHROME=1 pnpm test:e2e` passed four tests against the built web and backend. It covered navigation, the chart range selector and keyboard interaction, watchlist persistence, and chart retry on desktop and mobile.
- A separate Chrome run verified the skip link, all six chart ranges, and layouts at 1366, 390, and 320 pixels. Codex captured desktop market, detail, and watchlist screenshots and a mobile detail screenshot.

M2 shows REST snapshots. Streaming quotes, browser WebSocket connection status, reconnect behavior, and incremental chart updates are planned for M3.

## M3 · Live market integration

The user approved M3 and asked for the centralized WebSocket client, subscription lifecycle, reconnect strategy, live Zustand store, incremental charts, and tests. Codex applied the architecture, websocket-development, react-development, ui-development, testing, and code-review skills. No human or independent agent review is recorded.

Codex kept the REST cache separate from normalized live quotes. One socket tracks view interests and makes each connection generation accountable for its own listeners and timers. The store retains a bounded revision journal for chart reconciliation. Compared with replacing the chart series on every tick, the adapter updates the last compatible point and requests REST history when it cannot reconstruct a candle from contiguous ticks. The chart retains authoritative volume from its latest history read.

An initial type check caught use of an array method outside the project's ES2022 type target. The final sort clones the rows before sorting. A React Profiler test verifies that an unrelated row and a row whose displayed quote is unchanged do not commit on a tick.

- `pnpm check` passed with formatting, lint, strict type checking, 42 Vitest tests, and production builds.
- `PLAYWRIGHT_USE_SYSTEM_CHROME=1 pnpm test:e2e` passed six tests against the built frontend and backend. Both browser profiles received real live prices, retained a quote during a forced disconnect, and resumed quote and chart updates on reconnect.
- A separate desktop Chrome run restarted Fastify. The page retained the last quote while disconnected, recognized the new stream, refreshed chart history, and resumed live updates.

## M4 · Quality review

The user authorized the architecture, code quality, performance, accessibility, and UI review and later supplied a screenshot of the sort control. Codex applied the project review, architecture, React, WebSocket, UI, and testing skills. The [review findings](m4-review.md) record the fixes, browser observations, test results, and unverified coverage. The source changes use the existing browser control, store, and socket lifecycle.

## M5 · Submission verification

The user asked Codex to audit the completed project against the attached take-home brief, run all verification commands, verify the production build, and prepare the repository and documentation for submission. Codex used the repository's code-review and testing skills. It traced the original requirements to tests and implementation and documented the user-directed palette change.

The live-price browser test initially compared the entire price element, including the movement arrow. Codex changed that assertion to compare dollar amounts and kept the real WebSocket and reconnect path. An isolated source export passed a frozen install with the local pnpm cache, formatting, lint, strict type checking, 43 Vitest tests, production builds, and 10 Chrome Playwright tests. A separate production-browser smoke run exercised all six chart ranges, three viewport widths, and watchlist reload. The README screenshots came from that build.

No human or independent-agent review is recorded for M5. For human review, the highest-value checks are the reconnect and stream-restart invariants, the simulated-market assumptions, and deployment behavior behind the intended proxy. Cross-browser, native assistive-technology, physical-device, and load verification remain open. See the [submission audit](submission-audit.md) for traceability and scope.

## Portfolio extension

The attached follow-up brief requested personal holdings, an editable transaction ledger, weighted average accounting, live valuation, a six-range historical market-value chart, and tests. Codex reviewed the existing provider, chart adapter, socket and store boundaries and presented the implementation plan before coding. It applied the project architecture, React, UI, testing, and code-review skills. No human or independent-agent review was recorded.

The [portfolio ADR](decisions/0004-local-portfolio-ledger.md) records the fixed-point rounding and ledger replay rules, the local persistence trade-offs, and the limits of the historical chart. The UI reuses the original stock data feeds without new backend services. During browser verification, a newly added test needed to select the stock dropdown by its accessible combobox role rather than its label alone. A populated 320 px layout also exposed overlap between the expanded navigation and the live control. The navigation and control now fit at that width.

`pnpm check` passed with 52 Vitest tests and all production builds. The desktop and mobile Chrome Playwright profiles passed all 14 tests, including transaction edits, deletion, reload, stock-detail navigation and a deterministic live valuation update on one connection. A separate populated browser check exercised all six portfolio history ranges and checked layout and live-control spacing at 1366, 390, and 320 px. Human review should focus on ledger ordering and rounding for unusual transactions, and on the interpretation of chart values when simulated history is unavailable.

## AI configuration follow-up

The user supplied a proposal to separate rules, skills, and workflow after the portfolio and UI work. Codex used the host Skill Creator guidance to retain the original six skill paths, add state-management and financial-accounting skills, and introduce package-local rules. The workflow and examples link to existing code and tests. No independent-agent review or human sign-off was recorded for this change.

For the configuration change, all eight skill folders passed the host metadata validator. Local links and section anchors passed the documentation check. `pnpm check` passed formatting, lint, strict type checking, 52 Vitest tests, and production builds. Browser tests were outside this documentation-only verification.

## Project-level external skill installation

Codex installed four external skills for this repository. A frozen restore in an empty directory reproduced all four skill trees byte for byte. Skills CLI listed them as project-level Codex skills, and its project update check reported all four up to date. The existing `websocket-development`, `state-management`, and `financial-accounting` skills cover the three project-specific areas in the proposal.

`pnpm check` passed formatting, lint, strict type checking, 52 Vitest tests, and production builds. `PLAYWRIGHT_USE_SYSTEM_CHROME=1 pnpm test:e2e` passed all 14 desktop and mobile-profile tests. Playwright CLI 0.1.26 also opened the local Market dashboard in Chrome and captured the page with 12 stocks and a live connection. Chrome reported a 404 for the development favicon request.

## Header and navigation redesign

Codex used frontend-design and visual-qa to build and inspect the shared header on Market, Watchlist, and Portfolio. Playwright captured the rendered pages at 320, 390, 768, and 1440 px in Chrome and checked geometry at additional widths, including both sides of the 704 px breakpoint. The 320 px pass exposed a tight gap between the brand and status and a focus ring that touched the navigation. A smaller brand at narrow widths and an inset focus ring resolved both.

The final checks covered clipping, overlap, page overflow, active routes, keyboard focus, 44 px touch targets, pause and resume, and a forced disconnect and recovery. Desktop hover and active-state visibility in Chrome's forced-colors emulation also passed. `pnpm check` passed with 52 tests and a production build. `PLAYWRIGHT_USE_SYSTEM_CHROME=1 pnpm test:e2e` passed all 16 tests. The visual checks used Chrome with emulated viewports. No independent or human review was recorded.

## Loading and asynchronous feedback

Codex implemented a pre-React startup shell, route-level Suspense and recovery, and section-level skeletons for Market, Stock Detail, charts, Watchlist, Portfolio, holdings, and transaction history. The [browser architecture](architecture.md#loading-and-recovery) describes query states, chart identity, and local form submission. The [protocol](protocol.md#http) documents successful history responses with zero candles. The stock list and lazy portfolio route use representative row counts when the final count is unavailable.

- `pnpm check` passed formatting, lint, strict type checking, 55 Vitest tests, and production builds. New React tests exercised retained market and chart data after refresh failure, retry, and repeated submissions before and during a delayed local save.
- `PLAYWRIGHT_USE_SYSTEM_CHROME=1 pnpm test:e2e` passed 24 tests across the desktop Chrome and emulated Pixel 7 profiles. Playwright held or failed the entry script, a lazy route bundle, and REST requests. It verified retry, empty history, chart replacement across range and stock changes, and price retention through a real WebSocket disconnect and reconnect.
- The stock directory geometry checks covered 320×568, 375×812, 390×844, 430×932, 768×1024, 1024×768, 1440×900, and 1920×1080. The passing checks allow under 5 px of panel movement, under 8 px at the first row's top edge, and under 4 px of row-height change. The chart kept the same plot height and position during a range change. Browser assertions also checked reduced motion, indicator dismissal, and page-level horizontal overflow.
- Codex inspected desktop and mobile Playwright screenshots of startup, lazy routing, Market, Watchlist, Stock Detail, chart loading and errors, Portfolio, and reconnection. The first browser pass exposed stacked desktop range placeholders, a 10.5 px mobile directory shift, and missing whitespace in the pause announcement. These were fixed and rerun. Visual inspection showed that the centered chart retry button extended below the first desktop viewport. The final error state places it near the top of the plot and checks that it is fully in view. A component test also required reacquiring the figure after the chart changed from its pending identity to the loaded dataset. Screenshot files are generated in the ignored `test-results/` directories by the [loading](../tests/e2e/loading.spec.ts) and [live market](../tests/e2e/live-market.spec.ts) specs.
- Codex reviewed the diff for compatible cached data, chart replacement, recovery paths, and accessible feedback. No independent or human review took place. Browser coverage used desktop Chrome and mobile emulation. Physical devices and native screen readers remain unverified.

## Branded startup splash

Codex replaced the pre-React message with a full-screen splash using the MP mark, the existing cream, navy, and yellow palette, and an inline SVG chart that draws once. Critical styles are inline. The entry module loads the dashboard stylesheet asynchronously, and the first React shell commit starts the 180 ms fade. The splash announces slow startup after four seconds and offers a reload after a 20-second timeout or an initialization failure. Reduced motion disables the chart animation and fade.

- `pnpm check` passed formatting, lint, strict type checking, 55 Vitest tests, and production builds.
- `PLAYWRIGHT_USE_SYSTEM_CHROME=1 pnpm test:e2e` passed 34 tests across desktop Chrome and the emulated Pixel 7 profile. The startup tests held the entry script and stylesheet independently, refreshed with the entry held again, and checked that the dashboard became usable while the market request and socket handshake remained pending. An aborted entry, a forced React render failure, and a timeout each recovered via the reload action. Ordinary navigation, including a held lazy route, never showed the splash.
- Visual QA checked centering and overflow at 320×568, 375×812, 390×844, 430×932, 768×1024, 1024×768, 1440×900, and 1920×1080. Codex inspected `startup-splash.png`, `startup-shell.png`, and `startup-failure.png` in the desktop and mobile Playwright output directories. The browser confirmed the cream background before and after the handoff, a single overlay, reduced motion, no focus movement on success, and keyboard focus on the reload control when tabbing in the failure state. The [startup spec](../tests/e2e/startup.spec.ts) regenerates the screenshots under `test-results/`.
- The first browser pass caught an initialization test that injected a modified entry response which was reused on navigation. The final test forces a first-render failure without changing the served bundle. Reload now uses the browser's reload action. The screenshot review also caught the chart continuing to draw briefly on an immediate failure. The final failure screenshots show a static chart.
- A second Vite dev launch was blocked by the already-running instance. An isolated Playwright session against that instance held the development stylesheet and verified the same splash-to-shell handoff. Codex reviewed the diff. Other browser engines, physical devices, and native screen readers remain unverified. No human or independent review took place.

## Configurable loading simulation

Codex implemented browser-side simulation for REST, socket dialing, the first Portfolio visit, and local transaction writes. The splash minimum is configured independently and ends at the shell handoff. The browser tests use the midpoint setting for repeatable timing. Rapid navigation cancels pending stock requests and portfolio initialization, superseded chart selections never reach the API, and leaving the transaction editor during a simulated save leaves the ledger unchanged.

- `VITE_LOADING_MODE=normal VITE_MIN_SPLASH_MS= pnpm check` passed formatting, lint, type checking, 58 Vitest tests, and production builds.
- `VITE_LOADING_MODE=normal VITE_MIN_SPLASH_MS= PLAYWRIGHT_USE_SYSTEM_CHROME=1 pnpm test:e2e --workers=2` passed 36 tests across the desktop and emulated Pixel 7 profiles. The two simulation-only cases skipped in normal mode. The existing tests covered splash and stock directory geometry from 320×568 through 1920×1080.
- The [loading-mode spec](../tests/e2e/loading-modes.spec.ts) passed on both profiles in `demo` and `slow` using `VITE_LOADING_FIXED=1 VITE_MIN_SPLASH_MS= PLAYWRIGHT_USE_SYSTEM_CHROME=1 pnpm test:e2e loading-modes.spec.ts`. The demo run used two workers. The first slow run exhausted disk space while saving screenshots. The serial rerun passed after cleanup of generated temporary dependencies.
- Codex visually inspected the 1280×720 desktop and 412×839 mobile screenshots for the startup splash, stock list and initial connection, reconnect, stock detail, chart history, Portfolio route, and transaction submission. The browser checked page-level overflow at capture time. No blocking visual defects were found in these states. Full-resolution captures are under `test-results/loading-demo/` and `test-results/loading-slow/`.
- Codex reviewed the source changes. No independent or human review took place. Browser verification used Chrome and emulated mobile. Physical devices and native screen readers remain unverified.

## Simulated trading account

The user requested starter holdings, an opening cash balance, and simulated buys and sells. Codex reused the browser-local ledger, shared quote selector, and app-owned socket. The [account ADR](decisions/0005-simulated-trading-account.md) records the defaults, legacy data handling, and fill rules.

- Vitest exercises a funded account reload, exact full-balance spending, fractional sales, rejected overspending and overselling, legacy ledger reads, and a storage write failure. A React fixture now starts with an explicit empty legacy ledger so its one mocked REST reply reaches the stock-list request while testing the external trade editor.
- Playwright uses controlled stock quotes to verify the fill prices, available cash, holdings, and order rejection. The existing external trade workflow still covers historical edits, deletion, and reload. A separate funded-account case checks all starter symbols, the opening balance, the mobile picker, and layout from 320×568 to 1920×1080. The first screenshot review showed the three trade fields fit on small phones, while the eight single-column metric cards pushed the ticket down the page. The account now uses two columns on phones and four on wider screens.
- `VITE_LOADING_MODE=demo VITE_LOADING_FIXED=1 VITE_MIN_SPLASH_MS= PLAYWRIGHT_USE_SYSTEM_CHROME=1 pnpm test:e2e loading-modes.spec.ts --workers=2 --output=test-results/simulated-trades-demo` passed two browser tests. Demo mode skipped the two normal-mode splash cases. The tests verified pending feedback, cancellation on navigation, and one fill after duplicate submissions.
- `VITE_LOADING_MODE=normal VITE_MIN_SPLASH_MS= pnpm check` passed formatting, lint, strict type checking, 60 Vitest tests, and production builds. `VITE_LOADING_MODE=normal VITE_MIN_SPLASH_MS= PLAYWRIGHT_USE_SYSTEM_CHROME=1 pnpm test:e2e --workers=2 --output=test-results/simulated-account` passed 38 tests with two demo-only cases skipped. The first expanded-picker test refocused the select on each keypress. Using page keyboard input kept focus inside the picker, and the rerun verified keyboard selection, touch opening, Escape dismissal, and a minimum 44 px option height.
- Codex reviewed the diff and browser renders. Chrome device emulation was used for mobile. Physical devices and native screen readers remain unverified. No independent-agent or human review took place.

## Stock-level trade links

Codex added Buy and Sell links to Market, Watchlist, stock detail, and Holdings. Each link opens a Portfolio draft with a validated symbol and side. Keyboard focus moves to the form heading, and submission uses the existing quote and ledger rules. The browser regression covers the four entry points, a buy and sell that update holdings, touch targets at 320 px, and reloading a prefilled draft.

The first browser pass exposed two layout issues. Trade placeholders used the whole row width and stacked during loading. Explicit placeholder widths now match the controls. An unusually wide quote could also squeeze a Buy or Sell control past the stock cell edge at 320 px. The stock cell now reserves space for at least one control per line.

`VITE_LOADING_MODE=normal VITE_MIN_SPLASH_MS= pnpm check` passed formatting, lint, strict type checks, 60 Vitest tests, and production builds after concurrent working-tree edits became buildable. The integrated browser runner met an existing Vite preview lock. On an isolated export of the trade changes, the normal-mode browser suite passed 40 desktop and mobile Chrome tests with two demo-mode cases skipped. Codex reviewed the code and Chrome renders. Mobile verification used emulation. No human review took place.

## Virtualized stock directory

The user asked for enough simulated stocks to make the virtual list demonstrable. Codex expanded the universe from 12 to 72 stocks and added a scroll window, sticky headers, and an on-screen count of mounted stock rows. Search and sort operate on all results. The table keeps a focused row mounted during scrolling. Small results use the intrinsic table layout so wide quotes fit.

- `VITE_LOADING_MODE=normal VITE_MIN_SPLASH_MS= pnpm check` passed formatting, lint, strict type checking, 60 Vitest tests, and production builds. One earlier run ran out of space while writing pnpm task metadata. Clearing stale public npm registry metadata from the pnpm cache let verification proceed.
- `VITE_LOADING_MODE=normal VITE_MIN_SPLASH_MS= PLAYWRIGHT_USE_SYSTEM_CHROME=1 pnpm test:e2e --config=node_modules/.cache-marketpulse-virtual/playwright.config.mjs --workers=2 --output=test-results/virtual-directory-final --reporter=line` passed 42 tests with two demo-only skips. The temporary config used ports 4187 and 4317 because the normal API test port was in use. The new Market test checks mounting, last-row reachability, full-list search, sticky headers, focus retention, and scroll extent at desktop and 320 px widths. The demo run of `loading-modes.spec.ts` passed both profiles with two normal-mode skips using `VITE_LOADING_MODE=demo VITE_LOADING_FIXED=1 VITE_MIN_SPLASH_MS=`.
- Playwright CLI 0.1.26 inspected eight widths from 320 to 1920 px. The first pass exposed wrapping trade actions that made the 320 px rows taller than their spacers, and a separate wide-quote fixture exposed clipping in filtered results. The rerun confirmed consistent row heights and no horizontal overflow after increasing the narrow row height and preserving intrinsic layout for short results. Desktop rendering mounted 11 rows at the top and 14 after a wheel gesture. An emulated touch gesture scrolled 890 px and left 10 rows mounted at 320 px. Screenshots are under `test-results/virtual-directory-desktop.png` and `test-results/virtual-directory-mobile.png`.
- Codex reviewed the diff and browser captures. No independent-agent or human review took place. Physical devices, native screen readers, and other browser engines were outside verification.

## In-place share quantity selection

The user asked for a visible share quantity when using stock-level Buy and Sell actions. The new dialog offers 1, 5, and 10 shares and accepts custom fractional quantities. The route owns the dialog so scrolling the virtual stock directory cannot discard an open order. Portfolio and the dialog use the same simulated quote and ledger submission logic.

- `VITE_LOADING_MODE=normal VITE_MIN_SPLASH_MS= pnpm check` passed formatting, lint, strict type checking, 60 Vitest tests, and production builds.
- `VITE_LOADING_MODE=normal VITE_MIN_SPLASH_MS= PLAYWRIGHT_USE_SYSTEM_CHROME=1 pnpm test:e2e --workers=1 --output=test-results/share-quantity` passed 42 browser tests. Two demo-mode cases were skipped in normal mode. The dialog test selects 5 shares while the quote is pending, retries a failed quote without losing the quantity, buys those shares, sells 2.5 shares, and verifies the persisted holding after reload. It also checks the four entry surfaces, Escape dismissal, focus return, and dialog bounds from 320×568 through 1920×1080.
- Codex inspected desktop and emulated phone captures. The initial phone capture showed the presets wrapping onto a second row at 320 px. The final presets use tighter horizontal padding while preserving the shared 44 px minimum control height. A focused rerun of `pnpm test:e2e portfolio.spec.ts -g 'chooses share quantities' --workers=1 --output=test-results/share-quantity-final` passed on both Chrome profiles. No independent-agent or human review took place.

## Portfolio trade button alignment

Buy and Sell wrapped below company names at 320 px (P2). A dedicated Trade column beside Shares keeps both buttons together. The loading table uses the same column order.

- `pnpm --filter @marketpulse/web typecheck` and targeted Prettier checks passed.
- An isolated Playwright Chrome session checked the seeded holdings at 320, 375, 390, 430, 768, 1024, 1440 and 1920 px. Both controls fit side by side without page overflow. Keyboard and touch opened the dialogs at 320 and 1440 px, and Escape closed them. Delayed API responses exercised the loading transition. Additional financial columns still scroll horizontally on phones. No independent review took place.

## Virtualized transaction history

The user requested virtual scrolling for Portfolio's Transaction history. Codex reused the stock directory's row-window calculation and spacer rendering in a shared table component. Histories with more than eight entries use a bounded scroll area, a sticky header, and stable row indices. The latest transactions remain first, and focused row actions stay mounted during scrolling.

- `VITE_LOADING_MODE=normal VITE_MIN_SPLASH_MS= pnpm check` passed formatting, lint, strict type checks, 60 Vitest tests, and production builds.
- `VITE_LOADING_MODE=normal VITE_MIN_SPLASH_MS= PLAYWRIGHT_USE_SYSTEM_CHROME=1 pnpm test:e2e --workers=2 --output=test-results/transaction-window --reporter=line` passed 44 browser tests, with two demo-mode tests skipped. The history regression seeds 100 transactions, verifies bounded mounting and newest-first order, scrolls to the oldest row, checks sticky headers and focus retention, and deletes that transaction. Geometry checks span eight desktop and mobile viewport sizes from 320×568 to 1920×1080.
- Codex inspected desktop and emulated 320 px mobile captures. The first desktop capture showed excessive space in the final column. Adjusting column proportions improved the distribution while keeping the mobile table horizontally scrollable. The focused rerun `VITE_LOADING_MODE=normal VITE_MIN_SPLASH_MS= PLAYWRIGHT_USE_SYSTEM_CHROME=1 pnpm test:e2e portfolio.spec.ts -g 'windows transaction history' --workers=2 --output=test-results/transaction-window-final --reporter=line` passed both profiles. Those captures are in the ignored test-results directory. Codex performed the code and visual review. Physical devices, native screen readers, and independent or human review were outside verification.

## Market and Watchlist trade placement

The screenshot clarified that the action pair interrupted the Stock and Price columns (P2). The shared table now places Trade after Change. At 528 px and below, actions occupy a second line.

- `pnpm --filter @marketpulse/web typecheck` and targeted `pnpm exec prettier --check` passed.
- An isolated Playwright Chrome run confirmed no table overflow at widths 320, 375, 390, 430, 528, 529, 673, 768, 1024, 1440 and 1920 px. Row heights matched the virtual scroll settings. At 320 and 1440 px the last row rendered after scrolling, keyboard Buy and touch Sell opened dialogs, and Escape dismissed them. Delayed API responses exercised skeletons at 320 and 1024 px. The first Watchlist capture raced navigation. Waiting for the Watchlist heading before capturing resolved it. Search, starring and the saved row were verified. No independent review took place.

## Production deployment preparation

Codex added a Vercel static SPA configuration and a Render free Node web service Blueprint. Both build commands run from the workspace root and compile the shared dependency before the selected app. The frontend resolves its REST and WebSocket endpoints from Vite environment variables, derives WSS from HTTPS, and validates hosted URLs. The backend honors PORT, shares an exact browser-origin allowlist between REST CORS and socket upgrades, and uses the existing readiness endpoint as its health check. See [ADR 0006](decisions/0006-split-hosted-deployment.md).

- With Node 26.13.0 and pnpm 11.25.0, `pnpm check` passed formatting, lint, strict type checking, 78 Vitest tests, and production builds. Added tests cover allowed and disallowed REST and preflight origins, real socket upgrades, origin configuration, and endpoint resolution on HTTP and HTTPS pages.
- An isolated clean source copy passed the exact frozen install and filtered build commands in both deployment manifests. A Vercel-mode build with an insecure API URL failed as expected. The Render configuration validated against its published JSON Schema. The Vercel configuration also passed instance validation against its published schema, whose own metadata check reports an unrelated schema definition issue under `services.additionalProperties`.
- A local HTTPS reverse-proxy smoke test exercised the compiled backend with NODE_ENV=production, a platform PORT conflicting with the local API port setting, and a separate HTTPS frontend origin. Headless installed Chrome loaded the built SPA over HTTPS, received cross-origin REST data and actual WSS snapshots and price ticks, refreshed a stock detail route, and directly opened Portfolio. This simulated edge TLS termination and SPA fallback locally. Both filtered builds and the HTTPS/WSS smoke test also passed with Node 24.24.0, including the Render install with NODE_ENV=production and dev dependencies explicitly enabled.
- `PLAYWRIGHT_USE_SYSTEM_CHROME=1 pnpm test:e2e --workers=2 --reporter=line` passed 42 browser tests, skipped two demo-only cases, and failed the unusually wide quote layout check on both profiles at 320 px. An isolated clean export of baseline commit `4d820d8` reproduced the two failures with the focused quality spec. The visual issue predated the deployment changes and was subsequently resolved in the [wide quote mobile layout](#wide-quote-mobile-layout) follow-up.
- Codex performed the review. Neither hosted service was provisioned or deployed. Platform-specific build execution and public service availability remain unverified.

## Wide quote mobile layout

The two existing failures of the 320 px unusually wide quote regression were reproduced on the desktop Chrome and emulated Pixel 7 profiles. This was a P1 layout defect on the shared Market/Watchlist table. A real browser inspection with the exact fixture showed that the three-column phone grid assigned 96 px to Price and 76 px to Change. The price string, including the reserved movement indicator, measured approximately 113 px. The percentage measured approximately 123 px. The fixed tracks and non-wrapping financial text caused overlap and clipping, even though the page itself had no horizontal overflow.

At widths up to 528 px, the table now uses a full-width stock label, two equal financial columns, and a lower action row. At 320 px each quote column measures 141 px, accommodating the original fixture's $1,234,567.89 and +122,234,344.55%. The sticky header matches the new grid, and virtualized rows and their spacers use the same 132 px height. The regression retains its original geometry assertions and adds checks for the full percentage and horizontal overflow within the table scroll area.

- Codex inspected Chrome captures and geometry at 320×568, 375×812, 390×844, 430×932, 768×1024, 1024×768, 1440×900 and 1920×1080. The extreme single-row fixture had no cell overflow at these sizes. The normal 72-stock list had no page or table horizontal overflow, and measured scroll extent matched the header plus 72 row heights at every size. The 528/529 px transition was also checked. Chrome rendered complete values, the stock name, trade buttons, and watch button on the 320 px fixture. The narrow Watchlist was inspected after starring AAPL by touch, opening its Buy dialog by keyboard and dismissing it with Escape, with focus returned to Buy.
- Before and after screenshots and responsive captures are in the ignored `test-results/visual-qa-wide-quotes/` directory. The automated browser suite also exercises skeleton alignment, sticky headers, live updates, scrolling to the last row, and focus retention.
- `pnpm check` passed formatting, lint, type checks, 78 Vitest tests and production builds. `VITE_LOADING_MODE=demo VITE_LOADING_FIXED=1 VITE_MIN_SPLASH_MS= PLAYWRIGHT_USE_SYSTEM_CHROME=1 pnpm test:e2e loading-modes.spec.ts --workers=2 --output=test-results/wide-quotes-demo --reporter=line` passed the two demo cases with the two normal-only cases skipped.
- The final `PLAYWRIGHT_USE_SYSTEM_CHROME=1 pnpm test:e2e --workers=2 --reporter=line` run, including the strengthened regression, passed 44 tests with two demo-only skips and zero failures. Codex reviewed the focused CSS/test diff and screenshots. Physical devices, native screen readers, other browser engines and independent or human review remain unverified.

## Final documentation and repository audit

Codex consolidated final verification in the README, retained the responsive layout case study and its before/after captures, and refreshed the desktop market screenshot to match the current trade column. Historical milestone reviews retain their original results and link to current documentation. The architecture and requirements now reflect Portfolio, virtualized history, and the narrow quote grid. A local link check covered 20 project documentation files and found no broken local paths or heading anchors after correcting the protocol anchor.

- A Gitleaks 8.30.1 scan with redaction reported zero findings across all 36 commits present before this audit and in the tracked HEAD source export. The tracked and historical filenames were also checked for environment files, private key files, dependency directories, build output, browser session state, and test reports. The only tracked environment file was the example, and no unwanted generated artifacts were identified. The deployment and browser CLI temporary directories are now ignored. Repository screenshots and third-party skill snapshots are intentional submission assets. Secret scan results cover the scanner's configured detection rules. [Gitleaks](https://github.com/gitleaks/gitleaks)
- The release rerun on Node 26.13.0 and pnpm 11.25.0 passed `pnpm check` with 78 Vitest tests in 17 files and all production builds. `VITE_LOADING_MODE=normal VITE_MIN_SPLASH_MS= PLAYWRIGHT_USE_SYSTEM_CHROME=1 pnpm test:e2e --workers=2 --output=test-results/final-release-normal --reporter=line` passed 44 cases with two demo-only skips. `VITE_LOADING_MODE=demo VITE_LOADING_FIXED=1 VITE_MIN_SPLASH_MS= PLAYWRIGHT_USE_SYSTEM_CHROME=1 pnpm test:e2e loading-modes.spec.ts --workers=2 --output=test-results/final-release-demo --reporter=line` passed the two demo cases with two normal-only skips. No application code changed during the documentation update. Codex performed the documentation review. Cloud deployments and other browser engines were outside the release rerun.
