---
name: websocket-development
description: Implement, debug, or review MarketPulse socket subscriptions, heartbeat, reconnect, stream ordering, and REST reconciliation.
---

# Real-time WebSocket development

- Read the [protocol](../../../docs/protocol.md). Locate the browser socket owner, its view interests, and the server transport. Trace an initial REST request and the first accepted socket snapshot before changing either consumer.
- Batch symbol reference-count transitions to and from zero. Restore current interests on reconnect. Bind each callback, timer, and retry to its connection generation. Reset backoff only on a valid matching pong.
- Validate the frame before applying it. Compare per-symbol sequence numbers only within a stream. On restart, accept the new stream from the current connection and reconcile incompatible REST data. Keep the last validated quote through brief interruptions.
- Verify Strict Mode setup, cleanup, and setup again creates only one active connection. Exercise subscribe and unsubscribe, reconnect with changed interests, a stale close handler, malformed frames, duplicate and out-of-order revisions, a missed heartbeat, and a delayed REST response.
- Use deterministic timers for the browser state machine and a real socket for transport coverage. Update protocol documentation when observable lifecycle behavior changes.
