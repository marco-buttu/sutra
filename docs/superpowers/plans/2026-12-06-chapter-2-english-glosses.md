# Chapter 2 English word glossaries

Approved scope: translate only individual word meanings for all 55 chapter 2 sutras. Keep Italian full meanings, explanations and chapter description; reuse English interface and shared Sanskrit/audio. No commit or push.

- [x] Translate and contextually check 55 glossaries, preserving the Italian interpretation and Sanskrit term sequence.
- [x] Declare `detailsLocale: "it"` and null untranslated fields, inherit the current source details at runtime, label their language and display a notice only in study-notes mode.
- [x] Keep full source validation strict; test explicit inherited details, missing unmarked details, locale navigation and both site builds.
- [x] Preserve editor saves for glossary-only translations without duplicating source details or requiring an English meaning/explanation.
- [x] Run final regressions, inspect English chapter 2 and its Italian details in the browser, review independently.

Key risks: hidden Italian text must not be presented as English; chapter 1 and Italian content must stay intact; inherited fields must not become empty/"null" on screen; glossary saves must preserve null details and source files.

Verification: independent review found no actionable code/content defects; build and both DOM/locale formats passed; admin UI including inherited field restrictions passed; 18 Python tests passed; 111 embedded recordings verified. Browser checks confirmed English glosses and Italian notes with lang=it; mobile 390px had no horizontal overflow, including the 2.47 compound. Changes remain local.
