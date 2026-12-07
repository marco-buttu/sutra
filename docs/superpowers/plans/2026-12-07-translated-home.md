# Translated home and hidden attribution note

User requested translating the home into the six published target languages and moving the Important note to the hidden home. Italian remains editorial source; English remains visitor default. Preserve all chapter translations, pronunciation aids, recordings and credits. Use the existing language menu and study-notes URL.

- [x] Translate every home/interface message in EN/FR, ES/DE and ZH/FA groups, preserving placeholders and linked Vijay Kumar attribution.
- [x] Enable requested locale on home, retain it through chapter/home navigation, localize author separator and render note only with approfondimenti=1.
- [x] Mark inherited Italian meanings in hidden self-test with their actual language/direction and a translated notice.
- [x] Require all source UI keys and matching placeholders in validation; cover missing-home-key and incorrect-placeholder failures.
- [x] Test all seven homes, public/hidden and normal/embedded (28 cases), runtime controls, links and notes; run existing suites and independent review; check mobile layouts.

Validation: all DOM suites passed, 21 Python tests passed, embedded build contains all 111 recordings. Browser checks at 390px covered English public home, German playback controls and Persian public/hidden home with expanded attribution; no horizontal overflow. Independent review found no concrete remaining issues. No commit or push requested.
