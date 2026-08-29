## 2026-02-21 - [Global Navigation Accessibility & Clarity]
**Learning:** Icon-only buttons in the global navigation were missing tooltips and semantic labels, which is a common accessibility gap in Flutter apps. Users and screen readers benefit greatly from these descriptive labels.
**Action:** Always add `tooltip` and `semanticLabel` to global navigation elements and verify them by enabling semantics in the web build (`?enable-semantics=true`).
