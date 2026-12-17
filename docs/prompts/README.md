# Reusable MarketPulse prompts

These prompts are templates for future changes. The [AI workflow log](../ai-workflow.md) records work that actually took place.

## Socket lifecycle

> Review a change to subscription or reconnect behavior. Trace the single socket owner through Strict Mode setup and cleanup, reconnect with a changed view, a delayed REST response, and an obsolete socket callback. Identify the scope and add regressions for the changed behavior. Report the commands run and any path left unverified.

## Portfolio ledger

> Change the requested portfolio rule within the existing accounting domain. Explain the affected rounding and replay rules using the portfolio ADR. Use exact-value fixtures for a weighted-average buy and partial sell, a full close, and a rejected historical edit. Record any effect on the historical market-value chart.

## Responsive control

> Adjust the requested shared UI control using the alignment rules in AGENTS.md. Check other consumers of the control. Verify its closed and expanded states, keyboard focus and dismissal, touch selection, and any long labels at desktop, 320 px, and a typical phone width. Report the browser and viewport sizes used.
