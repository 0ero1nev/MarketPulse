---
name: financial-accounting
description: Implement or verify MarketPulse portfolio ledger validation, weighted-average basis, P&L, rounding, and historical holdings valuation.
---

# Portfolio accounting

Read the [portfolio ADR](../../../docs/decisions/0004-local-portfolio-ledger.md) and the relevant engine under `apps/web/src/features/portfolio/domain` before changing a formula.

- Start with a short exact-value ledger fixture. Replay by execution time and preserve insertion order for ties. Validate the entire proposed ledger before accepting an add, edit, or deletion. A rejected edit must preserve the existing in-memory and stored ledger.
- Check a buy, a second purchase at a different price, a partial sale, and a full close. Verify that proportional basis is rounded only at the documented fixed-point boundary and that closing the position removes the remaining basis. Calculate realized, unrealized, and daily P&L separately.
- For daily P&L, explicitly account for purchases and sales after the UTC boundary. For historical value, reconstruct quantities at each completed bucket close and check the corresponding price for each open holding. Exercise a late purchase, a sale exactly at a boundary, and a missing mark. Preserve the historical market-value label and separate net-trade disclosure.
- Keep fixed-point arithmetic in the domain. Test fractional shares, midpoint rounding, oversells after historical edits, absent quotes, and valuation changes from controlled live updates. Document any changed convention with the tests and ADR.
