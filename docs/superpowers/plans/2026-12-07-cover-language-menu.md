# Cover language menu

Approved layout: English and Italiano inline, then a disclosure menu with Français, Español, 简体中文, فارسی and Deutsch in this exact order. Show the active secondary language on the disclosure instead of the generic label. Put the language navigation last and at the bottom of the cover, on home and chapters. Use the same layout on desktop and mobile.

English becomes the visitor default; Italian remains the source and the editor's initial language. Home stays Italian until translated, with the existing fallback behavior. Preserve language/detail query parameters, chapter, offline and Pages paths, and RTL content direction.

- [x] Add regressions for menu order, active label, placement, keyboard/outside dismissal and English default.
- [x] Implement a native details/summary disclosure with links; popup opens upward inside cover bounds. Localize its generic label in all seven UI files.
- [x] Build; run DOM/editor/locale/RTL tests and inspect narrow-screen layout. No commit/push.

Validation: all DOM, locale, RTL and editor checks passed; 19 Python tests passed; embedded build verified 111 recordings. Browser inspection at 390px confirmed the menu fits and opens upward in one vertical list. Independent review passed after correcting popup CSS specificity.
