# English for chapter 1

Approved scope: one static site; Italian is the source/default; English is available for chapter 1 only. Translate all 51 word glossaries, meanings, explanations and the chapter description; translate the chapter interface. Sanskrit, invocation and recordings remain shared. Home and chapter 2 remain Italian.

Use the existing locale JSON structure, adding an English chapter and shared interface strings. A requested language in `?lang=en#chapter=1` selects English where a complete translation exists. On other routes the entire page uses Italian, with a bilingual notice when English was requested. Language links retain route and the details query; only available languages can be selected. Keep the requested language when navigating between routes so returning to chapter 1 restores English.

Alternatives: separate HTML copies duplicate behavior and maintenance; per-language paths add routing/build work without benefit for this phase. Locale data plus a query parameter reuses the current application and works on GitHub Pages and the embedded file.

Pronunciation: retain the existing syllabified learning-guide convention, use English `ch`/`sh` spellings and replace the Italian-only guides for 1.1/1.2. Keep the audio as the pronunciation reference and check hint alignment. No Italian interpretation is silently revised in the translation.

Changes stay local for review; no commit or push is included.
