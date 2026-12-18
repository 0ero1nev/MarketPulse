# ADR 0006 · Vercel SPA and Render market service

**Context.** The SPA is static build output, but the authoritative market provider needs one long-lived Node process with a timer and WebSocket upgrade endpoint. Local development uses a same-origin Vite proxy.

**Decision.** Build the web and server separately from the workspace root, including each app's shared dependency. Vercel serves the SPA with a route fallback, and Render runs the compiled Fastify server on its provided port. The frontend uses build-time HTTPS and WSS endpoints. The backend applies an exact, environment-configured browser-origin allowlist for CORS and socket upgrades. The local proxy remains the default with no frontend endpoint overrides.

**Alternatives and trade-offs.** A single reverse-proxied origin simplifies browser origin checks but requires infrastructure for both static serving and persistent backend traffic. Separate hosts allow the static bundle and long-lived simulator to use their respective hosting environments. This requires configuring both public URLs and the allowlist, including any authorized preview domains. Free backend instances may sleep or restart, and stream reconciliation handles a regenerated market. Origin validation is a browser boundary for public simulated data; it does not authenticate non-browser clients.

**Consequences.** The SPA may be deployed independently of the backend. The backend readiness endpoint remains the platform health check. Changes to frontend environment variables require a new static build. The deployment configurations select a free backend plan and do not provision extra services.
