# Development plan

Each milestone ends with review, documentation, verification, and a separate approval before the next milestone starts.

| Milestone           | Work and exit criteria                                                                                                                                                                                         |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M0 · Foundation     | Define product, protocol, architecture, and AI workflow. Initialize strict TS workspaces, dependencies, verification, an app bootstrap, and schema/browser smoke coverage.                                     |
| M1 · Backend        | Implement the provider and deterministic OHLCV fixtures. Expose validated HTTP routes and implement ws subscription handling. Verify seeded output, candle/tick consistency, real subscriptions, and shutdown. |
| M2 · Frontend       | Add routes, query hooks, market table, stock detail, history chart, and watchlist. Cover search/sort, persistence, range selection, and loading and failure states.                                            |
| M3 · Real time      | Connect the centralized socket client to Zustand, merge REST and live quotes, and reconcile the chart. Verify reconnect, resubscribe, stale messages, races, and incremental updates with controlled timing.   |
| M4 · UI and quality | Refine responsive and accessible interactions. Expand component and integration coverage. Review render frequency, snapshots, timers, and failure handling.                                                    |
| M5 · Delivery       | Run all checks and Playwright journeys, verify desktop and phone layouts, complete deployment documentation, and document remaining limitations.                                                               |

## Proposed M1 sequence

1. Define the provider interface and stock fixtures. Use seeded random input and an injected UTC clock, and define bounds, cadence, retained buckets, and restart behavior.
2. Bootstrap history into the opening quote, advance quote and candle state atomically, and verify exact OHLCV and quote consistency at candle and UTC day boundaries.
3. Register the four Fastify endpoints, map validation and readiness errors, and exercise positive and negative cases with Fastify injection.
4. Attach ws to the existing listener. Implement validated subscriptions, snapshots, filtered batches, heartbeat and payload limits, and orderly shutdown. Exercise them with real sockets and deterministic provider ticks.
5. Run the M0 checks plus the new provider and transport tests. Review README and protocol against actual behavior and stop for M2 approval.

## Verification coverage by layer

- Unit tests cover simulation determinism, history, wire schemas, reconnect delay and subscription bookkeeping, ordering, market state, and watchlist persistence.
- React Testing Library covers list rendering and live updates, watchlist actions, loading and errors, and range selection.
- Integration tests cover REST contracts, socket subscription and reconnect, and REST/live consistency using the same provider.
- Playwright covers market navigation, chart ranges, favorites across reload, and visible live updates. The M0 smoke tests cover the production bootstrap only.
