---
name: websocket-development
description: Implement or change MarketPulse socket validation, subscription management, heartbeat, ordering, or reconnect behavior.
---

# Websocket development

Read the protocol before changing either side of the connection.

- Centralize the socket in an application-level client and derive symbol interests from views. Send only reference-count transitions to and from zero.
- Restore current interests on reconnect. Guard every handler and retry against obsolete socket generations. Reset retry attempts after a valid matching pong.
- Accept a new stream from the active socket only. Compare per-symbol sequences within a stream and keep the last validated quote through brief disconnections.
- Build tests for reconnect with changed interests, a stale close handler, a delayed REST response, duplicate revisions, and a missed heartbeat.
