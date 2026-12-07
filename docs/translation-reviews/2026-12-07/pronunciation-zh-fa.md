# Chinese and Persian pronunciation aids

Date: 2026-12-07
Scope: all 106 sutras in chapters 1 and 2, separately for `zh-CN` and `fa`.

## Method

The Sanskrit field in the shared content is the authority. Each aid was derived from its Sanskrit whitespace tokens; pre-existing aid strings were not treated as phonetic authority. Sanskrit compound hyphens are retained, without inventing syllables or adding vowels to consonant clusters. Every sutra has exactly one hint per Sanskrit whitespace token, its initial aid equals the first hint, and the full aid equals the hints joined with spaces. Thus compound words remain a single hint even when the previous aid split them incorrectly.

Chinese uses an explicitly explained Latin convention informed by familiar pinyin letters: Sanskrit c/ch become j/q, j/jh become dj/djh, ś becomes x and ṣ becomes sh. These are approximate cues, not assertions that Mandarin and Sanskrit have identical articulations. The Chinese help distinguishes Sanskrit voicing from Mandarin g/d/b, unaspirated k/t/p from their pinyin readings, the special reading of i after sh, and Sanskrit u from pinyin ü. It also explains that this notation has no Mandarin tones. Examples: 1.01 `atha yogaanuxaasanam`; 1.02 `yogax jitta-vṛtti-nirodhaḥ`.

Persian uses a Latin aid with a Persian explanation: c/ch become ch/chh, ś becomes sh, and j remains j. The help gives Persian letter comparisons for ch/j/sh/y, but explicitly distinguishes aspirated kh/gh/th/dh/ph from Persian خ/غ/ث/ذ/ف. It explains the short Sanskrit central a, short i/u versus their long counterparts, and Sanskrit e/o length. Examples: 1.01 `atha yogaanushaasanam`; 1.02 `yogash chitta-vṛtti-nirodhaḥ`.

Both conventions use aa/ii/uu for vowel length and ng/ny for the relevant nasals. Sanskrit ṛ, ṭ, ḍ, ṇ, nasal ṁ and final ḥ remain visible and receive localized explanations; Persian also retains ṣ rather than collapsing its distinction with ś. Both guides explain adjacent consonants, doubled consonants, nasal adaptation, and the need to use audio for sounds without an equivalent. All aid strings remain Latin and work with the existing left-to-right pronunciation rendering inside the Persian page.

## Sources checked

- [Learn Sanskrit: vowels](https://www.learnsanskrit.org/guide/sounds/vowels/): vowel length, inherently long compound vowels, syllabic ṛ and the difference between short a and long ā.
- [Learn Sanskrit: consonants](https://www.learnsanskrit.org/guide/sounds/consonants/): separate aspiration and voicing contrasts, consonant classes, distinct ś/ṣ/s.
- [Wenlin Institute pronunciation guide](https://guide.wenlininstitute.org/wenlin4.3/Pronunciation): Mandarin j/q/x versus retroflex sounds, the special pinyin i, and unvoiced Mandarin b/d/g.
- [University of Texas Persian Online: phonology](https://sites.la.utexas.edu/persian_online_resources/phonology/): Persian vowel inventory and the difficulty of importing Sanskrit-style short/long i/u distinctions into familiar Persian vowels.

These sources support the sound distinctions. The particular learner notation is an editorial aid created for this app, not a standardized Chinese or Persian Sanskrit romanization system.

## Verification and limits

A structural check passed for all 212 localized sutra entries: token counts, joined hints, matching initials, absence of typographic apostrophes, and unchanged non-pronunciation chapter data compared with Git HEAD. All 106 pronunciation strings changed in each locale. Cases 1.04, 1.08 and 1.50 were inspected for canonical token alignment.

No meanings, word meanings, explanations, Sanskrit text, or audio were edited. These are language-adapted reading aids, not a substitute for a Sanskrit teacher or recording. No independent native-reader review or acoustic comparison with the recordings has been performed; the notation should not be presented as certified native-language phonetic transcription. Renderer and full-project checks are handled by the integrating agent.
