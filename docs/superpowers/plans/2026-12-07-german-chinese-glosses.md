# German then Simplified Chinese word glossaries

User authorization: finish both chapters first in German, then in Chinese, using translation agents and a distinct verification agent; no intermediate user review required.

Scope: 51 + 55 word glossaries per language. Italian remains the editorial source; Sanskrit terms/order/IDs and shared recordings unchanged. Hidden full meanings, explanations and chapter descriptions inherit Italian (`detailsLocale: "it"` and null values). Pronunciation guides remain visible only in study-notes mode. Home remains Italian. No commit/push.

Locales: `de` / Deutsch, then `zh-CN` / 简体中文. Simplified Chinese is the stated working assumption. Reuse existing locale architecture; no runtime redesign.

## Task 1: German translation

Translator writes only `content/locales/de/{chapter_1.json,chapter_2.json,ui.json,source-revisions.json}`. Translate all word meanings against Italian/Sanskrit context, preserve ordered term arrays and source pronunciation/hints (chapter 1 may reuse neutral French 1.1/1.2 guides). Translate the chapter interface from existing locale UI structure. Use ASCII apostrophes. Record hashes for both Italian source chapters.

Separate verifier reviews all 106 German sutras/glosses, chapter consistency, UI and exact structural preservation. Translator resolves findings; verifier checks fixes. Parent enables catalog/test expectations, validates and builds. Only then start Chinese.

## Task 2: Simplified Chinese translation

A fresh translator writes only corresponding `content/locales/zh-CN` files with the same constraints. Render Sanskrit unchanged and glosses in Simplified Chinese. Retain distinctions between mind, pure consciousness, discriminative knowledge and meditative absorption; use natural established vocabulary and avoid silently changing Italian interpretation.

The same distinct verifier reviews all 106 Chinese sutras, consistency and structural preservation; fixes are verified before completion.

## Task 3: Integration and verification

Parent owns catalog, tests, generated bundle and documentation. Test both languages/chapters in public and details modes, language/detail URL preservation, pronunciation visibility, Italian hidden notes and Italian home fallback. Verify old locale files stay byte-identical to baseline. Run existing DOM/admin/Python/embedded tests and inspect the rendered pages, including Chinese glyphs and language selector layout. No user approval round.

## Progress / rulings

- Work in the existing workspace to preserve pending Italian and previous translation work. No branch integration/commit/publication is requested.
- One translator per language ensures cross-chapter consistency. The verifier never translates its own review input.
- [x] German translated, reviewed, integrated and checked.
- [x] Chinese translated, reviewed, integrated and checked.
- [x] Final preservation, tests and UI checks passed.

## Task 4: Persian extension (subsequently authorized)

After German and Chinese are finished, a fresh translator produces both Persian (`fa`, فارسی) chapter glossaries and the chapter UI; the distinct verifier checks all 106 sutras and terminology. Same editorial/source/null-details constraints. Parent verifies right-to-left Persian while Sanskrit, pronunciation, timing and numeric sutra references remain left-to-right. Italian hidden notes retain their own direction. Extend regression/browser checks accordingly; minimal runtime/CSS direction changes are authorized where needed. No intermediate user review and no commit/push.

- [x] Persian translated, reviewed, integrated and RTL behavior checked.

## Task 5: Arabic extension (subsequently authorized)

After Persian, a fresh translator produces Modern Standard Arabic (`ar`, العربية) word glossaries for both chapters plus chapter UI. Same separate verifier, source/null-details constraints and RTL handling; no intermediate user review. This is the final requested chapter-translation language for this task.

- [x] Arabic canceled by the user before translator dispatch; no Arabic files or locale were created.

German review: nine scoped correction groups fixed and independently approved (15 glosses); 106 sutras/609 glosses complete. German public/details tests passed in separate and embedded builds; old DOM/admin and 18 Python tests passed. Persian preparation: observed failing RTL test, then added locale direction metadata handling and LTR islands; synthetic RTL/route-reset regression passed. JS/CSS direction-only changes are authorized exceptions to the preservation baseline; all prior locale and core/audio files must remain byte-identical.

Chinese review: eight scoped gloss corrections applied and independently approved; 106 sutras/609 glosses and 32 UI messages checked. Integrated as zh-CN; 16 German/Chinese chapter mode/build cases passed. Browser confirmed Chinese glyphs, glosses and playback.

Latest user steering cancels Arabic and concludes with Persian. Final scope is German, Simplified Chinese and Persian only (318 sutras / 1,827 glosses across the three languages). Persian nine scoped gloss corrections were independently approved; numeric/localized RTL counter fix also approved.

Final verification complete: German, Simplified Chinese and Persian each cover 106 sutras/609 glosses (1,827 total); independent verifier approved all corrections and the final integration. 18 original locale/core/audio files preserved byte-for-byte. Full DOM/admin/locale suites, 24 additional language/mode/build cases, RTL direction tests and 19 Python tests passed; all 111 embedded recordings verified. Browser checks confirmed German and Chinese rendering, Persian RTL/LTR mixed content, inherited Italian notes and playback. No Arabic translator was dispatched and no Arabic files/locale exist. Mobile viewport checks were not completed after the preview server was interrupted by user steering; desktop and DOM direction checks were completed. No commit/push.
