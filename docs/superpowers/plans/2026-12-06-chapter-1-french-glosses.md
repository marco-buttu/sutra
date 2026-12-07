# French word glossaries for chapter 1

Approved scope: translate only the individual word meanings in chapter 1, then handle chapter 2 separately. Italian remains the editorial reference; hidden full meanings, explanations and description inherit Italian via the established `detailsLocale` model. Shared Sanskrit/audio remain unchanged. No commit or push.

- [x] Translate all 51 glossaries, retain all Sanskrit terms/IDs, and add French chapter interface messages.
- [x] Enable `fr` only for chapter 1; test French selection, English links, Italian hidden notes and fallback on the untranslated chapter 2.
- [x] Independently review translation; build and run existing regression suites; inspect desktop presentation.

Verification: independent review of all 51 glossaries found one naturalness issue (smṛtayaḥ: souvenirs), corrected. Build, DOM/admin/locale tests and 18 Python tests passed; embedded recordings verified. Browser confirmed French interface/glosses, Italian study notes with lang=it, and playback. No CSS or runtime changes were needed. No commit/push.
