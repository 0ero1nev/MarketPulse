---
name: visual-qa
description: >
  Perform browser-based visual quality assurance for
  frontend applications. Use after UI implementation,
  layout changes, component updates, responsive design
  changes, or before releasing a feature. Inspect actual
  rendered interfaces for alignment, overflow, typography,
  icon placement, responsive behavior, accessibility,
  and visual regressions.
---

# Visual Quality Assurance

## Objective

Ensure the application looks polished, consistent,
and production-ready across desktop, tablet, and
mobile devices.

Passing unit tests or type checking is not sufficient
to establish visual quality.

Inspect the actual rendered application in a browser.

## 1. Browser Verification

Use Playwright or an available browser automation tool.

- Start the application.
- Open affected pages and interactions.
- Capture screenshots.
- Visually inspect the rendered screenshots.
- Inspect DOM geometry and computed styles when needed.
- Compare the implementation against the design system.
- Repeat verification after fixing issues.

Do not rely solely on source code inspection.

Do not claim visual verification was completed if
browser execution was unavailable.

## 2. Responsive Layout

Test at the following viewport sizes:

- 320 x 568: Small mobile.
- 375 x 812: Mobile.
- 390 x 844: Mobile.
- 430 x 932: Large mobile.
- 768 x 1024: Tablet.
- 1024 x 768: Small desktop.
- 1440 x 900: Desktop.
- 1920 x 1080: Large desktop.

Check:

- No unintended horizontal page scrolling.
- No clipped or overlapping content.
- No inaccessible navigation.
- Appropriate responsive spacing.
- Correct grid and flex behavior.
- Tables remain usable on small screens.
- Charts resize correctly.
- Dialogs fit within the viewport.
- Sticky elements do not cover important content.
- Fixed elements respect safe areas.
- Layout remains usable between breakpoints.

Avoid hiding essential functionality on mobile
merely to resolve layout problems.

## 3. Icon Quality

Inspect every visible icon and icon button.

Check:

- Consistent icon family and stroke width.
- Correct icon size relative to surrounding text.
- Horizontal and vertical alignment.
- Optical centering within buttons.
- Consistent spacing between icons and labels.
- Correct alignment with text baselines.
- Icons do not shrink unexpectedly inside flex containers.
- Icons remain visible in all supported themes.
- Icon buttons have accessible names.
- Interactive icons have adequate touch targets.
- Active and inactive states are visually distinguishable.

Pay particular attention to:

- Search icons.
- Navigation icons.
- Watchlist star icons.
- Sort indicators.
- Dropdown chevrons.
- Dialog close buttons.
- Price movement indicators.
- Chart controls.

Do not use arbitrary pixel offsets as a default
solution to alignment problems.

Prefer correcting the underlying layout.

## 4. Typography and Text Overflow

Inspect all headings, labels, prices, table cells,
buttons, tooltips, and form controls.

Check:

- Consistent font sizes and weights.
- Appropriate line heights.
- Correct vertical alignment.
- No accidental text clipping.
- No ellipsis on critical financial information.
- Intentional wrapping of long content.
- Correct truncation with accessible full text.
- Stable typography across viewport sizes.
- Sufficient contrast.
- No text overlapping icons or controls.

For financial data:

- Use tabular numerical figures where appropriate.
- Keep decimal points and percentage signs visible.
- Keep currency symbols attached to their values.
- Preserve positive and negative signs.
- Avoid truncating monetary amounts.
- Maintain consistent number formatting.

Test with unusually long labels, large values,
negative values, and multi-digit percentages.

## 5. Spacing and Alignment

Check:

- Consistent component padding.
- Consistent gaps between related elements.
- Alignment of card edges.
- Alignment of table headers and table cells.
- Alignment of icons and text.
- Consistent button heights.
- Consistent input and select heights.
- Proper section margins.
- Balanced visual hierarchy.
- Consistent border radii.

Use established spacing and design tokens.

Avoid introducing unrelated spacing values
to fix isolated visual defects.

## 6. Component States

Inspect all relevant UI states:

- Default.
- Hover.
- Focus.
- Active.
- Selected.
- Disabled.
- Loading.
- Empty.
- Error.
- Disconnected.
- Reconnecting.

