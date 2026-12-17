# Web application rules

Follow the [root rules](../../AGENTS.md) and the [browser state model](../../docs/architecture.md#browser-state).

- Keep app composition in `src/app`, routes in `src/pages`, and feature-specific code and tests in `src/features`. Use the existing REST client, market socket, and chart adapter as the integration points.
- Keep socket ownership at the app boundary. Views register symbol interests. Select effective quotes through the shared selector in `src/stores/market-store.ts`, with a narrow subscription for each quote consumer.
- Key history requests by symbol and range and pass through the abort signal. Dispose chart instances and listeners on unmount. For compatible streaming ticks, update the latest chart point in place.
- Keep accounting in `src/features/portfolio/domain`. Replay the complete candidate ledger before accepting changes. Build historical values from holdings at each bucket close and surface missing marks. Use the [portfolio ADR](../../docs/decisions/0004-local-portfolio-ledger.md) for rounding and scope.
- Use the root design rules and tokens in `src/styles.css`. When a shared control changes, verify its other consumers and its active or expanded state in a browser.
