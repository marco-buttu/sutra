# Italian and English pronunciation aids

Scope: all 106 sutras (51 + 55) in each language, their initial cues and every word hint. Only pronunciation fields changed in chapter data; each UI adds a localized help label and convention legend.

## Method

Generated each aid from the canonical Sanskrit in the shared source snapshot, not from the imperfect neutral pronunciation. Sanskrit whitespace determines word tokens; existing Sanskrit compound hyphens remain inside a single word. Aspirated stop digraphs and ai/au stay indivisible when adding syllable breaks. Consonant clusters receive readable divisions; these divisions are learning cues, not a claim about metrical analysis or stress.

Initial cues are the complete first canonical word. Every hint array now contains exactly one guide per canonical word, and joining it with spaces reproduces the full pronunciation. This repairs the inherited split compounds in 1.04, 1.08, 1.09 and 1.14 and merged words in 1.50.

Italian uses contextual ci/c and gi/g for Sanskrit c/j, scia/sce/sci etc. for ś before vowels, and sh for ś before consonants or at word end. The legend explicitly defines sh. Velar g becomes gh before e/i or a y rendered as i, including vairāgyam → vai-raa-ghiam. Thus yogaś ends io-gash, kleśa becomes kle-scia, and īśvara starts ii-shva. y normally becomes Italian consonantal i, with y retained before i/ī to avoid unreadable iii sequences. Long ā/ī/ū become aa/ii/uu. Final c and j are explicitly defined as the soft sounds, including the affricate cluster in anavacchedāt.

English uses uh for short a, aa/ee/oo for ā/ī/ū, ay/oh for pure long e/o (the legend forbids the English glide), ai/ow for ai/au and familiar ch/j/sh for c/j/ś. ṅ/ñ become ng/ny, with their approximate values explained.

Both guides use superscript ʰ to show aspiration immediately after the stop, avoiding silent Italian h and English th/ph readings. ṣ remains distinct from ś and s; ṭ/ḍ/ṇ and syllabic ṛ also remain explicit. Italian retains ṅ and ñ. Every residual sign has an explanation in the localized legend. No stress accents were invented.

## Sources consulted

- [Learn Sanskrit: other consonants](https://learnsanskrit.org/sounds/consonants/other/): articulation and non-equivalence of the sibilants, semivowels and h.
- [Learn Sanskrit: simple vowels](https://learnsanskrit.org/sounds/vowels/simple/): vowel length and syllabic ṛ.
- [Learn Sanskrit: compound vowels](https://learnsanskrit.org/sounds/vowels/compound/): pure e/o and diphthongs.
- [Learn Sanskrit: stops and nasals](https://learnsanskrit.org/sounds/consonants/stops/): articulation places.
- [Learn Sanskrit: voice and aspiration](https://learnsanskrit.org/sounds/consonants/voice/): aspiration and voiced/unvoiced distinctions.

The language-specific respellings are editorial approximations inferred from these articulatory descriptions, not spellings prescribed by the source.

## Verification and limits

A JSON comparison against HEAD confirmed that every chapter field other than pronunciation, initialPronunciation and hintPronunciations is identical. All 212 entries have the canonical whitespace token count, exact full-guide/hint agreement and matching first-word initial cues. Every aid was inspected in a complete printed inventory, with targeted checks for compounds, aspirates, ś contexts, hard g and length. No U+2019 was introduced.

This is a systematic text review, not a native Sanskrit recitation certification. Audio was not altered or audited against every written cue. Retroflexes, syllabic ṛ, breathy voiced stops, nasal assimilation and palatal consonants cannot be made exact through ordinary Italian or English spelling; the legend explicitly directs learners to the audio. Retained signs prevent false equivalence. Traditional and regional jñ/ṛ realizations may differ. The guides make no promise of metrical or stress transcription.
