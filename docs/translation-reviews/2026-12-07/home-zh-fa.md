# Home interface: Simplified Chinese and Persian

Date: 2026-12-07
Scope: `content/locales/zh-CN/ui.json` and `content/locales/fa/ui.json`.

Translated the missing home study, continuous recitation, self-test, audio seeking, dynamic playback status, and error strings against the complete Italian UI key set. Added localized author separators (`和`, `و`) and the important note, retaining `Guruji`, the exact linked name `Vijay Kumar`, and the signature `-- Marco Buttu`. The note remains available even when the home presentation hides it.

The whole-sequence loop labels and current-sutra replay controls are distinct: Chinese `循环播放` versus `重播当前经文`; Persian `تکرار پیوسته` versus `یک‌بار تکرار`. The interval for the learner to repeat and the paused state of that interval have separate status wording. Self-test is presented as `自测` / `خودآزمایی`, with a localized notice when the full meaning is available in Italian.

Replaced the obsolete notice that the whole page is Italian with a notice about untranslated content. Existing chapter, sutra, pronunciation-help and audio strings were preserved; the new continuous-playback seek label was added without replacing existing audio strings.

Verification: all 103 Italian source UI keys were present in each locale at the time of checking; 68 new keys were added to each. Placeholder multisets match the source for every key. Existing `chapter` and `sutra` objects match the pre-edit snapshot exactly. Both proper-name substrings are intact and no U+2019 typographic apostrophes occur. No chapter files, builds, or commits were included in this task.

The integrating agent handles rendering, Persian RTL behavior, and end-to-end UI checks. No independent native-reader review is claimed.
