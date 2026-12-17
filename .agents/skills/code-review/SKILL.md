---
name: code-review
description: Review a MarketPulse milestone or diff for correctness, maintainability, and verification gaps.
---

# Code review

- Make a review pass after implementation. Read the accepted scope and the diff, then trace each changed entry point through its dependencies and tests.
- Match checks to changed paths. On market changes, trace late REST, reconnect, and stream restart. On portfolio changes, replay a historical edit through subsequent sales and a historical chart bucket. On UI changes, inspect narrow layouts and keyboard focus in a browser.
- Check cleanup, runtime validation, query ownership, and render churn where affected. Verify shared contracts and both consumers agree.
- List findings by severity with file references, concrete consequences, and the test or evidence available. Distinguish assistant self-review, independent review, human review, and unverified behavior.
