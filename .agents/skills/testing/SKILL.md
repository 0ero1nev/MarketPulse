---
name: testing
description: Write or run MarketPulse tests for simulation, state, transport, React behavior, or browser journeys.
---

# Testing

- Use a fixed seed and clock at the provider boundary. Drive simulated ticks and reconnect timeouts explicitly when asserting timing.
- Use Fastify injection for HTTP and a bound ephemeral port with real ws clients for transport integration. Close clients, timers, and servers after each test.
- In React tests, use a fresh QueryClient, reset Zustand stores and localStorage, and assert by accessible role or label.
- In Playwright, use public navigation and verify an observed price update. Avoid sleeps and random-value comparisons without a deterministic fixture or controlled tick.
