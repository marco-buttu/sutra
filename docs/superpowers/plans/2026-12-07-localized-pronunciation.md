# Localized pronunciation guides

User approved reviewing pronunciation in both chapters, adapting it for each published language rather than exposing IAST as a practical native-reader guide. Preserve Sanskrit, translations and recordings. Keep the public guide directly below Sanskrit.

Use canonical Sanskrit as input: inherited guides contain inconsistent syllables and compound/token grouping. Use familiar local spelling for common sounds; explain retained special symbols for sounds with no exact local equivalent. Keep Latin guides LTR, including Persian and Chinese, with localized instructions. Add a closed pronunciation legend once per chapter. These are approximate learning aids, not IPA or a transcription of every detail of the singer's performance.

Translation groups: IT/EN, FR/ES/DE, ZH/FA. Parent integrates UI, checks untouched non-pronunciation content and hint alignment, runs builds and DOM regressions, and requests independent review. No commit/push requested.

- [x] Review all 106 guides in every language and synchronize initial/progressive hints.
- [x] Add localized legend and document conventions.
- [x] Build, check pronunciation regression, existing UI/RTL/editor tests, and independent review.

Validation: 742 guides checked against canonical token counts and unchanged protected content; all DOM suites and embedded verification passed; 19 Python/editor tests passed. Independent review resolved Italian preconsonantal/final ś spelling and English/German legend gaps. Browser inspection at 390px confirmed Italian 1.24 kle-scia and Persian chapter 2 legend RTL with guide LTR, without horizontal overflow. Audio comparison of all recordings and native-reader certification were not performed.
