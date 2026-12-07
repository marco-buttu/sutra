# German translation report

Scope completed in exactly four authorized repository files:

- `content/locales/de/chapter_1.json`: 51 sutras, 283 word glosses.
- `content/locales/de/chapter_2.json`: 55 sutras, 326 word glosses.
- `content/locales/de/ui.json`: all 32 current Spanish-locale UI values/keys represented in German.
- `content/locales/de/source-revisions.json`: SHA-256 values of both current Italian chapter source files.

Total: 106 sutras, 609 glosses. No commits or pushes.

## Editorial choices

- `citta`, `cittam`, `manas`: Geist; mental movements and modifications follow the contextual Italian glosses.
- `puruṣa`: reines Bewusstsein; `cetana`: Bewusstsein. The witness/seer remains der Sehende / der Zeuge, retaining the source distinction.
- `vṛtti`: Bewegungen des Geistes / mentale Bewegung; where Italian describes general activity, manifestations or respiratory modality, the corresponding contextual German is retained.
- `nirodha`: Zur-Ruhe-Kommen / Aufhören, matching the source contextual wording.
- `vairāgya`: Nichtanhaften; `rāga`: Anhaften; `aparigraha`: Nichtanhaften an Besitz.
- `samādhi`, `samāpatti`: meditative Versenkung; the object-specific gloss in 1.17 retains Samādhi and explicitly explains object cognition.
- `prajñā`: unterscheidende Erkenntnis / Weisheit in 1.20 and 2.27, intuitive Erkenntnis / Weisheit in 1.48, following the different Italian source glosses.
- `viveka`: Unterscheidungsvermögen; `viveka khyāti`: unterscheidende Erkenntnis.
- `kleśa`: leidbringende Faktoren; `duḥkha`: Leid. These remain distinct.
- `svādhyāya`: Studium der heiligen Schriften, Rezitation und Selbsterforschung; neither the scriptural nor the self-study component is discarded.
- `brahmacarya`: Enthaltsamkeit, auf das Absolute ausgerichtete Lebensführung; both source alternatives are retained.
- `praṇidhāna`: Hingabe, Sichanvertrauen; this gives natural German for devotion/surrender.
- `pūrvaḥ` / `pūrvakaḥ`: auf ... folgend. This expresses being preceded by something naturally in German without reversing the temporal relation.

## Preservation and checks

Python validation confirmed JSON parsing, all source sutra IDs, exactly matching ordered Sanskrit term arrays, exact per-sutra key sets, nonempty German glosses, and all original pronunciation/hint values. The sole authorized pronunciation exception is chapter 1, sutras 1.1–1.2, which copy the neutral French pronunciation, initial pronunciation and hints exactly.

Both chapter titles remain the source Sanskrit titles. Descriptions, full meanings and explanations are null; `detailsLocale` is `it`. Subtitle is Wortbedeutungen. UI metadata is `de` / Deutsch, and the home fallback notice explicitly states that the page is in Italian and chapters can be read in German.

All Spanish UI key sets and interpolation placeholder sets match. Both source hashes were recomputed and checked. No curly/modifier apostrophes were introduced; ordinary German umlauts and Sanskrit diacritics are preserved.

## Interpretive limits for independent review

No substantive departure from the Italian interpretations was intended. Context-sensitive uses of vṛtti, prajñā, sukha and guṇa intentionally vary when the Italian varies. In 1.44–1.47, subtile Betrachtung conveys the source's subtle reflection without describing reflection itself as subtle matter; in 2.19, the identification of liṅga mātra with intellect/mahat is retained as supplied rather than adjudicated. Review should assess naturalness and these contextual distinctions. No browser/runtime verification was performed by the translator; integration and independent review belong to the parent task.

## Independent review corrections

All nine scoped correction groups were accepted, affecting 15 glosses. No proposed form required rejection or a different grammatical equivalent. Changes preserve the Italian interpretations while clarifying lexical scope, technical distinctions and German usage.

| Sutra and term | Previous gloss | Corrected gloss |
|---|---|---|
| sutra_1_02 `nirodhaḥ` | Stilllegung | Zur-Ruhe-Kommen |
| sutra_1_07 `āgamāḥ` | maßgebliche Überlieferung | glaubwürdiges Zeugnis |
| sutra_1_12 `nirodhaḥ` | Stilllegung, Aufhören | Zur-Ruhe-Kommen, Aufhören |
| sutra_1_40 `parama` | höchst, größt | das Höchste, das Größte |
| sutra_1_44 `savicārā` | mit feinstofflicher Betrachtung | mit subtiler Betrachtung |
| sutra_1_44 `nirvicārā` | ohne feinstoffliche Betrachtung | ohne subtile Betrachtung |
| sutra_1_47 `nirvicāra` | ohne feinstoffliche Betrachtung | ohne subtile Betrachtung |
| sutra_2_01 `svādhyāya` | Studium der heiligen Schriften, Rezitation und Selbststudium | Studium der heiligen Schriften, Rezitation und Selbsterforschung |
| sutra_2_10 `sūkṣmāḥ` | feinstofflich | subtil, kaum wahrnehmbar |
| sutra_2_19 `viśeṣa` | besonders, differenziert | spezifisch, differenziert |
| sutra_2_19 `aviśeṣa` | nicht besonders, undifferenziert | unspezifisch, undifferenziert |
| sutra_2_23 `sva` | das Besessene, das Gesehene | der Besitz, das Gesehene |
| sutra_2_32 `svādhyāya` | Studium der heiligen Schriften, Rezitation und Selbststudium | Studium der heiligen Schriften, Rezitation und Selbsterforschung |
| sutra_2_44 `svādhyāyāt` | aus dem Studium der heiligen Schriften, der Rezitation und dem Selbststudium | aus dem Studium der heiligen Schriften, der Rezitation und der Selbsterforschung |
| sutra_2_53 `dhāraṇāsu` | für die Konzentrationen | für die Konzentrationsübungen |

Validation after correction: only these 15 word-meaning values changed; all other chapter values are unchanged. Both JSON files parse; IDs, term order and counts remain 51/283 and 55/326. UI and source revisions were not modified.
