# ADR 0003 · Bounded synthetic history

**Context.** The same market must return recent intraday candles and two years of history while preserving agreement between the latest historical close and live quotes.

**Decision.** Bootstrap seeded candles using daily data for older history, then hourly, 15-minute, and minute data for increasingly recent history. Align transitions to UTC day boundaries so larger candles can be built from complete inputs. Update every stored resolution from each live trade and retain a complete leading weekly bucket for ALL. Advance the sequence only when the clock advances.

**Alternatives.** Generating two years of minute candles would create over a million entries per symbol before serving the first request. Generating each requested range independently could produce conflicting closes, extrema, and volume.

**Trade-offs.** Older history can only be served at its retained resolution. A long process pause produces missing intervals, which represent the absence of simulated trades.

**Consequences.** The provider has bounded memory, uses the same observations for larger live candles and smaller buckets, and can verify HTTP and socket consistency by sequence. Restarting rebuilds the market, with a new stream ID.
