# AI-assisted development

The prompt was the attached MarketPulse take-home brief. It requested the monorepo foundation, product and architecture planning, shared contract definition, and six repository skills. The user limited the current task to M0 and reserved approval for M1.

Codex inspected the empty Git workspace, used the host skill-creator guidance to write the repository skills, and authored the M0 deliverables. The six repository skills are intended for future milestone development and review. No human or independent agent review is recorded.

The main choices were a single simulated market process, shared Zod contracts, integer-cents prices, stream-scoped quote ordering, and separate REST and live state ownership. The architecture and ADRs describe the alternatives and trade-offs. Human review should focus on whether the simulated exchange clock, chart ranges, and protocol recovery rules suit the assignment, and on the deployment assumptions before public hosting.

## Issues and verification

- pnpm required an explicit build-script allowance for esbuild, which tsx uses to run the TypeScript server entry point. The workspace allows that package's build.
- The first dev smoke check reached an IPv4 loopback address while Vite's default localhost listener resolved differently on this machine. Vite and Fastify now both bind to IPv4 loopback. A follow-up request served the web shell with HTTP 200 and reached Fastify through Vite's proxy. The compiled Fastify process also returned the expected 404 for the smoke route.
- On Node 24.22.3 and pnpm 11.25.0, the frozen install and `pnpm check` passed. Vitest ran three shared contract tests and one React Testing Library smoke test.
- Two Playwright smoke checks passed against the production web bundle using installed Google Chrome with desktop and Pixel 7 viewport profiles. The bundled browser download was stopped after the system Chrome run.
- The host skill validator passed for all six skills.

## Current limitations

M0 includes no market provider, HTTP market routes, socket server or client, or product views. Protocol recovery and simulation behavior will be verified against their implementations in later milestones. Browser coverage currently exercises the foundation at two viewport profiles.
