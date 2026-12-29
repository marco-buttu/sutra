# Translations

Italian is the editorial source and initial editor language. English is the default for visitors. Sanskrit terms, recitation text, sutra identifiers and recordings are shared.

| Locale | Display name | Chapters | Full meanings and explanations | Direction |
| --- | --- | --- | --- | --- |
| it | Italiano | 1 and 2 | Italian source | Left to right |
| en | English | 1 and 2 | English in chapter 1; Italian inherited in chapter 2 | Left to right |
| fr | Français | 1 and 2 | Italian inherited | Left to right |
| es | Español | 1 and 2 | Italian inherited | Left to right |
| de | Deutsch | 1 and 2 | Italian inherited | Left to right |
| zh-CN | 简体中文 | 1 and 2 | Italian inherited | Left to right |
| fa | فارسی | 1 and 2 | Italian inherited | Right to left |

All seven locales cover the full home interface, playback controls, self-test, statuses and errors. Translations other than English chapter 1 cover individual word meanings and the chapter interface, with full meanings and explanations inherited from Italian. Chinese uses Simplified characters. Arabic was canceled before implementation.

## Content and availability

- `content/catalog.json` lists supported locale codes and the source/default locale.
- `content/locales/<locale>/ui.json` contains interface messages. Every interface message required by `schemas/ui.schema.json` must exist even in the source locale, and all additional source messages must be translated too. Messages must contain nonblank text; placeholder names and counts must match the source. `metadata.direction` is `rtl` for Persian and otherwise defaults to `ltr`.
- `chapter_<number>.json` contains a complete, ordered set of sutra identifiers and word glosses for that chapter. A missing chapter file means that translation is unavailable; incomplete published chapters fail validation.
- `source-revisions.json` records SHA-256 hashes of the Italian chapter files used for the translation.

A chapter with untranslated study notes declares `detailsLocale: "it"` and stores `description`, each full `meaning` and each `explanation` as `null`. The application reads these fields directly from Italian; it does not duplicate Italian text inside a translated locale or present it as translated. Study-notes mode shows a notice and marks inherited text with its own language and direction. The source chapter always retains complete content.

The local editor lists only available chapters, keeps the current chapter and sutra when switching languages where possible, and can search the selected chapter by number or Sanskrit. Chapter and sutra drafts are separate. The top bar saves or discards the active draft; changing language/chapter asks before discarding drafts, while moving between sutras preserves an unsaved chapter draft. Use Ctrl+S (Command+S on macOS) to save the active form.

Sanskrit is editable only in the source locale because it is shared. Pronunciation remains editable in each locale; progressive hints are derived from the pronunciation on save, with existing custom hints preserved if the Sanskrit and pronunciation are unchanged. Each Sanskrit word needs a corresponding pronunciation hint. A change in Sanskrit word count may require coordinated edits to pronunciation in all locales before the build can succeed. The editor allows word-gloss edits for partial translations, hides inherited note fields, and shows the source reference beside translated content; edit inherited notes in Italian. To translate the notes later, supply all translated detail fields and remove `detailsLocale` together.

A translation's review indicator compares its recorded source hash with the current Italian chapter; shared Sanskrit edits made through the editor also invalidate review markers for the affected chapter. After checking the whole chapter, use **Mark reviewed** to record its current source revision. This never translates or approves content automatically. Public and full preview links open the selected language and chapter in separate tabs.

The editor validates and rebuilds on each save. Changes made since the editor loaded are detected before writing, and a failed build restores both source files and the previous generated bundle. The **Undo last save** action restores the most recent successful editor transaction while the server is running, provided no other changes have been made. Backups remain on disk under `.editor_backups/` (up to 20 recent backup directories); they are not part of version control. Keep the server on its default loopback address: it is intended for local editing and has no user authentication.

## Links and display

Language navigation sits at the bottom of each cover: English and Italiano, followed by a menu containing Français, Español, 简体中文, Deutsch and فارسی. The menu shows the active secondary language, opens upward on home and downward beneath the compact chapter header, and closes on Escape or an outside click. All seven languages are available on the home as well as both chapters. The Important note is rendered only on the `/full/` home, translated into the selected language, with the same linked voice attribution. The full view is accessible by its direct URL and is not linked from the public view.