Verify that state changes do not introduce
unexpected layout shifts.

Check that loading skeletons have appropriate
dimensions and do not cause substantial layout shifts
when real content arrives.

## 7. Overlays and Layering

Inspect:

- Tooltips.
- Dropdown menus.
- Select controls.
- Context menus.
- Popovers.
- Dialogs.
- Toast notifications.
- Sticky headers.
- Mobile navigation.

Check:

- Correct positioning relative to the trigger.
- No clipping by overflow containers.
- Correct stacking order.
- Safe positioning near viewport edges.
- Correct scroll behavior.
- Keyboard accessibility.
- Correct focus management.
- No interaction with hidden elements.

## 8. Real-time Financial UI

MarketPulse receives frequent price updates.

Verify that live updates do not cause:

- Stock rows to jump unexpectedly.
- Price columns to change width.
- Buttons or icons to shift.
- Charts to flicker.
- Scroll positions to reset.
- User selections to disappear.
- Tooltips to close unexpectedly.
- Excessive animations.

Test with changing positive and negative prices,
different digit lengths, large percentage values,
and rapid incoming market updates.

Ensure animations are subtle and respect
reduced-motion preferences.

Market information must remain readable
during continuous updates.

## 9. Stress Test Data

Verify layouts with realistic and extreme data.

Examples:

- Very long company names.
- Long stock symbols.
- Large monetary values.
- Small decimal prices.
- Negative profit and loss.
- Large positive or negative percentage changes.
- Empty watchlists.
- Empty portfolios.
- Large stock lists.
- Missing market data.
- Slow network responses.
- WebSocket disconnections.

Do not modify business data or hide important
information merely to fix presentation problems.

## 10. Accessibility and Interaction

Check:

- Visible keyboard focus.
- Logical tab order.
- Accessible names for icon-only buttons.
- Readable contrast.
- Adequate touch target sizes.
- Keyboard-accessible menus and dialogs.
- Correct labels for inputs.
- Reduced-motion support.
- Information conveyed through more than color alone.

## 11. Automated Layout Checks

Where appropriate, use browser assertions to detect:

- Page-level horizontal overflow.
- Elements outside viewport boundaries.
- Unexpected element overlap.
- Hidden essential controls.
- Unexpected layout shifts.
- Browser console errors.
- Failed network requests.

Use automated geometry checks to support,
not replace, visual screenshot inspection.

Do not report intentional overlays or scrollable
containers as defects.

## 12. Fix and Re-verify

For every identified issue:

1. Record the affected page and viewport.
2. Identify the root cause.
3. Assign a severity.
4. Apply a focused fix.
5. Capture a new screenshot.
6. Verify the original issue is resolved.
7. Check for regressions at other viewport sizes.

Do not modify unrelated business behavior.

Do not rewrite entire components to fix minor
styling defects unless necessary.

## 13. Severity Classification

P0 - Critical:

- Essential functionality is inaccessible.
- Critical financial values are hidden or unreadable.
- Layout prevents users from completing core tasks.

P1 - Major:

- Significant content overlap.
- Broken mobile layouts.
- Incorrect overlay positioning.
- Important controls outside the viewport.

P2 - Minor:

- Icon misalignment.
- Inconsistent spacing.
- Inconsistent typography.
- Unnecessary text truncation.
- Minor visual inconsistencies.

P3 - Cosmetic:

- Optional visual refinements that do not materially
  affect usability or consistency.

## 14. QA Report

After completing visual QA, report:

- Pages inspected.
- Viewport sizes tested.
- Interaction states tested.
- Issues identified.
- Root causes.
- Fixes applied.
- Screenshot evidence.
- Remaining issues.
- Verification results.

Do not invent screenshots, test results,
or completed browser inspections.

## Definition of Done

- No unresolved P0 or P1 visual defects.
- Core flows remain usable across tested viewports.
- Critical data is fully readable.
- Icons and text are consistently aligned.
- Responsive layouts have been inspected in a browser.
- Fixed issues have been verified again.
- Remaining limitations are explicitly documented.
