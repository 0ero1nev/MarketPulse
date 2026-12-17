---
name: ui-development
description: Design or implement MarketPulse screens, theme tokens, responsive layouts, or accessibility behavior.
---

# UI development

- Follow the dashboard direction in the product requirements. Use CSS tokens and Tailwind utilities for the shared palette, spacing, radius, and typography.
- Use tabular numerals, signed changes, and movement cues that work without relying on color. Honor reduced motion and keep the simulated-data label visible.
- Use links for navigation and buttons for sorting, ranges, and watchlist changes. Expose sorting direction and pressed state programmatically. Keep star buttons outside links.
- Exercise focus order, mobile price visibility, chart alternative text, and retry states in a real browser when the relevant screen changes.
- Apply the UI alignment rules in `AGENTS.md`. For dropdown changes, inspect both the closed field and the expanded picker. Check pointer or touch selection, keyboard focus and dismissal, and short and long labels on desktop and at phone widths.
