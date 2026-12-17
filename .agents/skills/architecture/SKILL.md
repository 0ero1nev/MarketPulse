---
name: architecture
description: Plan MarketPulse features and change module boundaries, provider design, or shared API contracts.
---

# Feature planning and architecture

1. Read the applicable package rules, [requirements](../../../docs/requirements.md), and [architecture](../../../docs/architecture.md). Trace the existing entry point and its consumers before proposing a new module.
2. Identify the state owner, affected boundaries, acceptance criteria, and failure paths. Explain significant decisions and confirm which milestone the work belongs to before editing.
3. Prefer extending the existing path. For market changes, trace a quote through the provider, REST snapshot, socket message, and browser selector. Check that history and live revisions still refer to the same stream.
4. Implement in small verifiable steps. Update schema tests and [protocol docs](../../../docs/protocol.md) together when contracts change. Record substantive alternatives and trade-offs in an ADR.
