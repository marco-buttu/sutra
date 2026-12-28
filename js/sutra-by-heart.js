(() => {
  "use strict";

  const app = document.querySelector("#app");
  const data = window.SUTRA_BY_HEART_DATA;
  if (!data) {
    app.textContent = "Application data is unavailable.";
    return;
  }

  const catalog = data.catalog;
  const showDetails = /\/full(?:\/index\.html)?\/?$/.test(window.location.pathname);
  const sourceLocale = catalog.sourceLocale;
  const sourceLocaleData = data.locales[sourceLocale];
  const sourceUi = sourceLocaleData.ui;
  const requestedLanguage = new URLSearchParams(window.location.search).get("lang");
  const requestedLocale = catalog.supportedLocales.includes(requestedLanguage)
    ? requestedLanguage : catalog.defaultLocale;
  let currentLocale = sourceLocale;
  let currentLocaleData = sourceLocaleData;
  let currentUi = sourceUi;
  const player = new Audio();
  const voiceId = catalog.defaultVoiceId;
  const voiceAudio = data.audioManifest.voices.find(
    (voice) => voice.voiceId === voiceId
  );
  const audioByChapter = new Map(
    voiceAudio.chapters.map((chapter) => [chapter.chapterId, chapter])
  );
  const coreSutraById = new Map(data.sutras.map((sutra) => [sutra.id, sutra]));

  let playbackMode = "idle";
  let activeButton = null;
  let sequenceState = null;
  let sequenceUi = null;
  let audioRequestId = 0;
  let cancelPlayRequest = null;
  let cancelMetadataLoad = null;
  const audioLoadTimeoutMilliseconds = 30000;

  player.preload = "metadata";

  function valueAtPath(object, path) {
    return path.split(".").reduce(
      (value, key) => (value && key in value ? value[key] : undefined),
      object
    );
  }

  function message(path, values = {}) {
    const template = valueAtPath(currentUi, path) ?? valueAtPath(sourceUi, path) ?? path;
    return Object.entries(values).reduce(
      (value, [key, replacement]) => value.replaceAll(`{${key}}`, String(replacement)),
      template
    );
  }

  function localizedChapterById(localeData, chapterId) {
    return localeData.chapters.find((chapter) => chapter.chapterId === chapterId);
  }

  function buildChapters() {
    return data.chapters
      .slice()
      .sort((left, right) => left.number - right.number)
      .map((coreChapter) => {
        const fallback = localizedChapterById(sourceLocaleData, coreChapter.id);
        const localized = localizedChapterById(currentLocaleData, coreChapter.id) || fallback;
        const fallbackSutras = new Map(
          fallback.sutras.map((sutra) => [sutra.sutraId, sutra])
        );
        const localizedSutras = new Map(
          localized.sutras.map((sutra) => [sutra.sutraId, sutra])
        );
        const chapterAudio = audioByChapter.get(coreChapter.id);
        const sutras = coreChapter.sutraIds.map((identifier) => {
          const core = coreSutraById.get(identifier);
          const fallbackContent = fallbackSutras.get(identifier);
          const localizedContent = localizedSutras.get(identifier) || fallbackContent;
          return {
            ...core,
            ...fallbackContent,
            ...localizedContent,
            meaning: localizedContent.meaning ?? fallbackContent.meaning,
            explanation: localizedContent.explanation ?? fallbackContent.explanation,
            detailsLocale: localized.detailsLocale || localized.locale,
            audio: chapterAudio.sutras[identifier]
          };
        });
        return {
          ...coreChapter,
          ...fallback,
          ...localized,
          description: localized.description ?? fallback.description,
          count: sutras.length,
          openingAudio: chapterAudio.opening,
          closingAudio: chapterAudio.closing,
          sutras
        };
      });
  }

  let chapters = buildChapters();
  const restartCueAudio = data.audioManifest.restartCue;

  document.documentElement.lang = currentLocale;
  document.title = message("metadata.pageTitle");

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function textDirection(locale) {
    return data.locales[locale]?.ui.metadata.direction === "rtl" ? "rtl" : "ltr";
  }

  function chapterLabel(chapter) {
    return `${message("home.chapterLabel", {chapter: chapter.number})} · ${chapter.title}`;
  }

  function audioButton(source, label) {
    return `
      <button class="audio-button" type="button"
        data-audio="${escapeHtml(source)}"
        aria-label="${escapeHtml(label)}"
        aria-pressed="false">
        <span class="audio-icon" aria-hidden="true"></span>
        <span class="audio-label">${escapeHtml(message("audio.play"))}</span>
      </button>`;
  }

  function homeCreditsMarkup() {
    const credits = catalog.credits;
    const voiceLink = `<a href="${escapeHtml(credits.voiceUrl)}" dir="auto" target="_blank" rel="noopener noreferrer">${escapeHtml(credits.voiceName)}</a>`;
    return `
      <div class="cover-credits">
        <p class="cover-credit">
          <span>${escapeHtml(message("cover.voiceLabel"))}</span>
          <span dir="auto">${escapeHtml(credits.voiceHonorific)} ${voiceLink}</span>
        </p>
        ${showDetails ? `<details class="cover-note">
          <summary>${escapeHtml(message("cover.importantNoteTitle"))}</summary>
          <p>${escapeHtml(message("cover.importantNote")).replace(escapeHtml(credits.voiceName), () => voiceLink)}</p>
        </details>` : ""}
      </div>`;
  }

  function footerMarkup() {
    const contactLink = `<a href="${escapeHtml(catalog.credits.contactUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(message("navigation.contactLabel"))}</a>`;
    return `<footer class="site-footer" lang="${escapeHtml(currentLocale)}" dir="${textDirection(currentLocale)}"><p>${escapeHtml(message("navigation.contributePrompt")).replace("{contact}", () => contactLink)}</p></footer>`;
  }

  function coverMarkup({home = false, title, count}) {
    return `
      <header class="cover ${home ? "home-cover" : "chapter-cover"}">
        <div class="cover-inner">
          <p class="kicker">${escapeHtml(message("cover.kicker"))}</p>
          <div class="cover-rule" aria-hidden="true"></div>
          <h1 dir="ltr">${escapeHtml(title)}</h1>
          ${home ? homeCreditsMarkup() : ""}
          <p class="cover-count" dir="${/\p{L}/u.test(count) ? "auto" : "ltr"}">${escapeHtml(count)}</p>
          ${languageSwitcherMarkup(home)}
        </div>
      </header>
      ${localeNoticeMarkup()}`;
  }

  function languageSwitcherMarkup(home) {
    const chapter = home ? null : chapters.find((item) => `#chapter=${item.number}` === window.location.hash);
    function languageLink(locale, primary = false) {
      const localeData = data.locales[locale];
      const name = localeData.ui.metadata.languageName || locale;
      const available = home || locale === sourceLocale || (chapter && localizedChapterById(localeData, chapter.id));
      if (!available) {
        const availability = message("navigation.languageAvailability", {
          chapters: localeData.chapters.map((item) => data.chapters.find((core) => core.id === item.chapterId).number).join(", ")
        });
        return `<span ${primary ? 'class="language-primary"' : ""} lang="${escapeHtml(locale)}" dir="auto" aria-disabled="true" title="${escapeHtml(availability)}">${escapeHtml(name)} <small lang="${escapeHtml(currentLocale)}">(${escapeHtml(availability)})</small></span>`;
      }
      const url = new URL(window.location.href);
      url.searchParams.set("lang", locale);
      return `<a ${primary ? 'class="language-primary"' : ""} href="${escapeHtml(url.href)}" lang="${escapeHtml(locale)}" dir="auto" hreflang="${escapeHtml(locale)}" ${locale === currentLocale ? 'aria-current="true"' : ""}>${escapeHtml(name)}</a>`;
    }
    const primaryLocales = ["en", "it"].filter((locale) => catalog.supportedLocales.includes(locale));
    const orderedLocales = [...new Set(["fr", "es", "zh-CN", "de", "fa", ...catalog.supportedLocales])]
      .filter((locale) => catalog.supportedLocales.includes(locale) && !primaryLocales.includes(locale));
    const secondaryActive = orderedLocales.includes(currentLocale);
    const menuLabel = secondaryActive
      ? currentUi.metadata.languageName : message("navigation.moreLanguages");
    return `
      <nav class="language-switcher" dir="ltr" aria-label="${escapeHtml(message("navigation.languageLabel"))}">
        ${primaryLocales.map((locale) => languageLink(locale, true)).join("")}
        <details class="language-menu">
          <summary class="${secondaryActive ? "is-current" : ""}" lang="${escapeHtml(currentLocale)}" dir="auto" title="${escapeHtml(message("navigation.moreLanguages"))}">
            <span class="language-menu-label">${escapeHtml(menuLabel)}</span><span aria-hidden="true">▾</span>
          </summary>
          <div class="language-options">${orderedLocales.map((locale) => languageLink(locale)).join("")}</div>
        </details>
      </nav>`;
  }

  function localeNoticeMarkup() {
    if (currentLocale === requestedLocale) return "";
    const translatedNotice = data.locales[requestedLocale].ui.navigation?.untranslatedNotice;
    return `<p class="locale-notice"><span lang="${escapeHtml(sourceLocale)}" dir="${textDirection(sourceLocale)}">${escapeHtml(sourceUi.navigation.untranslatedNotice)}</span>${translatedNotice ? `<span lang="${escapeHtml(requestedLocale)}" dir="${textDirection(requestedLocale)}">${escapeHtml(translatedNotice)}</span>` : ""}</p>`;
  }

  function verificationPanelMarkup() {
    if (!catalog.features.tests) {
      return "";
    }
    return `
      <section class="home-panel verification-panel" aria-labelledby="verification-title">
        <div class="panel-heading verification-heading">
          <h2 class="panel-title" id="verification-title">${escapeHtml(message("verification.title"))}</h2>
        </div>

        <div class="verification-controls">
          <label class="control-field verification-mode-field">
            <span>${escapeHtml(message("verification.selectionLabel"))}</span>
            <select id="verification-mode">
              <option value="all">${escapeHtml(message("verification.allOption"))}</option>
              <option value="chapter">${escapeHtml(message("verification.chapterOption"))}</option>
              <option value="range">${escapeHtml(message("verification.rangeOption"))}</option>
            </select>
          </label>

          <label class="control-field verification-chapter-field" hidden>
            <span>${escapeHtml(message("verification.chapterLabel"))}</span>
            <select id="verification-chapter">
              ${chapters.map((chapter) => `
                <option value="${chapter.number}">${escapeHtml(chapterLabel(chapter))}</option>
              `).join("")}
            </select>
          </label>

          <label class="control-field verification-start-field" hidden>
            <span>${escapeHtml(message("verification.fromLabel"))}</span>
            <select id="verification-start"></select>
          </label>

          <label class="control-field verification-end-field" hidden>
            <span>${escapeHtml(message("verification.toLabel"))}</span>
            <select id="verification-end"></select>
          </label>
        </div>

        <div class="verification-actions">
          <button class="verification-primary" id="verification-next" type="button">
            ${escapeHtml(message("verification.start"))}
          </button>
          <button class="verification-secondary" id="verification-hint" type="button" disabled>
            ${escapeHtml(message("verification.hint"))}
          </button>
          <button class="verification-secondary" id="verification-solution" type="button" disabled>
            ${escapeHtml(message("verification.showSolution"))}
          </button>
        </div>

        <p class="verification-status" id="verification-status" aria-live="polite">
          ${escapeHtml(message("verification.ready"))}
        </p>

        <div class="verification-card" id="verification-card" hidden>
          <p class="verification-number"></p>
          <div class="verification-hint" hidden>
            <p class="verification-section-label">${escapeHtml(message("verification.hintLabel"))}</p>
            <p class="verification-hint-sanskrit" dir="ltr"></p>
            <p class="verification-hint-pronunciation" dir="ltr"${showDetails ? "" : " hidden"}></p>
          </div>
          <div class="verification-solution" hidden>
            <p class="verification-section-label">${escapeHtml(message("verification.solutionLabel"))}</p>
            <p class="verification-solution-sanskrit" dir="ltr"></p>
            <p class="verification-solution-pronunciation" dir="ltr"${showDetails ? "" : " hidden"}></p>
            ${showDetails ? '<p class="verification-solution-meaning"></p>' : ""}
            <div class="verification-solution-audio"></div>
          </div>
        </div>
      </section>`;
  }

  function renderHome() {
    stopPlayback();

    const totalSutras = chapters.reduce((sum, chapter) => sum + chapter.count, 0);
    const cards = chapters.map((chapter) => `
      <button class="chapter-card ${escapeHtml(chapter.theme)}"
        type="button" data-chapter-link="${chapter.number}">
        <span class="chapter-card-content">
          <span class="chapter-index">${escapeHtml(message("home.chapterLabel", {
            chapter: String(chapter.number).padStart(2, "0")
          }))}</span>
          <strong class="chapter-card-title">${escapeHtml(chapter.title)}</strong>
          <span class="chapter-card-meta">${escapeHtml(message("home.sutraCount", {
            sutras: chapter.count
          }))}</span>
        </span>
      </button>`).join("");

    app.innerHTML = `
      ${coverMarkup({
        home: true,
        title: "Sutra by Heart",
        count: message("cover.homeCount", {
          chapters: String(chapters.length).padStart(2, "0"),
          sutras: totalSutras
        })
      })}
      <main class="home-document">
        <section class="home-panel study-panel" aria-labelledby="study-title">
          <div class="panel-heading">
            <h2 class="panel-title" id="study-title">${escapeHtml(message("home.studyTitle"))}</h2>
          </div>
          <div class="chapter-grid">${cards}</div>
        </section>

        <section class="home-panel continuous-panel" aria-labelledby="continuous-title">
          <div class="panel-heading">
            <h2 class="panel-title" id="continuous-title">${escapeHtml(message("home.continuousTitle"))}</h2>
            <p class="panel-description">${escapeHtml(message("home.continuousDescription"))}</p>
          </div>

          <div class="continuous-controls">
            <label class="control-field chapter-field">
              <span>${escapeHtml(message("continuous.chapterLabel"))}</span>
              <select id="sequence-chapter">
                ${chapters.map((chapter) => `
                  <option value="${chapter.number}">${escapeHtml(chapterLabel(chapter))}</option>
                `).join("")}
              </select>
            </label>

            <label class="control-field mode-field">
              <span>${escapeHtml(message("continuous.selectionLabel"))}</span>
              <select id="sequence-mode">
                <option value="all">${escapeHtml(message("continuous.allOption"))}</option>
                <option value="range">${escapeHtml(message("continuous.rangeOption"))}</option>
              </select>
            </label>

            <label class="control-field" id="sequence-start-field" hidden>
              <span>${escapeHtml(message("continuous.fromLabel"))}</span>
              <select id="sequence-start"></select>
            </label>

            <label class="control-field" id="sequence-end-field" hidden>
              <span>${escapeHtml(message("continuous.toLabel"))}</span>
              <select id="sequence-end"></select>
            </label>

            <div class="continuous-options">
              <label class="repeat-control">
                <input id="sequence-repeat" type="checkbox" checked>
                <span>${escapeHtml(message("continuous.repeatLabel"))}</span>
              </label>
              <label class="repeat-control">
                <input id="sequence-bell" type="checkbox" checked>
                <span>${escapeHtml(message("continuous.bellLabel"))}</span>
              </label>
              <label class="control-field pause-mode-field">
                <span>${escapeHtml(message("continuous.repetitionPauseLabel"))}</span>
                <select id="sequence-pause-mode">
                  <option value="none">${escapeHtml(message("continuous.pauseNoneOption"))}</option>
                  <option value="before">${escapeHtml(message("continuous.pauseBeforeOption"))}</option>
                  <option value="after">${escapeHtml(message("continuous.pauseAfterOption"))}</option>
                </select>
              </label>
            </div>
          </div>

          <div class="continuous-player">
            <button class="sequence-play" id="sequence-play" type="button" aria-pressed="false">
              <span class="audio-icon" aria-hidden="true"></span>
              <span class="sequence-play-label">${escapeHtml(message("continuous.start"))}</span>
            </button>
            <button class="sequence-stop" id="sequence-stop" type="button" disabled>
              ${escapeHtml(message("continuous.stop"))}
            </button>
            <button class="sequence-repeat-current" id="sequence-repeat-current" type="button" disabled>
              ${escapeHtml(message("continuous.repeatCurrent"))}
            </button>
            <p class="sequence-status" id="sequence-status" aria-live="polite">
              ${escapeHtml(message("continuous.ready"))}
            </p>
          </div>

          <div class="audio-player sequence-progress">
            ${audioSeekMarkup(message("audio.seekSequenceLabel"), "sequence-seek")}
          </div>

          <div class="sequence-current" id="sequence-current" aria-live="polite" hidden>
            <p class="sequence-current-sanskrit" dir="ltr"></p>
          </div>
        </section>

        ${verificationPanelMarkup()}
      </main>
      ${footerMarkup()}`;

    document.querySelectorAll("[data-chapter-link]").forEach((button) => {
      button.addEventListener("click", () => {
        window.location.hash = `chapter=${button.dataset.chapterLink}`;
      });
    });

    setupContinuousRecitation();
    setupVerification();
  }

  function recitationMarkup(kind, title, source, chapter) {
    const labelPath = kind === "opening" ? "audio.openingLabel" : "audio.closingLabel";
    const prefix = kind === "closing" && chapter.closingRecitationPrefix
      ? `${chapter.closingRecitationPrefix}\n`
      : "";
    const suffix = kind === "opening" && chapter.openingRecitationSuffix
      ? `\n${chapter.openingRecitationSuffix}`
      : "";
    const lines = catalog.recitationText.split("\n");
    const invocationMarkup = lines.map((line, index) => {
      const escaped = escapeHtml(line);
      return index > 0 && index < lines.length - 1 ? `<i>${escaped}</i>` : escaped;
    }).join("\n");
    return `
      <section class="recitation ${kind}">
        <div class="recitation-heading">
          <button class="recitation-toggle" type="button" aria-expanded="false" aria-controls="${kind}-recitation-text">
            <span class="recitation-title">${escapeHtml(title)}</span>
          </button>
        </div>
        ${audioProgressMarkup(source, message(labelPath, {title, chapter: chapter.title}), message("audio.seekRecitationLabel", {title, chapter: chapter.title}))}
        <p class="recitation-text" id="${kind}-recitation-text" lang="sa-Latn" dir="ltr" hidden>${escapeHtml(prefix)}${invocationMarkup}${escapeHtml(suffix)}</p>
      </section>`;
  }

  function audioProgressMarkup(source, label, seekLabel) {
    return `
      <div class="audio-player" dir="ltr">
        ${audioButton(source, label)}
        ${audioSeekMarkup(seekLabel)}
        <span class="audio-error" lang="${escapeHtml(currentLocale)}" dir="${textDirection(currentLocale)}" role="status" hidden></span>
      </div>`;
  }

  function audioSeekMarkup(label, id = "") {
    return `
      <input class="audio-seek" ${id ? `id="${escapeHtml(id)}"` : ""} type="range" min="0" max="1" step="0.01" value="0" disabled
        aria-label="${escapeHtml(label)}">
      <span class="audio-time" dir="ltr">00:00 / --:--</span>`;
  }

  function wordsMarkup(wordMeanings) {
    return wordMeanings
      .map((entry) => `<strong class="word-term" lang="sa-Latn" dir="ltr">${escapeHtml(entry.term)}</strong> = ${escapeHtml(entry.meaning)}`)
      .join("; ");
  }

  function explanationMarkup(explanation, detailsLocale) {
    if (!showDetails || !catalog.features.explanations || !explanation) {
      return "";
    }
    return `
      <details class="sutra-explanation">
        <summary>${escapeHtml(message("sutra.explanationLabel"))}</summary>
        <p class="sutra-explanation-text" lang="${escapeHtml(detailsLocale)}" dir="${textDirection(detailsLocale)}">${escapeHtml(explanation)}</p>
      </details>`;
  }

  function sutraMarkup(sutra, detailsLocale) {
    return `
      <article class="sutra" id="${escapeHtml(sutra.id)}">
        <div class="sutra-side">
          <p class="number" dir="ltr">${escapeHtml(sutra.number)}</p>
        </div>
        <div class="sutra-content">
          ${audioProgressMarkup(sutra.audio, message("sutra.playLabel", {number: sutra.number}), message("audio.seekLabel", {number: sutra.number}))}
          <p class="sanskrit" lang="sa-Latn" dir="ltr">${escapeHtml(sutra.sanskrit)}</p>
          <p class="pronunciation" dir="ltr"${showDetails ? "" : " hidden"}>${escapeHtml(sutra.pronunciation)}</p>
          <p class="words"><span class="label">${escapeHtml(message("sutra.wordsLabel"))}</span> ${wordsMarkup(sutra.wordMeanings)}</p>
          ${showDetails ? `<p class="meaning" lang="${escapeHtml(detailsLocale)}" dir="${textDirection(detailsLocale)}"><span class="label" lang="${escapeHtml(currentLocale)}" dir="auto">${escapeHtml(message("sutra.meaningLabel"))}</span> ${escapeHtml(sutra.meaning)}</p>` : ""}
          ${explanationMarkup(sutra.explanation, detailsLocale)}
        </div>
      </article>`;
  }

  function chapterIntroductionMarkup(chapter) {
    if (!showDetails || !chapter.description) {
      return "";
    }
    return `
      <section class="chapter-introduction">
        ${chapter.detailsLocale && chapter.detailsLocale !== currentLocale ? `<p class="details-locale-notice">${escapeHtml(message("chapter.untranslatedDetails"))}</p>` : ""}
        <h2 class="chapter-introduction-title">${escapeHtml(message("chapter.aboutTitle"))}</h2>
        <p class="chapter-introduction-text" lang="${escapeHtml(chapter.detailsLocale || currentLocale)}" dir="${textDirection(chapter.detailsLocale || currentLocale)}">${escapeHtml(chapter.description)}</p>
      </section>`;
  }

  function renderChapter(chapter) {
    stopPlayback();
    const chapterIndex = chapters.indexOf(chapter);
    const adjacentChapter = chapters[chapterIndex + 1] || chapters[chapterIndex - 1];

    app.innerHTML = `
      ${coverMarkup({
        title: chapter.title,
        count: message("cover.chapterCount", {
          chapter: String(chapter.number).padStart(2, "0"),
          sutras: chapter.count
        })
      })}
      <main class="chapter-document">
        <nav class="chapter-toolbar">
          <div class="chapter-toolbar-actions">
            <button class="home-button" type="button" id="home-button">${escapeHtml(message("navigation.home"))}</button>
            ${adjacentChapter ? `
              <button class="chapter-button" type="button" id="chapter-button">${escapeHtml(message("navigation.goToChapter", {
                chapter: adjacentChapter.number
              }))}</button>` : ""}
          </div>
          <p class="chapter-toolbar-note">${escapeHtml(message("navigation.chapterPosition", {
            chapter: "{chapter}",
            total: chapters.length
          })).replace("{chapter}", `<strong>${escapeHtml(chapter.number)}</strong>`)}</p>
        </nav>

        ${chapterIntroductionMarkup(chapter)}

        ${recitationMarkup(
          "opening",
          message(chapter.openingRecitationSuffix ? "chapter.openingWithChapter" : "chapter.openingRecitation"),
          chapter.openingAudio,
          chapter
        )}

        <div class="document-heading">
          <span class="document-heading-title">${escapeHtml(chapter.title)}</span>
          <span class="document-heading-detail">${escapeHtml(message("chapter.documentDetail"))}</span>
        </div>

        <div class="sutra-list">
          ${chapter.sutras.map((sutra) => sutraMarkup(sutra, chapter.detailsLocale || currentLocale)).join("")}
        </div>

        ${recitationMarkup(
          "closing",
          message(chapter.closingRecitationPrefix ? "chapter.closingWithColophon" : "chapter.closingRecitation"),
          chapter.closingAudio,
          chapter
        )}
      </main>
      ${footerMarkup()}`;

    document.querySelector("#home-button").addEventListener("click", () => {
      window.location.hash = "";
    });
    document.querySelector("#chapter-button")?.addEventListener("click", () => {
      window.location.hash = `chapter=${adjacentChapter.number}`;
    });

    document.querySelectorAll(".audio-button").forEach(setupAudioButton);
    document.querySelectorAll(".recitation").forEach((recitation) => {
      recitation.querySelector(".recitation-toggle").addEventListener("click", () => {
        setRecitationExpanded(recitation, recitation.querySelector(".recitation-text").hidden);
      });
    });
  }

  function setRecitationExpanded(recitation, expanded) {
    if (!recitation) {
      return;
    }
    recitation.querySelector(".recitation-text").hidden = !expanded;
    recitation.querySelector(".recitation-toggle").setAttribute("aria-expanded", String(expanded));
  }

  function resetAudioButton(button) {
    if (!button) {
      return;
    }
    button.classList.remove("is-playing");
    button.setAttribute("aria-pressed", "false");
    button.querySelector(".audio-label").textContent = message("audio.play");
  }

  function markAudioButtonPlaying(button) {
    button.classList.add("is-playing");
    button.setAttribute("aria-pressed", "true");
    button.querySelector(".audio-label").textContent = message("audio.pause");
  }

  // Invalidate pending work before changing the shared media element.
  function beginAudioOperation() {
    audioRequestId += 1;
    cancelPlayRequest?.();
    cancelMetadataLoad?.();
    player.muted = false;
    return audioRequestId;
  }

  function playAudio(requestId, onFailure) {
    return new Promise((resolve) => {
      let settled = false;
      const timeout = window.setTimeout(
        () => finish("failed"),
        audioLoadTimeoutMilliseconds
      );

      function finish(result) {
        if (settled) {
          return;
        }
        settled = true;
        window.clearTimeout(timeout);
        cancelPlayRequest = null;
        const current = requestId === audioRequestId;
        if (result === "failed" && current) {
          onFailure();
        }
        resolve(result === "played" && current);
      }

      cancelPlayRequest = () => finish("cancelled");
      try {
        Promise.resolve(player.play()).then(
          () => finish("played"),
          () => finish("failed")
        );
      } catch (error) {
        finish("failed");
      }
    });
  }

  function setSingleError(button, errorMessage = "") {
    const status = button?.closest(".audio-player")?.querySelector(".audio-error");
    if (status) {
      status.hidden = !errorMessage;
      status.textContent = errorMessage;
    }
  }

  function stopSingleAudio(errorMessage = "") {
    const button = activeButton;
    beginAudioOperation();
    playbackMode = "idle";
    activeButton = null;
    player.pause();
    resetAudioButton(button);
    resetAudioProgress(button);
    clearPlayerSource();
    setSingleError(button, errorMessage);
  }

  function clearPlayerSource() {
    player.removeAttribute("src");
    player.load();
  }

  function formatAudioTime(seconds) {
    const value = Math.max(0, Math.floor(seconds));
    return `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
  }

  function setupAudioSeek(range) {
    range.addEventListener("input", () => {
      const single = playbackMode === "single" && activeButton?.closest(".audio-player") === range.closest(".audio-player");
      const sequence = playbackMode === "sequence" && range.closest(".sequence-progress") && ["track", "replay"].includes(sequenceState?.phase);
      if ((!single && !sequence) || !Number.isFinite(player.duration) || player.duration <= 0) {
        return;
      }
      player.currentTime = Math.min(player.duration, Math.max(0, Number(range.value)));
      updateAudioProgress();
    });
  }

  function resetAudioProgress(button) {
    const controls = button?.closest(".audio-player");
    if (!controls) {
      return;
    }
    const range = controls.querySelector(".audio-seek");
    range.disabled = true;
    range.value = "0";
    range.removeAttribute("aria-valuetext");
    controls.querySelector(".audio-time").textContent = "00:00 / --:--";
  }

  function updateAudioProgress() {
    const sequence = playbackMode === "sequence";
    const controls = sequence ? document.querySelector(".sequence-progress") : playbackMode === "single" && activeButton?.closest(".audio-player");
    if (!controls) {
      return;
    }
    const range = controls.querySelector(".audio-seek");
    const canSeek = !sequence || ["track", "replay"].includes(sequenceState?.phase);
    const hasDuration = canSeek && Number.isFinite(player.duration) && player.duration > 0;
    range.disabled = !hasDuration;
    const current = hasDuration ? Math.min(player.duration, Math.max(0, player.currentTime || 0)) : 0;
    range.max = hasDuration ? String(player.duration) : "1";
    range.value = String(current);
    const timing = `${formatAudioTime(current)} / ${hasDuration ? formatAudioTime(player.duration) : "--:--"}`;
    range.setAttribute("aria-valuetext", timing);
    controls.querySelector(".audio-time").textContent = timing;
  }

  ["loadedmetadata", "durationchange", "timeupdate", "seeked", "emptied"].forEach((event) => {
    player.addEventListener(event, updateAudioProgress);
  });

  function stopPlayback() {
    beginAudioOperation();
    playbackMode = "idle";
    player.pause();
    resetAudioButton(activeButton);
    resetAudioProgress(activeButton);
    activeButton = null;
    if (sequenceState?.pauseTimer) {
      window.clearTimeout(sequenceState.pauseTimer);
    }
    sequenceState = null;
    sequenceUi = null;
    clearPlayerSource();
  }

  function setupAudioButton(button) {
    button.addEventListener("click", async () => {
      const source = button.dataset.audio;
      setSingleError(button);
      const onFailure = () => stopSingleAudio(message("errors.singlePlayback"));

      if (playbackMode === "single" && activeButton === button) {
        const requestId = beginAudioOperation();
        if (player.paused || player.ended) {
          if (player.ended && player.currentTime >= player.duration) {
            player.currentTime = 0;
          }
          await playAudio(requestId, onFailure);
        } else {
          player.pause();
        }
        return;
      }

      if (playbackMode === "sequence" && sequenceUi) {
        sequenceUi.stopSequence();
      }
      const requestId = beginAudioOperation();
      player.pause();
      resetAudioButton(activeButton);
      resetAudioProgress(activeButton);
      sequenceState = null;
      playbackMode = "single";
      activeButton = button;
      player.src = source;
      player.currentTime = 0;

      await playAudio(requestId, onFailure);
    });
  }

  function setupVerification() {
    const panel = document.querySelector(".verification-panel");
    if (!panel) {
      return;
    }

    const modeSelect = panel.querySelector("#verification-mode");
    const chapterField = panel.querySelector(".verification-chapter-field");
    const chapterSelect = panel.querySelector("#verification-chapter");
    const startField = panel.querySelector(".verification-start-field");
    const startSelect = panel.querySelector("#verification-start");
    const endField = panel.querySelector(".verification-end-field");
    const endSelect = panel.querySelector("#verification-end");
    const nextButton = panel.querySelector("#verification-next");
    const hintButton = panel.querySelector("#verification-hint");
    const solutionButton = panel.querySelector("#verification-solution");
    const status = panel.querySelector("#verification-status");
    const card = panel.querySelector("#verification-card");
    const number = card.querySelector(".verification-number");
    const hint = card.querySelector(".verification-hint");
    const hintSanskrit = hint.querySelector(".verification-hint-sanskrit");
    const hintPronunciation = hint.querySelector(
      ".verification-hint-pronunciation"
    );
    const solution = card.querySelector(".verification-solution");
    const solutionSanskrit = solution.querySelector(
      ".verification-solution-sanskrit"
    );
    const solutionPronunciation = solution.querySelector(
      ".verification-solution-pronunciation"
    );
    const solutionMeaning = solution.querySelector(
      ".verification-solution-meaning"
    );
    const solutionAudio = solution.querySelector(
      ".verification-solution-audio"
    );

    const verificationState = {
      currentSutra: null,
      hintCount: 0,
      lastSutraId: null
    };

    function selectedChapter() {
      return chapters.find(
        (chapter) => chapter.number === Number(chapterSelect.value)
      );
    }

    function populateRange() {
      const chapter = selectedChapter();
      const options = chapter.sutras.map((sutra, index) => (
        `<option value="${index}">${escapeHtml(sutra.number)}</option>`
      )).join("");
      startSelect.innerHTML = options;
      endSelect.innerHTML = options;
      startSelect.value = "0";
      endSelect.value = String(chapter.sutras.length - 1);
    }

    function selectedPool() {
      if (modeSelect.value === "all") {
        return chapters.flatMap((chapter) => chapter.sutras);
      }
      const sutras = selectedChapter().sutras;
      if (modeSelect.value === "chapter") {
        return sutras.slice();
      }
      return sutras.slice(
        Number(startSelect.value),
        Number(endSelect.value) + 1
      );
    }

    function progressiveHints(sutra) {
      const sanskritWords = sutra.sanskrit.trim().split(/\s+/);
      const pronunciationWords = Array.isArray(sutra.hintPronunciations)
        ? sutra.hintPronunciations
        : sutra.pronunciation.trim().split(/\s+/);
      return sanskritWords.map((sanskrit, index) => ({
        sanskrit,
        pronunciation: pronunciationWords[index] || ""
      }));
    }

    function stopVerificationAudio() {
      if (
        playbackMode === "single" &&
        activeButton &&
        panel.contains(activeButton)
      ) {
        stopSingleAudio();
      }
    }

    function resetQuestion() {
      stopVerificationAudio();
      verificationState.currentSutra = null;
      verificationState.hintCount = 0;
      card.hidden = true;
      hint.hidden = true;
      solution.hidden = true;
      hintButton.disabled = true;
      solutionButton.disabled = true;
      nextButton.textContent = message("verification.start");
      status.hidden = false;
      status.textContent = message("verification.ready");
      solutionAudio.replaceChildren();
    }

    function updateMode() {
      const showChapter = modeSelect.value !== "all";
      const showRange = modeSelect.value === "range";
      chapterField.hidden = !showChapter;
      startField.hidden = !showRange;
      endField.hidden = !showRange;
      resetQuestion();
    }

    function chooseSutra() {
      const pool = selectedPool();
      if (!pool.length) {
        resetQuestion();
        status.textContent = message("verification.noSutras");
        return;
      }

      if (playbackMode === "sequence" && sequenceUi) {
        sequenceUi.stopSequence();
      } else {
        stopVerificationAudio();
      }
      const candidates = pool.length > 1
        ? pool.filter((sutra) => sutra.id !== verificationState.lastSutraId)
        : pool;
      const sutra = candidates[Math.floor(Math.random() * candidates.length)];
      verificationState.currentSutra = sutra;
      verificationState.lastSutraId = sutra.id;
      verificationState.hintCount = 0;

      card.hidden = false;
      number.textContent = message("verification.prompt", {number: sutra.number});
      hint.hidden = true;
      hintSanskrit.textContent = "";
      hintPronunciation.textContent = "";
      solution.hidden = true;
      solutionAudio.replaceChildren();
      hintButton.disabled = false;
      solutionButton.disabled = false;
      nextButton.textContent = message("verification.next");
      status.hidden = true;
    }

    function revealHint() {
      const sutra = verificationState.currentSutra;
      if (!sutra) {
        return;
      }
      const hints = progressiveHints(sutra);
      verificationState.hintCount = Math.min(
        verificationState.hintCount + 1,
        hints.length
      );
      const revealed = hints.slice(0, verificationState.hintCount);
      hintSanskrit.textContent = revealed.map((item) => item.sanskrit).join(" ");
      hintPronunciation.textContent = revealed
        .map((item) => item.pronunciation)
        .filter(Boolean)
        .join(" ");
      hint.hidden = false;
      hintButton.disabled = verificationState.hintCount >= hints.length;
    }

    function revealSolution() {
      const sutra = verificationState.currentSutra;
      if (!sutra) {
        return;
      }
      stopVerificationAudio();
      solutionSanskrit.textContent = sutra.sanskrit;
      solutionPronunciation.textContent = sutra.pronunciation;
      if (solutionMeaning) {
        const detailsLocale = sutra.detailsLocale;
        solutionMeaning.innerHTML = `<span lang="${escapeHtml(currentLocale)}" dir="${textDirection(currentLocale)}">${escapeHtml(message("verification.meaningLabel"))}</span> <span class="verification-meaning-text" lang="${escapeHtml(detailsLocale)}" dir="${textDirection(detailsLocale)}">${escapeHtml(sutra.meaning)}</span>${detailsLocale !== currentLocale ? `<small class="verification-details-notice">${escapeHtml(message("verification.untranslatedMeaning"))}</small>` : ""}`;
      }
      solutionAudio.innerHTML = audioProgressMarkup(
        sutra.audio,
        message("verification.playLabel", {number: sutra.number}),
        message("audio.seekLabel", {number: sutra.number})
      );
      setupAudioButton(solutionAudio.querySelector(".audio-button"));
      setupAudioSeek(solutionAudio.querySelector(".audio-seek"));
      solution.hidden = false;
      hintButton.disabled = true;
      solutionButton.disabled = true;
    }

    modeSelect.addEventListener("change", updateMode);
    chapterSelect.addEventListener("change", () => {
      populateRange();
      resetQuestion();
    });
    startSelect.addEventListener("change", () => {
      if (Number(startSelect.value) > Number(endSelect.value)) {
        endSelect.value = startSelect.value;
      }
      resetQuestion();
    });
    endSelect.addEventListener("change", () => {
      if (Number(endSelect.value) < Number(startSelect.value)) {
        startSelect.value = endSelect.value;
      }
      resetQuestion();
    });
    nextButton.addEventListener("click", chooseSutra);
    hintButton.addEventListener("click", revealHint);
    solutionButton.addEventListener("click", revealSolution);

    populateRange();
    updateMode();
  }

  function setupContinuousRecitation() {
    const chapterSelect = document.querySelector("#sequence-chapter");
    const modeSelect = document.querySelector("#sequence-mode");
    const startField = document.querySelector("#sequence-start-field");
    const endField = document.querySelector("#sequence-end-field");
    const startSelect = document.querySelector("#sequence-start");
    const endSelect = document.querySelector("#sequence-end");
    const repeatInput = document.querySelector("#sequence-repeat");
    const bellInput = document.querySelector("#sequence-bell");
    const pauseModeSelect = document.querySelector("#sequence-pause-mode");
    const playButton = document.querySelector("#sequence-play");
    const playLabel = playButton.querySelector(".sequence-play-label");
    const stopButton = document.querySelector("#sequence-stop");
    const repeatCurrentButton = document.querySelector("#sequence-repeat-current");
    const status = document.querySelector("#sequence-status");
    const currentTrack = document.querySelector("#sequence-current");
    const progress = document.querySelector(".sequence-progress");
    const currentSanskrit = currentTrack.querySelector(".sequence-current-sanskrit");

    function selectedChapter() {
      return chapters.find((chapter) => chapter.number === Number(chapterSelect.value));
    }

    function populateRange() {
      const chapter = selectedChapter();
      const options = chapter.sutras.map((sutra, index) => (
        `<option value="${index}">${escapeHtml(sutra.number)}</option>`
      )).join("");
      startSelect.innerHTML = options;
      endSelect.innerHTML = options;
      startSelect.value = "0";
      endSelect.value = String(chapter.sutras.length - 1);
    }

    function setControlsDisabled(disabled) {
      chapterSelect.disabled = disabled;
      modeSelect.disabled = disabled;
      startSelect.disabled = disabled;
      endSelect.disabled = disabled;
      pauseModeSelect.disabled = disabled;
    }

    function setPlayState(state) {
      const playing = state === "playing";
      playButton.classList.toggle("is-playing", playing);
      playButton.setAttribute("aria-pressed", playing ? "true" : "false");
      playLabel.textContent =
        state === "playing" ? message("continuous.pause") :
        state === "paused" ? message("continuous.resume") :
        message("continuous.start");
    }

    function buildQueue() {
      const sutras = selectedChapter().sutras;
      if (modeSelect.value === "all") {
        return sutras.slice();
      }
      return sutras.slice(
        Number(startSelect.value),
        Number(endSelect.value) + 1
      );
    }

    function updateStatus(state) {
      if (!sequenceState) {
        return;
      }
      const track = sequenceState.queue[sequenceState.index];
      status.textContent = message("continuous.trackStatus", {
        state,
        number: track.number,
        current: sequenceState.index + 1,
        total: sequenceState.queue.length
      });
    }

    function updateReplayStatus(state) {
      if (!sequenceState?.lastCompletedTrack) {
        return;
      }
      status.textContent = message("continuous.replayStatus", {
        state,
        number: sequenceState.lastCompletedTrack.number
      });
    }

    function showCurrentTrack(track) {
      currentSanskrit.textContent = track.sanskrit;
      currentTrack.hidden = false;
      updateAudioProgress();
    }

    function hideCurrentTrack() {
      currentTrack.hidden = true;
      currentSanskrit.textContent = "";
      updateAudioProgress();
    }

    function clearPauseTimer() {
      if (sequenceState?.pauseTimer) {
        window.clearTimeout(sequenceState.pauseTimer);
        sequenceState.pauseTimer = null;
      }
    }

    function setRepeatCurrentEnabled(enabled) {
      repeatCurrentButton.disabled = !enabled;
    }

    function stopSequence(statusMessage = message("continuous.ready")) {
      beginAudioOperation();
      clearPauseTimer();
      playbackMode = "idle";
      sequenceState = null;
      player.pause();
      setPlayState("idle");
      setControlsDisabled(false);
      stopButton.disabled = true;
      setRepeatCurrentEnabled(false);
      status.textContent = statusMessage;
      hideCurrentTrack();
      resetAudioProgress(progress);
      clearPlayerSource();
    }

    async function playCurrentTrack() {
      if (!sequenceState) {
        return;
      }
      const requestId = beginAudioOperation();
      clearPauseTimer();
      sequenceState.phase = "track";
      const track = sequenceState.queue[sequenceState.index];
      showCurrentTrack(track);
      setRepeatCurrentEnabled(false);
      resetAudioProgress(progress);
      player.src = track.audio;
      player.currentTime = 0;
      await playAudio(requestId, () => {
        stopSequence(message("errors.sequenceTrack", {number: track.number}));
      });
    }

    async function playBellCue() {
      if (!sequenceState) {
        return;
      }
      const requestId = beginAudioOperation();
      clearPauseTimer();
      sequenceState.index = 0;
      sequenceState.phase = "bell";
      hideCurrentTrack();
      setRepeatCurrentEnabled(Boolean(sequenceState.lastCompletedTrack));
      status.textContent = message("continuous.bellPlaying");
      player.src = restartCueAudio;
      await playAudio(requestId, () => stopSequence(message("errors.bellCue")));
    }

    function trackDurationMilliseconds(multiplier = 1) {
      return Number.isFinite(player.duration) && player.duration > 0
        ? player.duration * 1000 * multiplier
        : 0;
    }

    function loadTrackDuration(track) {
      return new Promise((resolve, reject) => {
        let settled = false;
        const timeout = window.setTimeout(
          () => fail(new Error("Timed out loading track metadata.")),
          audioLoadTimeoutMilliseconds
        );

        function cleanup() {
          window.clearTimeout(timeout);
          player.removeEventListener("loadedmetadata", finish);
          player.removeEventListener("durationchange", finish);
          player.removeEventListener("error", onError);
          cancelMetadataLoad = null;
        }

        function finish() {
          if (settled || player.readyState < 1) {
            return;
          }
          const duration = trackDurationMilliseconds();
          if (duration > 0) {
            settled = true;
            cleanup();
            resolve(duration);
          }
        }

        function fail(error) {
          if (settled) {
            return;
          }
          settled = true;
          cleanup();
          reject(error);
        }

        function onError() {
          if (player.error) {
            fail(new Error("Unable to load track metadata."));
          }
        }

        cancelMetadataLoad = () => fail(new DOMException("Metadata load cancelled.", "AbortError"));
        player.addEventListener("loadedmetadata", finish);
        player.addEventListener("durationchange", finish);
        player.addEventListener("error", onError);
        try {
          player.src = track.audio;
          player.load();
          finish();
        } catch (error) {
          fail(error);
        }
      });
    }

    function startSequencePause(phase, durationMilliseconds) {
      if (!sequenceState) {
        return;
      }
      const track = sequenceState.queue[sequenceState.index];
      sequenceState.phase = phase;
      sequenceState.pauseRemaining = durationMilliseconds;
      sequenceState.pauseDeadline = Date.now() + durationMilliseconds;
      if (phase === "pause-before") {
        hideCurrentTrack();
      } else {
        showCurrentTrack(track);
      }
      setRepeatCurrentEnabled(Boolean(sequenceState.lastCompletedTrack));
      const activeState = sequenceState;
      const timer = window.setTimeout(() => {
        if (sequenceState !== activeState || activeState.phase !== phase || activeState.pauseTimer !== timer) {
          return;
        }
        activeState.pauseTimer = null;
        if (phase === "pause-before") {
          playCurrentTrack();
        } else {
          advanceAfterTrack();
        }
      }, durationMilliseconds);
      activeState.pauseTimer = timer;
      setPlayState("playing");
      status.textContent = message(
        phase === "pause-before" ? "continuous.pauseBefore" : "continuous.pauseAfter",
        {number: track.number}
      );
    }

    async function startBeforePause() {
      if (!sequenceState) {
        return;
      }
      const activeState = sequenceState;
      const activeIndex = activeState.index;
      const requestId = beginAudioOperation();
      const track = activeState.queue[activeIndex];
      clearPauseTimer();
      activeState.phase = "preparing-before";
      hideCurrentTrack();
      setRepeatCurrentEnabled(Boolean(activeState.lastCompletedTrack));
      status.textContent = message("continuous.pauseBefore", {number: track.number});
      try {
        const durationMilliseconds = await loadTrackDuration(track);
        if (
          sequenceState !== activeState ||
          activeState.index !== activeIndex ||
          audioRequestId !== requestId ||
          activeState.phase !== "preparing-before"
        ) {
          return;
        }
        startSequencePause("pause-before", durationMilliseconds);
      } catch (error) {
        if (sequenceState !== activeState || audioRequestId !== requestId) {
          return;
        }
        stopSequence(message("errors.sequenceTrack", {number: track.number}));
      }
    }

    async function replayLastCompletedTrack() {
      if (!sequenceState?.lastCompletedTrack) {
        return;
      }
      const allowedPhases = [
        "bell",
        "preparing-before",
        "pause-before",
        "pause-after"
      ];
      if (!allowedPhases.includes(sequenceState.phase)) {
        return;
      }

      const track = sequenceState.lastCompletedTrack;
      const returnPhase = sequenceState.phase;
      const requestId = beginAudioOperation();
      clearPauseTimer();
      sequenceState.replayReturnPhase = returnPhase;
      sequenceState.phase = "replay";
      player.pause();
      showCurrentTrack(track);
      setRepeatCurrentEnabled(false);
      resetAudioProgress(progress);
      player.src = track.audio;
      player.currentTime = 0;
      await playAudio(requestId, () => {
        stopSequence(message("errors.sequenceTrack", {number: track.number}));
      });
    }

    async function resumeAfterReplay() {
      if (!sequenceState) {
        return;
      }
      const returnPhase = sequenceState.replayReturnPhase;
      const replayDurationMilliseconds = trackDurationMilliseconds(1.1);
      sequenceState.replayReturnPhase = null;

      if (returnPhase === "pause-after") {
        if (replayDurationMilliseconds > 0) {
          startSequencePause("pause-after", replayDurationMilliseconds);
        } else {
          await advanceAfterTrack();
        }
      } else if (["preparing-before", "pause-before"].includes(returnPhase)) {
        await startBeforePause();
      } else if (returnPhase === "bell") {
        if (sequenceState.pauseMode === "before") {
          await startBeforePause();
        } else {
          await playCurrentTrack();
        }
      }
    }

    async function primeBeforePause() {
      if (!sequenceState) {
        return;
      }
      const requestId = beginAudioOperation();
      const track = sequenceState.queue[sequenceState.index];
      sequenceState.phase = "priming";
      hideCurrentTrack();
      setRepeatCurrentEnabled(false);
      player.src = track.audio;
      player.muted = true;
      const played = await playAudio(requestId, () => {
        stopSequence(message("errors.sequenceTrack", {number: track.number}));
      });
      if (!played || requestId !== audioRequestId) {
        return;
      }
      player.pause();
      player.currentTime = 0;
      player.muted = false;
      await startBeforePause();
    }

    async function startCycle({initial = false} = {}) {
      if (!sequenceState) {
        return;
      }
      sequenceState.index = 0;
      if (sequenceState.pauseMode !== "before") {
        await playCurrentTrack();
        return;
      }
      if (sequenceState.bell) {
        await playBellCue();
      } else if (initial) {
        await primeBeforePause();
      } else {
        await startBeforePause();
      }
    }

    async function advanceAfterTrack() {
      if (!sequenceState) {
        return;
      }
      if (sequenceState.index < sequenceState.queue.length - 1) {
        sequenceState.index += 1;
        if (sequenceState.pauseMode === "before") {
          await startBeforePause();
        } else {
          await playCurrentTrack();
        }
      } else if (sequenceState.repeat) {
        if (sequenceState.bell) {
          await playBellCue();
        } else {
          await startCycle();
        }
      } else {
        stopSequence(message("continuous.completed"));
      }
    }

    function pauseSequenceTimer() {
      if (!sequenceState || !sequenceState.phase.startsWith("pause-")) {
        return;
      }
      sequenceState.pauseRemaining = Math.max(
        0,
        sequenceState.pauseDeadline - Date.now()
      );
      clearPauseTimer();
      setPlayState("paused");
      status.textContent = message(
        sequenceState.phase === "pause-before"
          ? "continuous.pauseBeforePaused"
          : "continuous.pauseAfterPaused"
      );
    }

    function resumeSequenceTimer() {
      if (!sequenceState || !sequenceState.phase.startsWith("pause-")) {
        return;
      }
      startSequencePause(sequenceState.phase, sequenceState.pauseRemaining);
    }

    chapterSelect.addEventListener("change", populateRange);

    modeSelect.addEventListener("change", () => {
      const showRange = modeSelect.value === "range";
      startField.hidden = !showRange;
      endField.hidden = !showRange;
    });

    startSelect.addEventListener("change", () => {
      if (Number(startSelect.value) > Number(endSelect.value)) {
        endSelect.value = startSelect.value;
      }
    });

    endSelect.addEventListener("change", () => {
      if (Number(endSelect.value) < Number(startSelect.value)) {
        startSelect.value = endSelect.value;
      }
    });

    playButton.addEventListener("click", async () => {
      if (playbackMode === "sequence" && sequenceState) {
        if (["priming", "preparing-before"].includes(sequenceState.phase)) {
          return;
        }
        if (sequenceState.phase.startsWith("pause-")) {
          if (sequenceState.pauseTimer) {
            pauseSequenceTimer();
          } else {
            resumeSequenceTimer();
          }
          return;
        }
        const requestId = beginAudioOperation();
        if (player.paused) {
          await playAudio(requestId, () => stopSequence(message("errors.resume")));
        } else {
          player.pause();
        }
        return;
      }

      const queue = buildQueue();
      if (!queue.length) {
        status.textContent = message("continuous.noSutras");
        return;
      }

      beginAudioOperation();
      player.pause();
      resetAudioButton(activeButton);
      resetAudioProgress(activeButton);
      activeButton = null;
      playbackMode = "sequence";
      sequenceState = {
        queue,
        index: 0,
        repeat: repeatInput.checked,
        bell: bellInput.checked,
        pauseMode: pauseModeSelect.value,
        phase: "idle",
        pauseTimer: null,
        pauseRemaining: 0,
        pauseDeadline: 0,
        lastCompletedTrack: null,
        replayReturnPhase: null
      };
      setControlsDisabled(true);
      stopButton.disabled = false;
      setRepeatCurrentEnabled(false);
      await startCycle({initial: true});
    });

    stopButton.addEventListener("click", () => stopSequence());

    repeatCurrentButton.addEventListener("click", async () => {
      await replayLastCompletedTrack();
    });

    repeatInput.addEventListener("change", () => {
      if (sequenceState) {
        sequenceState.repeat = repeatInput.checked;
      }
    });

    bellInput.addEventListener("change", () => {
      if (sequenceState) {
        sequenceState.bell = bellInput.checked;
      }
    });

    sequenceUi = {
      playCurrentTrack,
      playBellCue,
      startBeforePause,
      resumeAfterReplay,
      advanceAfterTrack,
      startSequencePause,
      setPlayState,
      stopSequence,
      updateStatus,
      updateReplayStatus,
      setStatus: (value) => {
        status.textContent = value;
      }
    };
    populateRange();
  }

  player.addEventListener("play", () => {
    if (player.paused || player.ended) {
      return;
    }
    updateAudioProgress();
    if (playbackMode === "single" && activeButton) {
      markAudioButtonPlaying(activeButton);
      setRecitationExpanded(activeButton.closest(".recitation"), true);
    } else if (playbackMode === "sequence" && sequenceState && sequenceUi) {
      if (!["track", "bell", "replay"].includes(sequenceState.phase)) {
        return;
      }
      sequenceUi.setPlayState("playing");
      if (sequenceState.phase === "bell") {
        sequenceUi.setStatus(message("continuous.bellPlaying"));
      } else if (sequenceState.phase === "replay") {
        sequenceUi.updateReplayStatus(message("continuous.replayingState"));
      } else {
        sequenceUi.updateStatus(message("continuous.playingState"));
      }
    }
  });

  player.addEventListener("pause", () => {
    if (!player.paused) {
      return;
    }
    if (playbackMode === "single" && activeButton) {
      resetAudioButton(activeButton);
    } else if (
      playbackMode === "sequence" &&
      sequenceState &&
      sequenceUi &&
      !player.ended &&
      ["track", "bell", "replay"].includes(sequenceState.phase)
    ) {
      sequenceUi.setPlayState("paused");
      if (sequenceState.phase === "bell") {
        sequenceUi.setStatus(message("continuous.bellPaused"));
      } else if (sequenceState.phase === "replay") {
        sequenceUi.updateReplayStatus(message("continuous.replayPausedState"));
      } else {
        sequenceUi.updateStatus(message("continuous.pausedState"));
      }
    }
  });

  player.addEventListener("error", () => {
    if (!player.error) {
      return;
    }
    if (playbackMode === "single" && activeButton) {
      stopSingleAudio(message("errors.singlePlayback"));
    } else if (playbackMode === "sequence" && sequenceState && sequenceUi) {
      const {phase, queue, index, lastCompletedTrack} = sequenceState;
      if (phase === "bell") {
        sequenceUi.stopSequence(message("errors.bellCue"));
      } else if (["track", "replay", "priming", "pause-before"].includes(phase)) {
        const track = phase === "replay" ? lastCompletedTrack : queue[index];
        sequenceUi.stopSequence(message("errors.sequenceTrack", {number: track.number}));
      }
      // Metadata loading handles its own errors and cancellation.
    }
  });

  player.addEventListener("ended", () => {
    if (!player.ended) {
      return;
    }
    if (playbackMode === "single") {
      beginAudioOperation();
      setRecitationExpanded(activeButton?.closest(".recitation"), false);
      if (activeButton?.closest(".audio-player")) {
        resetAudioButton(activeButton);
        updateAudioProgress();
        return;
      }
      resetAudioButton(activeButton);
      activeButton = null;
      playbackMode = "idle";
    } else if (playbackMode === "sequence" && sequenceState && sequenceUi) {
      if (!["track", "bell", "replay"].includes(sequenceState.phase)) {
        return;
      }
      beginAudioOperation();
      if (sequenceState.phase === "bell") {
        sequenceState.index = 0;
        if (sequenceState.pauseMode === "before") {
          sequenceUi.startBeforePause();
        } else {
          sequenceUi.playCurrentTrack();
        }
      } else if (sequenceState.phase === "replay") {
        sequenceUi.resumeAfterReplay();
      } else if (sequenceState.phase === "track") {
        sequenceState.lastCompletedTrack = sequenceState.queue[sequenceState.index];
        const durationMilliseconds = Number.isFinite(player.duration)
          ? player.duration * 1100
          : 0;
        if (sequenceState.pauseMode === "after" && durationMilliseconds > 0) {
          sequenceUi.startSequencePause("pause-after", durationMilliseconds);
        } else {
          sequenceUi.advanceAfterTrack();
        }
      }
    }
  });

  function renderRoute() {
    stopPlayback();
    const match = window.location.hash.match(/^#chapter=(\d+)$/);
    const coreChapter = match
      ? data.chapters.find((item) => item.number === Number(match[1])) : null;
    currentLocale = !coreChapter || localizedChapterById(data.locales[requestedLocale], coreChapter.id)
      ? requestedLocale : sourceLocale;
    currentLocaleData = data.locales[currentLocale];
    currentUi = currentLocaleData.ui;
    chapters = buildChapters();
    document.documentElement.lang = currentLocale;
    document.documentElement.dir = textDirection(currentLocale);
    document.title = message("metadata.pageTitle");
    const chapter = match
      ? chapters.find((item) => item.number === Number(match[1]))
      : null;

    if (chapter) {
      renderChapter(chapter);
    } else {
      renderHome();
    }

    document.querySelectorAll(".audio-seek").forEach(setupAudioSeek);
    window.scrollTo(0, 0);
  }

  document.addEventListener("click", (event) => {
    const menu = app.querySelector(".language-menu[open]");
    if (menu && !menu.contains(event.target)) menu.open = false;
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    const menu = app.querySelector(".language-menu[open]");
    if (menu) {
      menu.open = false;
      menu.querySelector("summary").focus();
    }
  });
  window.addEventListener("hashchange", renderRoute);
  renderRoute();
})();
