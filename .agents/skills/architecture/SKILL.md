---
name: architecture
description: Change MarketPulse module boundaries, data ownership, provider design, or shared API contracts.
---

# Architecture

Read the architecture and protocol docs before changing a boundary.

- Keep the simulated provider independent of HTTP and socket lifecycles. Expose a point-in-time quote and history read from the same in-memory market state.
- Inject clock, seed, and tick scheduling for deterministic tests. Keep a single market clock and RNG per simulation.
- Put deployable validation schemas and inferred types in shared. Revisit the range table and REST/WS consistency fixtures when quote or candle representations change.
- Record why any proposed infrastructure or new layer is needed in an ADR.
