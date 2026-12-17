---
name: state-management
description: Design or review MarketPulse state ownership, TanStack Query caching, Zustand selectors, persistence, and rendering under live updates.
---

# State management

- Identify who writes the value before changing its shape. Keep request-backed state in Query. Use the market store for accepted live quotes and connection state, preference stores for local data, and component state for in-progress interaction.
- Trace the effective quote through `apps/web/src/stores/market-store.ts`. Test both orders of REST and socket arrival, equal or older revisions, and a new stream with lower sequence numbers. Verify that a stream change invalidates incompatible REST data.
- Inspect the actual selector used by the affected consumer. Preserve references for unchanged symbols and subscribe to a symbol or scalar where possible. Keep live numeric ordering at the list boundary and derive portfolio values from the ledger and accepted quotes.
- When changing storage, test read, reload, invalid data, and write failure. Persist only the source preference or transaction fields. A saved value must remain usable across the change or have an explicit compatibility path.
- For a performance claim, exercise a one-symbol update and check unrelated or unchanged consumers with the React Profiler test. Keep memoization tied to a demonstrated render boundary.
