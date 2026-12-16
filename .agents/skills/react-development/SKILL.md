---
name: react-development
description: Implement MarketPulse routes, query hooks, Zustand stores, stock rows, or the chart lifecycle.
---

# React development

- Include symbol and range in history query keys and forward the query abort signal to fetch.
- Subscribe a row to its own live quote and watchlist membership. Keep broad quote selectors in the list controller only when live sorting needs them. Preserve row keys across sort changes.
- Resolve quote precedence using the protocol's stream rules. A delayed HTTP response must never replace a newer streaming quote.
- Keep the imperative chart alive across quote updates. Refit after a new range dataset, preserve zoom on live updates, and dispose the chart and its listeners on unmount.
