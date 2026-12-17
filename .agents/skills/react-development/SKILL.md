---
name: react-development
description: Implement MarketPulse routes, feature components, hooks, effect cleanup, chart lifecycle, and interaction flows.
---

# React development

- Start from the existing route or feature entry point. Reuse shared buttons, select controls, status panels, and chart behavior. Keep accounting and quote precedence in their existing owners.
- Include symbol and range in history query keys and forward the query abort signal. Test a fast switch while the old history request is still pending.
- Keep the imperative chart alive across quote updates. Refit for a new dataset, preserve zoom during incremental updates, and dispose the chart and listeners on unmount.
- Check navigation and destructive row actions for focus placement. Preserve stable stock keys when sorting and keep narrow quote subscriptions in row or valuation consumers.
