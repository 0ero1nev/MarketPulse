# ADR 0002 · Snapshots and stream-scoped ordering

**Context.** HTTP and WebSocket replies can arrive in either order. A server restart can reset all sequence numbers, and quote updates alone cannot reconstruct missed candle extrema or volume.

**Decision.** Give each run a stream ID and each quote a per-symbol sequence. Use TanStack Query for REST and history, Zustand for live quotes and connection state, and reconcile at selection time. Treat the current socket snapshot as authoritative for stream identity. Fetch authoritative history after a gap and apply contiguous quote changes to the visible close series.

**Alternatives.** Wall-clock timestamps alone can collide or regress. A single store for all server data would duplicate request caching and cancellation. Per-range candle streaming would increase fan-out and protocol complexity.

**Trade-offs.** Reconnect and candle rollover can trigger history requests. The browser must handle a new stream explicitly and hold prices through transient disconnects.

**Consequences.** Integration coverage must exercise stale REST, restart, and reconnect races. Volume in the browser remains authoritative at the last reconciled history read.
