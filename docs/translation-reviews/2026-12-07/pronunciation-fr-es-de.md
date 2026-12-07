# French, Spanish and German pronunciation review

Date: 2026-12-07. Scope: 106 sutras in each locale, chapters 1 and 2 (318 localized guides).

## Approach

The canonical Sanskrit in `/tmp/sutra-pronunciation-source.json` determines the sounds and whitespace word boundaries. The old pronunciation fields were not treated as phonetic authority: they inconsistently wrote Sanskrit c as ch, omitted nasal distinctions, replaced vocalic ṛ by ri and sometimes split or merged canonical words. Each new guide has exactly one whitespace token per canonical Sanskrit token; compound hyphens remain within that token. Additional hyphens are reading aids, not an assertion about recitation timing or stress. Aspirated consonants remain a single sound unit during syllable division.

The three chapter fields `pronunciation`, `initialPronunciation` and `hintPronunciations` now use the same guide. No Sanskrit, meanings, explanations, word meanings or audio were edited.

## Local conventions

| Sound | French | Spanish | German |
| --- | --- | --- | --- |
| Sanskrit u / ū | ou / oû | u / uu | u / uu |
| ā / ī | â / î | aa / ii | aa / ii |
| e / o, inherently long | é / ô | ee / oo | ee / oo |
| ś | ch | sh, explained using show | sch |
| c / ch | tch / tchh | ch / chh | tsch / tschh |
| j / jh | dj / djh | dj / djh, explained using English jazz | dsch / dschh |
| ñ / ṅ | gn / ng | ñ / ng | nj / ng |
| y / v | y / v | y / v, both explained | j / w |

French intervocalic s is written ss to avoid the ordinary z reading. Its legend explicitly excludes silent letters and French vowel nasalization. All guides explain r, hard g, unvoiced s, diphthongs, longer vowels and consonant duration; the French legend exempts spelling ss from the duration rule. Aspiration is explained as extra breath, including that ph does not mean f.

The residual signs ṛ, ṭ, ḍ, ṇ and ṣ are intentional: the localized legend gives an approximate ri cue for vocalic r and explains the curled-tongue consonants, including the sh/ch/sch-like ṣ. This preserves a distinction that native spelling alone would erase. ṁ and ṃ indicate nasal resonance; ḥ indicates a final breath. The legends describe a practical first reading, with audio as the reference. They do not promise to transcribe every contextual nasal realization, visarga echo, regional pronunciation, or chanting tradition.

Each locale's `ui.sutra` has localized `pronunciationHelpLabel` and `pronunciationHelp` strings. Legends use straight apostrophes.

## Sources checked

Primary educational explanations were checked against Learn Sanskrit's [consonants](https://www.learnsanskrit.org/guide/core/consonants/), [short and long vowels](https://www.learnsanskrit.org/guide/core/short-and-long-vowels/) and [anusvāra and visarga](https://learnsanskrit.org/guide/core/anusvara-and-visarga/). These support the Sanskrit distinctions; the native spelling approximations are editorial conventions, not a claimed official French, Spanish or German phonetic system.

## Verification and limits

- All 318 sutras have one guide token per canonical Sanskrit whitespace token.
- All 318 hint arrays join exactly to the displayed guide; all initial guides equal the first token.
- Before/after object comparisons confirm that only the three authorized chapter fields changed.
- All nine JSON files parse; no U+2019 was introduced in these files.
- Representative checks include 1.01, 1.02, compound words in 1.04 and 1.08, aspirated c in 1.26 and 2.49, and the two separate Sanskrit tokens in 1.50.

These are approximate reading guides reviewed systematically, not a listening audit against 318 recordings or native-speaker certification. No meanings were reviewed as part of this change.
