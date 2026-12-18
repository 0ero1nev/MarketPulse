# Development plan

This document records the original milestone plan. Later portfolio, loading, deployment, and responsive layout work is documented in the [AI workflow log](ai-workflow.md).

Each milestone ends with review, documentation, verification, and a separate approval before the next milestone starts.

| Milestone           | Work and exit criteria                                                                                                                                                                                         |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M0 · Foundation     | Define product, protocol, architecture, and AI workflow. Initialize strict TS workspaces, dependencies, verification, an app bootstrap, and schema/browser smoke coverage.                                     |
| M1 · Backend        | Implement the provider and deterministic OHLCV fixtures. Expose validated HTTP routes and implement ws subscription handling. Verify seeded output, candle/tick consistency, real subscriptions, and shutdown. |
| M2 · Frontend       | Add routes, query hooks, market table, stock detail, history chart, and watchlist. Cover search/sort, persistence, range selection, and loading and failure states.                                            |
| M3 · Real time      | Connect the centralized socket client to Zustand, merge REST and live quotes, and reconcile the chart. Verify reconnect, resubscribe, stale messages, races, and incremental updates with controlled timing.   |
| M4 · UI and quality | Refine responsive and accessible interactions. Expand component and integration coverage. Review render frequency, snapshots, timers, and failure handling.                                                    |
| M5 · Delivery       | Run all checks and Playwright journeys, verify desktop and phone layouts, complete deployment documentation, and document remaining limitations.                                                               |

## M1 implementation sequence

1. Define the provider interface and stock fixtures. Use seeded random input and an injected UTC clock, and define bounds, cadence, retained buckets, and restart behavior.
2. Bootstrap history into the opening quote, advance quote and candle state atomically, and verify exact OHLCV and quote consistency at candle and UTC day boundaries.
3. Register the four Fastify endpoints, map validation and readiness errors, and exercise positive and negative cases with Fastify injection.
4. Attach ws to the existing listener. Implement validated subscriptions, snapshots, filtered batches, heartbeat and payload limits, and orderly shutdown. Exercise them with real sockets and deterministic provider ticks.
5. Run the M0 checks plus the new provider and transport tests. Review README and protocol against actual behavior and stop for M2 approval.

## Verification coverage by layer

- M0 covers wire schemas, the React shell, and the production bundle at desktop and mobile viewport sizes.
- M1 covers seeded simulation, exact OHLCV aggregation, UTC rollover, HTTP validation and readiness, live subscription filtering, reconnect and resubscribe, heartbeat, and shutdown.
- M2 covers list rendering, search and sorting, watchlist persistence, loading and retry states, and cancellation when switching chart ranges. Playwright runs market, detail, and watchlist journeys against the built backend in desktop and mobile Chrome profiles.
- M3 covers client heartbeat and reconnect timing, subscription restoration, REST and socket ordering, per-row render isolation, and chart reconciliation. Playwright exercises live quotes and a real reconnect on desktop and mobile.
- M4 adds checks for keyboard focus, chart touch targets, frozen sort order, pause and resume, and recovery of failed REST requests. See the [M4 review](m4-review.md).
- M5 completed the [submission audit](submission-audit.md), exercised the production build on desktop and mobile Chrome, and recorded limitations in the README.

## Portfolio extension after M5

1. Add a framework-independent fixed-point ledger, chronological validation, and local persistence.
2. Derive current metrics from existing market snapshots and socket subscriptions. Replay historical ownership against cached OHLCV closes.
3. Add the Portfolio route, responsive summary and tables, allocation, range controls, and transaction editing.
4. Verify accounting, persistence, real backend navigation and history, and live valuation through a controlled WebSocket batch. Document the method and scope in the [portfolio ADR](decisions/0004-local-portfolio-ledger.md).
