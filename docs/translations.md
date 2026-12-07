# Translations

Italian is the editorial source and default language. Sanskrit terms, recitation text, sutra identifiers and recordings are shared.

| Locale | Display name | Chapters | Full meanings and explanations | Direction |
| --- | --- | --- | --- | --- |
| it | Italiano | 1 and 2 | Italian source | Left to right |
| en | English | 1 and 2 | English in chapter 1; Italian inherited in chapter 2 | Left to right |
| fr | Français | 1 and 2 | Italian inherited | Left to right |
| es | Español | 1 and 2 | Italian inherited | Left to right |
| de | Deutsch | 1 and 2 | Italian inherited | Left to right |
| zh-CN | 简体中文 | 1 and 2 | Italian inherited | Left to right |
| fa | فارسی | 1 and 2 | Italian inherited | Right to left |

Translations other than English chapter 1 cover individual word meanings and the chapter interface. Home remains Italian. Chinese uses Simplified characters. Arabic was canceled before implementation.

## Content and availability

- `content/catalog.json` lists supported locale codes and the source/default locale.
- `content/locales/<locale>/ui.json` contains interface messages. Every message used on a chapter page is required; home-only messages can wait until home is translated. `metadata.direction` is `rtl` for Persian and otherwise defaults to `ltr`.
- `chapter_<number>.json` contains a complete, ordered set of sutra identifiers and word glosses for that chapter. A missing chapter file means that translation is unavailable; incomplete published chapters fail validation.
- `source-revisions.json` records SHA-256 hashes of the Italian chapter files used for the translation.

A chapter with untranslated study notes declares `detailsLocale: "it"` and stores `description`, each full `meaning` and each `explanation` as `null`. The application reads these fields directly from Italian; it does not duplicate Italian text inside a translated locale or present it as translated. Study-notes mode shows a notice and marks inherited text with its own language and direction. The source chapter always retains complete content.

The editor lists only available chapters. It allows word-gloss edits for partial translations and disables inherited note fields; edit those in Italian. To translate the notes later, supply all translated detail fields and remove `detailsLocale` together.

## Links and display

`?lang=de#chapter=1`, `?lang=zh-CN#chapter=2`, `?lang=fa#chapter=1` select a chapter and language. Language links retain the route and `approfondimenti=1` parameter. The requested language survives chapter navigation. Untranslated routes use Italian and show a bilingual notice. Unknown language codes use the default. Browser-language detection and stored preferences do not override the URL.

Pronunciation guides appear **only in study-notes mode**, including continuous recitation and verification hints/solutions. Public pages show Sanskrit and word meanings without the phonetic line. Guides are syllabified learning aids, not IPA; recordings are the pronunciation reference. The first two Italian-specific guides of chapter 1 are replaced with neutral syllabified transliteration in the newer locales. English retains its earlier sh/ri spelling convention. Progressive hints must match the number of space-separated Sanskrit tokens.

In Persian, the page and translated prose read right to left. Sanskrit, pronunciation, numeric references, audio timing and controls keep left-to-right direction. Inherited Italian notes remain left to right, and returning to the Italian home resets page direction.

## Editorial method and review

Translate glosses with reference to Sanskrit context while preserving the Italian interpretation. Use natural target-language wording and keep terms consistent across both chapters. Preserve distinctions between mind, pure consciousness, discernment, latent impressions and meditative absorption; retain Sanskrit where a single translated equivalent would be misleading. Context can require different glosses for the same Sanskrit term.

The primary Sanskrit reference is [Pātañjalayogaśāstra with Vyāsa's commentary, GRETIL](https://gretil.sub.uni-goettingen.de/gretil/1_sanskr/6_sastra/3_phil/yoga/patyogbu.htm). Wording is translated/adapted from the project's Italian content, not copied from a modern published translation. English chapter 1 keeps the author's explanation of 1.2 as union with the whole; translations do not silently replace the author's philosophical reading.

The German, Chinese and Persian batch used a separate translator for each language and one independent verifier. Review reports record corrections and final decisions under `docs/translation-reviews/2026-12-07/`.

## Updating and checking

Edit Italian first. `python3 scripts/build.py` warns when a source hash changes while keeping the site buildable. Review the affected translation before updating its chapter hash from `sha256sum content/locales/it/chapter_1.json` (or chapter 2). The hash detects any source-file change, including formatting. Shared Sanskrit changes also require checking every locale's pronunciation/hints.

Run:

```sh
python3 scripts/build.py
python3 -m unittest discover -s tests -p 'test_*.py'
npm run test:ui
npm run test:admin
npm run test:locales
npm run test:additional-locales
npm run test:rtl
python3 tests/validate_build.py
```

Tests cover normal and embedded builds, language/details links, chapter navigation, public pronunciation visibility, inherited Italian notes, RTL direction reset, editor saves and embedded recordings.
