# Spanish and German home UI review

Date: 2026-12-07.

## Scope

Completed the missing Spanish and German strings in `cover`, `home`, `continuous`, `verification`, `audio` and `errors`, using the complete Italian UI as the source. Each locale gained 68 keys, including `cover.authorSeparator` (`y` / `und`) and `verification.untranslatedMeaning`.

Coverage includes author and voice labels, chapter and sutra counts, study and continuous-recitation descriptions, selection/range controls, start/pause/resume/stop controls, playback and replay states, bell and practice-pause states, completion and empty-selection messages, self-test prompts and solutions, audio-position labels and all playback/data errors.

The important note is translated even though it is hidden on the home page. Both versions preserve `Guruji Vijay Kumar`, the literal `Vijay Kumar` substring used for the link, and the signature `-- Marco Buttu`.

## Meaning and interaction checks

- Spanish `Repetir en bucle` and German `In Endlosschleife wiederholen` describe repeating the selected sequence.
- Spanish `Repetir una vez` and German `Noch einmal abspielen` describe replaying the current sutra once.
- Practice pauses are labeled `Pausa para practicar` / `Pause zum Üben`; before/after states and suspended countdown states are distinct from paused audio.
- Self-tests use `Autoevaluación` / `Selbsttest`; hint and solution controls remain separate.
- The Italian-only full meaning has an explicit localized notice in both languages.

## Verification

A before/after object comparison confirms every pre-existing UI string was preserved, including chapter and pronunciation text. All Italian-source keys in the six requested sections are present. For every source key, the multiset of `{placeholder}` names is identical in the translation. Both files parse as JSON; neither contains U+2019. Attribution substrings and signature were checked explicitly.

Only `content/locales/es/ui.json`, `content/locales/de/ui.json` and this report were changed in this follow-up. No chapter JSON, build output or commits were created. Verification was structural and editorial; browser layout and audio behavior were not exercised in this subtask.
