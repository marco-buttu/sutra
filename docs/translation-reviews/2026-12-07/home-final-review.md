# Home translation integration review

Italian remains the editorial source. All six additional locales now contain the complete home interface, including author/voice credits, chapter cards, continuous playback, self-test, dynamic states, accessibility labels and errors. Proper names, Sanskrit, recordings and chapter content are preserved. The Important note is translated and rendered only in the hidden home, still linking Vijay Kumar to the voice-credit URL. The note starts collapsed.

Three translation groups supplied EN/FR, ES/DE and ZH/FA. A separate reviewer checked all six home translations and integration, finding no concrete remaining defects. Source placeholders are checked by name and multiplicity, and every source UI key is now mandatory in each published locale.

Home defaults to English and respects lang links in every locale. Home/chapter navigation retains language and notes mode. Persian home remains RTL, with audio and Sanskrit LTR. In hidden self-test solutions, untranslated full meanings retain Italian/LTR markup and a localized notice; the existing English chapter 1 meaning remains English.

Verification passed: 28 home DOM cases (seven locales, public/hidden, normal/embedded), runtime playback and self-test states, note absence/presence and voice link, route preservation, all prior UI/locale/RTL/menu/pronunciation/admin checks, 21 Python tests, embedded recording validation (111 recordings), and diff checks. Browser inspection at 390px confirmed English public home, German controls and Persian hidden note without horizontal overflow. Screenshots: /tmp/sutra-home-english-mobile.jpg and /tmp/sutra-home-persian-hidden-note.jpg.

No native-speaker usability testing or publication was performed. No commits or pushes in this task.
