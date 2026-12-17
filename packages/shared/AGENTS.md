# Shared contract rules

Follow the [root rules](../../AGENTS.md) and the [market protocol](../../docs/protocol.md).

- Keep contracts usable from both Node and the browser. Keep React, Fastify, transport clients, persistence, and provider implementations in their respective apps.
- Define runtime validation in Zod and infer TypeScript types from the schemas. Keep the public exports, wire units, protocol version, and range settings consistent.
- For a wire change, inspect both producers and consumers, update schema tests and the protocol together, and describe compatibility implications. Build shared before verifying consumers when its public exports change.
