# ADR 0004 · Local portfolio ledger and historical valuation

The accounting and historical valuation decisions remain in effect. [ADR 0005](0005-simulated-trading-account.md) extends this design with simulated cash, starter positions, and local order execution.

## Context

MarketPulse needs editable personal holdings and P&L using a simulated feed. The stock market already exposes versioned snapshots, a shared socket client, and historical OHLCV data. The portfolio needs deterministic results when transactions are added, changed, or removed.

## Decision

- Store the ordered transaction ledger in browser localStorage under `marketpulse.portfolio.v1`. Zustand owns ledger writes. Replay the entire candidate ledger before saving so a historical edit or deletion that would create an oversell leaves the working ledger intact.
- Accept positive decimal quantities and execution prices with up to six fractional digits. Represent them as microshares and microdollars with BigInt. Store basis and proceeds in integer units of one trillionth of a dollar. Sort by execution time and preserve persisted insertion order for equal times. On a partial sell, remove the sold fraction of remaining basis and round to the nearest internal unit, with midpoint ties away from zero. A full close removes all remaining basis. A reopened position begins a fresh basis. Round money to cents and percentage results to two decimals for presentation. Convert chart coordinates to numbers after accounting is complete.
- Derive current market value and unrealized P&L from compatible snapshots and revisions selected through the existing market store. Live views register interest for open holdings and symbols sold during the current UTC day. The server and socket protocol require no portfolio-specific messages. TanStack Query owns the existing history cache. Zustand does not store derived valuations.
- Daily P&L is current marked holdings minus opening holdings marked at previous UTC closes, minus today's buy costs plus today's sell proceeds. This includes intraday trading gains or losses and removes the effect of adding or withdrawing trade capital. A missing required current-day mark makes the daily figure unavailable.
- Reconstruct quantities at each completed history bucket close by replaying transactions with execution time strictly before its end. Use the corresponding close for every held symbol. The current partial bucket and intervals without a required close are excluded. The readout includes net trades for each interval. Label the series historical portfolio market value. Show the latest live valuation separately in the portfolio summary.

## Alternatives and trade-offs

A backend ledger would make device sharing possible and introduce identity, migrations, and private data storage. A decimal package could replace the fixed-point representation with a wider arbitrary decimal interface. Per-lot accounting would provide lot-specific reporting at the cost of more bookkeeping and a different accounting method. Time-weighted returns would need reliable valuations at trade times, cash tracking, and event treatment beyond the simulator's candle history.

## Consequences

The portfolio works with the current local setup. The application estimates P&L without fees, dividends, splits, FX, cash balances, or other corporate actions. Only long positions in listed USD stocks are supported. History reflects the current simulator's retained candles and may change after a backend restart. It can contain unavailable intervals, and the chart connects available points. ALL inherits the 730-day lookback. The ledger is origin-local and has no account sync, export, or cross-tab write coordination. The cost allocation convention is intended for the simulator's portfolio tracking.
