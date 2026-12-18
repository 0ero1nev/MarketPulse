# ADR 0005 · Browser-local simulated trading account

## Context

The simulated stock feed powered portfolio valuations, but a fresh portfolio required manual entry before it showed any holdings. A practice account needs an opening balance and inventory, and a way to place immediate simulated buys and sells.

## Decision

- Provide $10,000 in simulated cash. On first use, save an opening ledger with 10 AAPL, 5 MSFT, and 15 NVDA shares at fixed example costs of $237.50, $426.80, and $134.90 per share. The starter positions are timestamped one day before initialization so the chart can mark them from its first visible window.
- Reuse the local transaction ledger. Existing saved ledgers retain their recorded positions and start with the same simulated cash. External trades and opening positions affect holdings and cost basis. Only simulated fills debit or credit cash. Read the legacy transaction format as external records.
- Show the effective quote for the selected stock using the shared REST and WebSocket quote selector. Lock the displayed price at submission. Require a live connection and the same stream when the local fill is committed. Cancel pending writes when the order form unmounts.
- Replay the full candidate ledger before publishing or persisting changes. Reject an overspend or oversell, including a historical edit that invalidates a later sale. Starter and filled trades are fixed entries. Cash uses the same fixed-point unit as trade values. Account value is cash plus current marked stock value and is unavailable when a holding lacks a mark.
- Keep the chart on historical holdings market value and preserve the portfolio's existing basis, realized P&L, and daily P&L calculations.

## Trade-offs

Deterministic starter positions and cost bases allow the account to load before quotes arrive. Simulated orders use immediate fills at the displayed price with no order book, commissions, or margin. Computing cash from fills keeps it consistent with the persisted ledger on reload. The existing origin-local storage model has no cross-tab write coordination. When browser storage fails, the account shows a warning and accepts session-only changes.