`?lang=de#chapter=1`, `?lang=zh-CN#chapter=2`, `?lang=fa#chapter=1` select a chapter and language. Language links retain the public or full route. The requested language survives chapter navigation. Untranslated routes use Italian and show a bilingual notice. Unknown language codes use the default. Browser-language detection and stored preferences do not override the URL.

Pronunciation guides appear below Sanskrit only in study-notes mode, using the selected locale's pronunciation field. Public chapter pages omit the guide. Continuous recitation omits pronunciation in both public and study-notes mode. Verification hints/solutions retain their pronunciation line only in study-notes mode. Guides are approximate learning aids, not IPA or an acoustic transcription of the singer. All seven languages have their own reading conventions, documented in the review reports. The pronunciation-help legend has been removed in every language at the author's request; no replacement element is shown. Italian uses contextual ci/gi/sc (kle-scia), English ch/j/sh, French tch/dj/ch and ou, Spanish ch/dj/sh, German tsch/dsch/sch and w/j. Chinese uses a pinyin-informed Latin aid with explicit exceptions; Persian uses Latin sh/ch/j with Persian instructions. Latin guides stay left to right. Sounds without exact local equivalents retain explained symbols rather than silently losing the distinction. Vowel length and aspiration are marked. Guide tokens and progressive hints follow canonical Sanskrit whitespace; compound hyphens remain inside a token. See the pronunciation review reports under docs/translation-reviews/2026-12-07/.

In Persian, the page and translated prose read right to left. Sanskrit, pronunciation, numeric references, audio timing and controls keep left-to-right direction. Inherited Italian notes remain left to right, and home/chapter navigation keeps the selected language and direction. Opening an Italian link returns to left-to-right layout. Hidden self-test solutions mark inherited Italian meanings separately and show a localized notice.

## Editorial method and review

Translate glosses with reference to Sanskrit context while preserving the Italian interpretation. Use natural target-language wording and keep terms consistent across both chapters. Preserve distinctions between mind, pure consciousness, discernment, latent impressions and meditative absorption; retain Sanskrit where a single translated equivalent would be misleading. Context can require different glosses for the same Sanskrit term.

The primary Sanskrit reference is [Pātañjalayogaśāstra with Vyāsa's commentary, GRETIL](https://gretil.sub.uni-goettingen.de/gretil/1_sanskr/6_sastra/3_phil/yoga/patyogbu.htm). Wording is translated/adapted from the project's Italian content, not copied from a modern published translation. English chapter 1 keeps the author's explanation of 1.2 as union with the whole; translations do not silently replace the author's philosophical reading.

The German, Chinese and Persian batch used a separate translator for each language and one independent verifier. Review reports record corrections and final decisions under `docs/translation-reviews/2026-12-07/`.

## Updating and checking

Playback and metadata loading have a 30-second deadline. If the browser cannot start playback or obtain a duration in time, the player restores its controls and displays a localized error. Stopping or switching playback cancels pending operations.

Edit Italian first. `python3 scripts/build.py` warns when a source hash changes while keeping the site buildable. Review the affected translation before updating its chapter hash from `sha256sum content/locales/it/chapter_1.json` (or chapter 2). The hash detects any source-file change, including formatting. If a revision file exists, its source locale, chapter identifiers and SHA-256 hashes must be valid; absent or stale hashes for published chapters in that file produce warnings, not build failures. Shared Sanskrit changes also require checking every locale's pronunciation/hints.

The build rejects duplicate JSON keys, duplicate chapter/voice identifiers, inconsistent chapter and sutra numbering, blank required text, and incomplete or ambiguous audio mappings. Each opening, closing or sutra recording must have its own MP3 file ending in `_<voiceId>.mp3`; the shared restart cue is separate. The build checks file presence and names, not whether the recordings can be decoded. It then regenerates `data/content.bundle.js`. GitHub Pages serves the static application from `index.html` and `full/index.html`; CSS, JavaScript and audio remain separate files.

Run:

```sh
python3 scripts/build.py
python3 -m unittest discover -s tests -p 'test_*.py'
npm run test:ui
npm run test:audio
npm run test:admin
npm run test:locales
npm run test:additional-locales
npm run test:rtl
npm run test:language-menu
npm run test:pronunciation
npm run test:home-locales
```

Tests cover the public and full pages, language links, chapter navigation, public pronunciation visibility, inherited Italian notes, RTL direction reset, editor saves, and content bundle generation.
