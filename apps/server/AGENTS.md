# Market server rules

Follow the [root rules](../../AGENTS.md) and the [market protocol](../../docs/protocol.md).

- Keep Fastify routes and socket handlers focused on transport. Read market data through the existing provider boundary. One provider instance supplies both REST and socket data within a server run.
- Preserve consistency between quote revisions, history watermarks, and broadcast batches. Keep the injected clock, seed, and tick scheduler usable for deterministic tests.
- Validate request data, use shared error and response contracts, and keep connection payload and buffer limits in place. Close upgraded sockets during Fastify shutdown and release timers and subscriptions.
- Exercise HTTP changes with Fastify injection and socket lifecycle changes with a real ws client on an ephemeral port. Verify consistency against the same provider instance.
