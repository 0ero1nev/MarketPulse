# MarketPulse development guide

MarketPulse is a simulated US equity dashboard. Confirm the approved milestone in the task before editing. Stop at its boundary and wait for explicit approval to start the next one. Commit coherent changes locally when Git is configured. A remote push requires explicit permission.

## Architecture and ownership

- `apps/web` owns browser routing, features, rendering, and client networking. Put feature-specific components and tests near their owners.
- `apps/server` owns Fastify, the WebSocket transport, and authoritative market state. Routes and socket handlers call a market service or provider. Keep generation and aggregation independent of transport.
- `packages/shared` owns pure Zod contracts, inferred TypeScript types, and protocol constants. Both apps can import it through its public exports. Apps cannot import each other.
- TanStack Query owns metadata, REST quote snapshots, and history. Zustand owns normalized live quotes, connection status, and the persisted watchlist. Persist symbols only. Derive a displayed quote with the precedence in the protocol specification.

## Working conventions

- Keep TypeScript strict. Validate input from HTTP and WebSocket boundaries before use. Use integer cents on the wire and keep formatting at the presentation boundary.
- Use one WebSocket connection per application instance. Scope callbacks and timers to a connection generation, restore subscriptions on reconnect, and order quotes by stream and sequence. Clean up transport resources on close and unmount.
- Use shared design tokens and semantic markup. Preserve keyboard focus, label icon controls, pair direction colors with signs or text, and identify the feed as simulated. Check phone and desktop layouts.
- Keep the dev entry points and commands in the README working. Update protocol docs and schema tests together. Record significant trade-offs in an ADR and report actual AI use and verification in the AI workflow log.

## UI alignment rules

- Reuse shared components and design tokens for controls, panels, and menus. Align labels, control heights, icon centers, text insets, and panel edges with nearby components. Review default, focus, hover, disabled, selected, and expanded states when applicable.
- Use the shared `SelectControl` for single-choice fields. Position the chevron at the vertical center with a consistent trailing inset and reserve space for it in the field text. Match the expanded picker to the field using MarketPulse colors, borders, spacing, and visible selected and keyboard-focus states. Use the themed native picker where supported and preserve the platform picker elsewhere.
- At phone widths, let fields stack and use the available width. Select text is at least 16 px, select fields are at least 48 px tall, and themed options are at least 44 px tall. Verify narrow layouts at 320 px and a typical phone width, including long labels, menu scrolling or edge placement, touch interaction, and keyboard selection and dismissal.

## Repository skills

Read the relevant file before working in its area. Use multiple skills when a change crosses boundaries.

| Skill                                                                  | When to apply                                                            |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| [architecture](.agents/skills/architecture/SKILL.md)                   | Module boundaries, provider design, state ownership, or contract changes |
| [react-development](.agents/skills/react-development/SKILL.md)         | Routing, query hooks, stores, chart lifecycle, or rendering              |
| [websocket-development](.agents/skills/websocket-development/SKILL.md) | Subscription, reconnect, ordering, or socket lifecycle logic             |
| [ui-development](.agents/skills/ui-development/SKILL.md)               | Design tokens, responsive layouts, or accessible interactions            |
| [testing](.agents/skills/testing/SKILL.md)                             | Test design, fixtures, deterministic clocks, or verification             |
| [code-review](.agents/skills/code-review/SKILL.md)                     | Final milestone review or an explicit code review                        |

## Milestone workflow and definition of done

Inspect existing code and instructions. Explain the milestone plan and identify risks before implementation. Add meaningful tests for changed behavior, including boundary and recovery cases where they apply. Run `pnpm check`, `pnpm test:e2e`, and any milestone-specific verification. Review the diff, update docs, and report commands actually run, failures, limitations, and the next milestone plan. Done means approved acceptance criteria are met or outstanding blockers are explicitly reported.

## Portfolio invariants

- Keep portfolio accounting in the framework-independent feature domain. Parse user quantities and prices to fixed-point units before arithmetic. Keep the rounding policy and tests in sync with the [portfolio ADR](docs/decisions/0004-local-portfolio-ledger.md).
- Validate the full candidate ledger before persisting an add, edit, or deletion. Keep holdings and valuations derived and register quote interest through the existing socket client.
- Build historical values from positions at each bucket close. Disclose missing marks and distinguish trade amounts from investment performance.
