# Product requirements

MarketPulse helps a user scan a simulated US equity market, inspect individual stocks, and keep a personal watchlist. It runs locally without accounts or market data credentials. Quotes and history are synthetic, denominated in USD, and labeled as simulated on each market view.

| Area          | Acceptance criteria                                                                                                                                                                                                               |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Market        | Browse a recognizable stock universe. Search by ticker or company name, sort by symbol, name, price, or percentage change, and open the selected detail page. Real socket ticks update prices with a subtle direction cue.        |
| Stock detail  | Show current price, signed price and percent change, exchange, and sector. An interactive historical chart supports 1D, 1W, 1M, 3M, 1Y, and ALL. Apply live updates to compatible buckets and recover missing history after gaps. |
| Watchlist     | Star or unstar stocks from the list, detail, and watchlist. All views agree and favorites survive a refresh in the same browser. Show a useful empty state.                                                                       |
| Resilience    | Show loading, empty, and recoverable error states. Expose connection status and keep the last known quote with an appropriate status during a temporary outage. Resume subscriptions automatically.                               |
| Accessibility | Support keyboard navigation, focus cues, accessible control names, range state, and sort direction. Use signs, text, or icons alongside green and red. Respect reduced motion.                                                    |

## Layout and design

Use a restrained navy palette, legible system typography, tabular prices, thin separators, and a prominent simulated-feed status. Put Market and Watchlist in a compact desktop navigation rail with a scan-friendly stock table. On phones use compact top navigation and keep the ticker, price, change, and star usable without horizontal scrolling. In detail views give the chart priority and place metadata below it. Use consistent surface, spacing, radius, shadow, and semantic color tokens. Provide a text summary alongside the chart. Check focus indicators, contrast, small-screen range controls, and touch targets during M4.

## Scope assumptions

- Use a fixed initial universe of roughly a dozen recognizable US equities. Exact symbols and starting prices are M1 fixture choices.
- The exchange clock runs continuously in UTC for the simulation. The daily comparison price is the previous UTC day's simulated close.
- ALL is a bounded two-year window. Exact retention and pacing can be revisited if a real provider is adopted.
- Watchlists are browser-local. Accounts, trading, alerts, and cross-device sync are outside the project.
