# Pronunciation integration review

All 106 sutras across seven locales were reviewed as native-reader aids. Three locale groups adapted directly from the canonical Sanskrit, with a separate independent reviewer. Only pronunciation, initialPronunciation and hintPronunciations changed in chapter records. Sanskrit, glosses, full meanings, explanations and audio remain unchanged.

Corrections during review:
- Italian final and preconsonantal ś uses sh rather than sc, which would suggest a velar sound to Italian readers. Before vowels contextual sc/sci remains, including kle-scia.
- English legend specifies tapped/rolled r and unaspirated plain k/t/p.
- German legend specifies unaspirated plain k/t/p and retention of final voiced b/d/g.

All 742 guide records preserve canonical token alignment, and their progressive hints join exactly to the displayed guide. Canonical compounds stay within a token. Protected non-pronunciation fields were compared against HEAD in all 14 chapter files. Source hashes were refreshed after the Italian pronunciation-only changes.

Checks passed: build/content validation (106 sutras, seven locales, 111 recordings), pronunciation DOM regressions across both chapters/seven locales/normal and embedded builds, existing smoke/locale/additional-locale/RTL/menu/admin tests, 19 Python tests, embedded-recording validation, and diff whitespace checks. Mobile browser inspection at 390px confirmed Italian kle-scia and Persian legend direction/readable LTR aids without overflow.

These remain approximate learning aids, with explicit localized conventions for vowel length, aspiration and retained Sanskrit symbols. Textual and structural review does not constitute native-reader certification or a comparison of every guide with the singer's recording.
