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

Use the cream, yellow, and cobalt palette from Web3RPG's Persona and Copilot screens. The retro handheld RPG style comes from navy outlines, solid offset shadows, compact rectangular controls, and monospace labels. Use original MarketPulse branding.

| Element    | Treatment                                                                                                                                                                                                                   |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Surfaces   | Cream canvas, paper panels, deep navy text and outlines, pale blue section headers.                                                                                                                                         |
| Navigation | Yellow top bar with Market and Watchlist, a visible simulated-data label, and connection status when the live client is active. Collapse to a compact layout on phones.                                                     |
| Market     | Scan-friendly rows with ticker, company, price, signed change, and a keyboard-accessible watchlist star. Keep price and change visible at small widths.                                                                     |
| Detail     | Present the quote and chart in a framed panel with timestamp and price labels. Range selectors use the same rectangular controls as navigation. Provide a chart summary and keep the metadata close to the chart.           |
| Watchlist  | Use the same row rhythm and frame as Market. Use the filled star and its accessible pressed state to show saved stocks.                                                                                                     |
| States     | Reserve yellow for selection and primary actions. Use dark green and red plus signs for price direction. Give loading, empty, offline, and error states the same panel treatment. Support visible focus and reduced motion. |

Market, stock detail, and watchlist share the theme. Each view starts with REST data and displays live quote revisions through the shared connection. During reconnects the last known prices remain visible.

## Scope assumptions

- Use 72 recognizable US equity fixtures with simulated starting prices. The stock directory keeps a fixed header while rendering the rows near the scroll viewport.
- The exchange clock runs continuously in UTC for the simulation. The daily comparison price is the previous UTC day's simulated close.
- ALL is a bounded two-year window. Exact retention and pacing can be revisited if a real provider is adopted.
- Watchlists and the simulated trading account are browser-local. Authentication, broker integration, alerts, and cross-device sync are outside the project.

## Portfolio extension

Open a browser-local simulated trading account with $10,000 in cash and starter shares. Buy or sell at the displayed simulated quote while the feed is live. Reject purchases that exceed available cash and sales that exceed the position. Show cash and account value alongside holdings, and retain filled orders and previous external trade records across reloads. The portfolio shows market value, basis, unrealized P&L and return, realized P&L, daily UTC P&L, allocation, and sortable holdings linked to stock detail. Reuse the shared simulated live quote feed. Validate every edit against the full ledger so subsequent sales remain possible. Show completed historical market values for the six chart ranges with a separate net-trades readout. See the [portfolio accounting decision](decisions/0004-local-portfolio-ledger.md) for the calculation rules and limits.
