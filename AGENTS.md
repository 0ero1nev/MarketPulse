# MarketPulse project rules

MarketPulse is a simulated US equity dashboard and local portfolio tracker. Work within the requested change. If the request is part of a milestone sequence, stop at the approved milestone boundary. Make coherent local commits when Git is configured. A remote push requires explicit permission.

## Architecture and TypeScript

- Keep presentation, business logic, and transport in their established layers. Avoid circular dependencies and add abstractions only for a concrete need.
- [Web](apps/web/AGENTS.md) owns routes, presentation, and browser state. [Server](apps/server/AGENTS.md) owns transport and authoritative market data. [Shared](packages/shared/AGENTS.md) owns public runtime contracts and their inferred types. Apps depend on shared through its public exports.
- Use strict TypeScript. Model domain values explicitly, validate external data, and avoid `any` and unchecked assertions. Keep wire prices in integer cents and display formatting at the presentation boundary.

## React, state, and real-time data

- Keep render logic focused on UI. Keep accounting in the portfolio domain, and clean up effects, listeners, subscriptions, and timers.
- TanStack Query owns REST snapshots, metadata, and history. Zustand owns live quotes indexed by symbol, connection status, and local watchlist and portfolio preferences. Components own transient UI state.
- Persist watchlist symbols and the portfolio ledger. Validate the full candidate ledger before saving. Derive holdings, valuations, and displayed quote precedence from their sources.
- Use one app-owned WebSocket connection. Restore current subscriptions on reconnect and prevent older data from overwriting newer compatible quotes. Use the [protocol](docs/protocol.md) for stream and revision rules.

## UI alignment rules

- Reuse shared components and centralized design tokens. Align labels, field heights, icon centers, text insets, panel edges, and menus. Check default, focus, hover, disabled, selected, and expanded states where relevant.
- Use `SelectControl` for single-choice fields. Center its chevron with a consistent trailing inset and reserve space for it. Match the themed picker to the field's edges, palette, and spacing. Keep the platform picker available where native picker styling is unsupported.
- At phone widths, stack fields where needed. Select text is at least 16 px, fields are at least 48 px tall, and themed options are at least 44 px tall. Check 320 px and a typical phone width for wrapping, menu placement, touch operation, and keyboard selection and dismissal.
- Preserve visible focus and accessible names, honor reduced motion, and use signs or text alongside market colors. Keep the simulated-data label visible.

## Asynchronous UI States

Every asynchronous feature must explicitly handle initial loading, success, empty results, errors, background refreshing, and retry where applicable. Handle disconnected or stale data where the feature depends on a live connection.

- Prefer skeleton layouts for initial content loading. Keep loading feedback scoped to the affected component.
- Preserve existing data during safe background refreshes.
- Prevent duplicate submissions while a submission is pending.
- Never show loading indicators for routine WebSocket price updates.
- All loading states must be responsive, accessible, and consistent with the design system.
- Verify loading transitions using the [visual-qa skill](.agents/skills/visual-qa/SKILL.md).

## Verification and documentation

- Add focused tests for changed business behavior, including relevant boundaries and failures. Run `pnpm check` and `pnpm test:e2e` for milestone delivery. For other changes, choose the verification that exercises the affected behavior and report what ran.
- Inspect the relevant code before editing and explain significant architectural changes before implementation. Keep the diff within scope. Update contracts and docs together. Use an ADR for significant decisions.
- Follow the [AI workflow](docs/ai-workflow.md) for review and delivery. Record actual commands, outcomes, unresolved concerns, and any human or independent review that took place.

## Skill selection

Read the relevant skill before working in its area. Start with the smallest applicable set and add another when the change crosses a boundary.

| Skill                                                                  | When to apply                                                                      |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| [architecture](.agents/skills/architecture/SKILL.md)                   | Plan a feature, decide ownership, or change service and contract boundaries        |
| [react-development](.agents/skills/react-development/SKILL.md)         | Implement routes, components, effects, or the chart lifecycle                      |
| [websocket-development](.agents/skills/websocket-development/SKILL.md) | Implement or debug subscriptions, ordering, heartbeat, and reconnect               |
| [state-management](.agents/skills/state-management/SKILL.md)           | Place or migrate state, design cache keys or selectors, or review render frequency |
| [financial-accounting](.agents/skills/financial-accounting/SKILL.md)   | Change ledger validation, rounding, P&L, or historical positions                   |
| [ui-development](.agents/skills/ui-development/SKILL.md)               | Adjust tokens, layout, controls, or accessible interaction                         |
| [testing](.agents/skills/testing/SKILL.md)                             | Build fixtures, add regression coverage, or verify a milestone                     |
| [code-review](.agents/skills/code-review/SKILL.md)                     | Review a proposed change or a milestone before delivery                            |

Use these external skills alongside the applicable project skills. MarketPulse rules and the approved task scope take precedence over generic guidance. See [setup and provenance](docs/ai-workflow.md#external-skills).

| Skill                                                                              | When to apply                                                         |
| ---------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| [frontend-design](.agents/skills/frontend-design/SKILL.md)                         | Before designing a new page or changing a major UI flow               |
| [vercel-react-best-practices](.agents/skills/vercel-react-best-practices/SKILL.md) | When implementing, refactoring, or reviewing React components         |
| `web-design-guidelines`                                                            | After UI changes, when reviewing accessibility, usability, and layout |
| [playwright-cli](.agents/skills/playwright-cli/SKILL.md)                           | For exploratory browser checks at desktop and mobile widths           |

For MarketPulse Playwright CLI checks, use a dedicated session with simulated data. Keep credential and browser-profile examples out of this project's browser verification.
