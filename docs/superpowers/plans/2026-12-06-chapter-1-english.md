# Chapter 1 English Implementation Plan

> Execute inline using superpowers:executing-plans and verify with superpowers:verification-before-completion.

**Goal:** Offer a complete English chapter 1 while home and chapter 2 remain Italian.
**Architecture:** Existing locale JSON plus route-aware locale selection and source-language fallback. Validate every published translation as a complete chapter.
**Tech Stack:** Static HTML/CSS/JavaScript, JSON, Python build/validation, jsdom tests.
**Spec:** docs/superpowers/specs/2026-12-06-chapter-1-english-design.md

## Global Constraints

Italian remains the source/default; audio and core Sanskrit are shared. Existing uncommitted Italian work is preserved. No commit/push. No home/chapter 2 translation. Preserve query parameters and chapter on language links.

## Review Focus

- Missing, incomplete or misordered English translation must not pass validation.
- English query on untranslated routes must show Italian with an explicit notice.
- Unsupported language must safely use Italian; URLs must remain valid in a Pages subdirectory and offline.
- Language/details links must retain each other's parameters and the chapter.
- Pronunciation hints, shared audio, recitation behavior and Italian pages must remain correct.

### Task 1: Partial locale support and routing

Files: scripts/build.py, scripts/validate_content.py, schemas/ui.schema.json, js/sutra-by-heart.js, css/sutra-by-heart.css, tests/locales.cjs, tests/test_locales.py.

- [x] Write and run failing tests for English chapter routing, Italian fallback, language/details URLs, source completeness and partial locale build.
- [x] Load existing translated chapter files only, require source completeness and validate complete translated chapters; keep source UI complete and allow translated subsets.
- [x] Resolve active locale per route; add accessible language links and a bilingual fallback notice; update document language/title and stop playback before route locale changes.
- [x] Run locale tests against source and embedded builds.

### Task 2: English content

Files: content/locales/en/chapter_1.json, content/locales/en/ui.json, content/locales/it/ui.json, content/catalog.json, docs/translations.md, data/content.bundle.js.

- [x] Translate all 51 glossaries, meanings and explanations from Italian with Sanskrit contextual checks; preserve the author's explanations and flag substantive divergences rather than rewriting.
- [x] Translate the chapter interface and check pronunciation convention and hint alignment.
- [x] Record translation provenance using the Italian chapter hash to identify future source changes; describe how to update/check it.
- [x] Build both formats; run existing smoke/admin/Python tests plus locale regressions; inspect desktop/mobile English chapter and Italian fallback.
- [x] Perform independent final code/content review, resolve concrete findings and report local result.

## Execution notes

- Work in the current workspace to preserve the substantial pending Italian corrections; do not commit unrelated work or publish.
- The prior accepted proposal is the approved design; proceed without another approval round.

Verification: build passed; 14 Python tests passed; DOM smoke, admin smoke and locale regressions passed in separate/embedded builds; all 111 embedded recordings verified. Independent code/content review reported no actionable defects. Browser checks covered English playback, translated study notes, chapter 2 fallback, return to English and mobile layout (390px, no horizontal overflow). No commit or push.
