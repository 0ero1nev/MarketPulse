---
name: code-review
description: Review a MarketPulse milestone or code change for correctness, maintainability, and verification gaps.
---

# Code review

- Read the approved milestone scope and diff first. Check that shared contracts, documentation, and both consumers agree.
- Trace initial load, a late REST response, a closed socket, a server restart, and a chart-range switch when those paths are affected.
- Review cleanup, granular row subscriptions, keyboard and touch interactions, and the failure states relevant to the change.
- Report findings by severity with file references and observed impact. Distinguish executed checks from assumptions and unverified behavior.
