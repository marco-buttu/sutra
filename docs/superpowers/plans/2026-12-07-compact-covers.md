# Compact covers

User approved reducing the home cover by about one third and making chapter covers compact headers, preserving visual identity, language selection and hidden-study access. CSS-only implementation; no commit or push requested for this step.

- [x] Reduce home whitespace and logo size: desktop cover 700 to 460px; measured Italian mobile cover about 540 to 371px at a 390px viewport.
- [x] Compact chapter header: measured desktop about 202px, mobile about 183px. Preserve title, count, languages and decorative rings.
- [x] Open chapter language menu downward above the document, keeping all 44px targets reachable. Home menu still opens upward. Expanded hidden notes grow the home naturally.
- [x] Rebuild embedded version and run existing home, language-menu and DOM smoke checks; all pass. Diff checks pass.
- [x] Inspect desktop 1280 and mobile 390 browser layouts, both chapters, expanded hidden Persian note, and open language menu; no horizontal overflow. Independent CSS review found no concrete regressions.

Screenshots: /tmp/sutra-compact-home-mobile.jpg and /tmp/sutra-compact-chapter-mobile.jpg. Browser viewport reset after inspection.
