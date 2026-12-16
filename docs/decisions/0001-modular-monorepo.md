# ADR 0001 · Modular monorepo

**Context.** Browser and server must agree on runtime payloads, and the simulated market needs consistent prices and history without external services.

**Decision.** Use pnpm workspaces for a React SPA, a Fastify and ws server, and a pure shared Zod contract package. The shared package emits JavaScript and TypeScript declarations consumed by both apps. Run the provider in one process and keep the web and server logic in separate packages.

**Alternatives.** Separate repositories would require independent version coordination. A single package would make accidental browser/server imports easier. An external feed or datastore would add credentials, dependencies, and setup time.

**Trade-offs.** Builds must compile shared first. Market state resets when the server restarts, and independent replicas produce independent streams.

**Consequences.** One lockfile and one set of checks cover the repo. A real provider can replace the simulator through the provider port. Horizontal deployment requires a shared authoritative provider.
