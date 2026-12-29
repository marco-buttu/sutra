(() => {
  "use strict";

  const byId = id => document.getElementById(id);
  const elements = {
    locale: byId("locale-select"), chapter: byId("chapter-select"), sutra: byId("sutra-select"),
    search: byId("sutra-search"), previous: byId("previous-sutra"), next: byId("next-sutra"),
    status: byId("editor-status"), changeState: byId("change-state"),
    chapterForm: byId("chapter-form"), chapterFields: byId("chapter-fields"),
    chapterTitle: byId("chapter-title"), chapterSubtitle: byId("chapter-subtitle"),
    chapterDescription: byId("chapter-description"), resetChapter: byId("reset-chapter"),
    saveChapter: byId("save-chapter"), chapterTab: byId("chapter-tab"),
    sutraForm: byId("sutra-form"), sutraFields: byId("sutra-fields"),
    sutraNumber: byId("sutra-number"), sutraTab: byId("sutra-tab"),
    sanskrit: byId("sanskrit"), pronunciation: byId("pronunciation"),
    pronunciationFeedback: byId("pronunciation-feedback"), wordList: byId("word-list"),
    wordTemplate: byId("word-row-template"), addWord: byId("add-word"),
    meaning: byId("meaning"), explanation: byId("explanation"),
    resetSutra: byId("reset-sutra"), saveSutra: byId("save-sutra"),
    reload: byId("reload-content"), undo: byId("undo-save"), review: byId("mark-reviewed"),
    reference: byId("source-reference"), editSource: byId("edit-source")
  };

  const state = {
    data: null, locale: null, chapterId: null, sutraId: null, active: "sutra",
    dirty: {sutra: false, chapter: false}, baseline: {}, busy: false
  };

  const currentChapters = () => state.data.content[state.locale];
  const currentChapter = () => currentChapters().find(chapter => chapter.id === state.chapterId);
  const currentSutra = () => currentChapter().sutras.find(sutra => sutra.id === state.sutraId);
  const hasUnsavedChanges = () => state.dirty.sutra || state.dirty.chapter;
  const localeName = locale => state.data.localeNames?.[locale] || locale.toUpperCase();
  const direction = () => state.data.localeDirections?.[state.locale] || "ltr";
  const inheritedDetails = () => Boolean(currentChapter().detailsLocale && currentChapter().detailsLocale !== state.locale);
  const words = value => value.trim().split(/\s+/).filter(Boolean);

  function setStatus(message, type = "info") {
    elements.status.textContent = message;
    elements.status.classList.toggle("is-error", type === "error");
    elements.status.classList.toggle("is-success", type === "success");
  }

  function updateControls() {
    const loaded = Boolean(state.data);
    const locked = state.busy || !loaded;
    [elements.locale, elements.chapter, elements.sutra, elements.search,
      elements.sutraTab, elements.chapterTab, elements.editSource].forEach(element => {
      element.disabled = locked;
    });
    elements.chapterFields.disabled = locked;
    elements.sutraFields.disabled = locked;
    const index = loaded ? currentChapter().sutras.findIndex(s => s.id === state.sutraId) : -1;
    elements.previous.disabled = locked || index <= 0;
    elements.next.disabled = locked || index >= currentChapter().sutras.length - 1;
    elements.reload.disabled = state.busy;
    elements.undo.disabled = locked || hasUnsavedChanges() || !state.data.undoAvailable;
    elements.review.disabled = locked || hasUnsavedChanges();
    for (const kind of ["sutra", "chapter"]) {
      const capitalized = kind[0].toUpperCase() + kind.slice(1);
      elements[`save${capitalized}`].disabled = locked || !state.dirty[kind];
      elements[`reset${capitalized}`].disabled = locked || !state.dirty[kind];
      elements[`save${capitalized}`].hidden = state.active !== kind;
      elements[`reset${capitalized}`].hidden = state.active !== kind;
      elements[`${kind}Tab`].classList.toggle("has-draft", state.dirty[kind]);
    }
    const dirty = hasUnsavedChanges();
    elements.changeState.textContent = state.busy ? "Working..." :
      dirty ? "Unsaved changes" : loaded ? "Saved" : "Not loaded";
    elements.changeState.classList.toggle("is-dirty", dirty);
  }

  function setBusy(busy) {
    state.busy = busy;
    updateControls();
    byId("editor-layout").setAttribute("aria-busy", String(busy));
  }

  function replaceOptions(select, items, valueFor, labelFor, selectedValue) {
    select.replaceChildren();
    for (const item of items) {
      const option = document.createElement("option");
      option.value = valueFor(item);
      option.textContent = labelFor(item);
      select.append(option);
    }
    select.value = selectedValue;
  }

  function renderSutraList() {
    const all = currentChapter().sutras;
    const search = elements.search.value.trim().normalize("NFC").toLocaleLowerCase();
    const matches = all.filter(sutra =>
      `${sutra.number} ${sutra.sanskrit}`.normalize("NFC").toLocaleLowerCase().includes(search)
    );
    replaceOptions(elements.sutra, matches, s => s.id, s => `${s.number}  ${s.sanskrit}`, state.sutraId);
    byId("sutra-count").textContent = search ? `${matches.length} / ${all.length}` : String(all.length);
    byId("no-results").hidden = matches.length > 0;
    elements.sutra.selectedOptions[0]?.scrollIntoView?.({block:"nearest"});
  }

  function renderSelectors() {
    replaceOptions(elements.locale, state.data.locales, locale => locale, localeName, state.locale);
    replaceOptions(elements.chapter, currentChapters(), chapter => chapter.id,
      chapter => `${chapter.number}. ${chapter.title}`, state.chapterId);
    renderSutraList();
  }

  function wordMeaningsFromForm() {
    return [...elements.wordList.querySelectorAll(".word-row")].map(row => ({
      term: row.querySelector(".word-term").value,
      meaning: row.querySelector(".word-meaning").value
    }));
  }

  function payloadFor(kind) {
    if (kind === "chapter") {
      return {locale:state.locale, chapterId:state.chapterId, title:elements.chapterTitle.value,
        subtitle:elements.chapterSubtitle.value, description:elements.chapterDescription.value};
    }
    return {locale:state.locale, sutraId:state.sutraId, sanskrit:elements.sanskrit.value,
      pronunciation:elements.pronunciation.value, wordMeanings:wordMeaningsFromForm(),
      meaning:elements.meaning.value, explanation:elements.explanation.value};
  }

  function updatePronunciationFeedback() {
    const expected = words(elements.sanskrit.value).length;
    const count = words(elements.pronunciation.value).length;
    const saved = currentSutra();
    const unchanged = elements.sanskrit.value === saved.sanskrit &&
      elements.pronunciation.value === saved.pronunciation;
    const existingHints = unchanged && saved.hintPronunciations?.length === expected;
    const valid = expected > 0 && (count === expected || existingHints);
    elements.pronunciation.setCustomValidity(valid ? "" :
      `Enter one pronunciation word for each Sanskrit word (${expected}).`);
    elements.pronunciationFeedback.textContent = valid
      ? (count !== expected ? "Existing pronunciation hints preserved." : `${count} of ${expected} Sanskrit words · hints generated automatically`)
      : `${count} of ${expected} Sanskrit words · one pronunciation word is required per word`;
    elements.pronunciationFeedback.classList.toggle("is-error", !valid);
  }

  function updateDirty(kind) {
    if (!state.data || state.busy) return;
    if (kind === "sutra") updatePronunciationFeedback();
    state.dirty[kind] = JSON.stringify(payloadFor(kind)) !== state.baseline[kind];
    updateControls();
  }

  function recordBaseline(kind) {
    state.baseline[kind] = JSON.stringify(payloadFor(kind));
    state.dirty[kind] = false;
  }

  function renderChapter() {
    const chapter = currentChapter();
    elements.chapterTitle.value = chapter.title;
    elements.chapterSubtitle.value = chapter.subtitle;
    elements.chapterDescription.value = chapter.description || "";
    for (const field of [elements.chapterTitle, elements.chapterSubtitle, elements.chapterDescription]) {
      field.dir = direction();
    }
    elements.chapterDescription.disabled = inheritedDetails();
    byId("chapter-description-field").hidden = inheritedDetails();
    byId("chapter-inherited").hidden = !inheritedDetails();
    recordBaseline("chapter");
  }

  function updateWordButtons() {
    const rows = [...elements.wordList.querySelectorAll(".word-row")];
    rows.forEach((row, index) => {
      row.querySelector(".move-up").disabled = index === 0;
      row.querySelector(".move-down").disabled = index === rows.length - 1;
      row.querySelector(".remove-word").disabled = rows.length === 1;
    });
  }

  function addWordRow(word = {term:"", meaning:""}) {
    const row = elements.wordTemplate.content.firstElementChild.cloneNode(true);
    row.querySelector(".word-term").value = word.term;
    const meaning = row.querySelector(".word-meaning");
    meaning.value = word.meaning;
    meaning.dir = direction();
    row.querySelector(".move-up").addEventListener("click", () => {
      if (state.busy || !row.previousElementSibling) return;
      elements.wordList.insertBefore(row, row.previousElementSibling);
      updateWordButtons(); updateDirty("sutra");
    });
    row.querySelector(".move-down").addEventListener("click", () => {
      if (state.busy || !row.nextElementSibling) return;
      elements.wordList.insertBefore(row.nextElementSibling, row);
      updateWordButtons(); updateDirty("sutra");
    });
    row.querySelector(".remove-word").addEventListener("click", () => {
      if (state.busy || elements.wordList.children.length <= 1) return;
      row.remove(); updateWordButtons(); updateDirty("sutra");
    });
    elements.wordList.append(row);
    updateWordButtons();
    return row;
  }

  function renderSutra() {
    const sutra = currentSutra();
    elements.sutraNumber.textContent = `Sutra ${sutra.number}`;
    byId("sutra-position").textContent = `${sutra.order} of ${currentChapter().sutras.length} in this chapter`;
    elements.sanskrit.value = sutra.sanskrit;
    elements.sanskrit.readOnly = state.locale !== state.data.sourceLocale;
    byId("sanskrit-note").textContent = elements.sanskrit.readOnly ? "Edit in source language" : "Shared by all languages";
    elements.pronunciation.value = sutra.pronunciation;
    elements.meaning.value = sutra.meaning || "";
    elements.explanation.value = sutra.explanation || "";
    for (const field of [elements.meaning, elements.explanation]) {
      field.dir = direction();
      field.disabled = inheritedDetails();
    }
    byId("sutra-details").hidden = inheritedDetails();
    byId("sutra-inherited").hidden = !inheritedDetails();
    elements.wordList.replaceChildren();
    sutra.wordMeanings.forEach(addWordRow);
    updatePronunciationFeedback();
    recordBaseline("sutra");
  }

  function renderReference() {
    const sourceLocale = state.data.sourceLocale;
    const translated = sourceLocale !== state.locale;
    elements.reference.hidden = !translated;
    byId("editor-layout").classList.toggle("with-reference", translated);
    if (!translated) return;
    const chapter = state.data.content[sourceLocale].find(c => c.id === state.chapterId);
    const sutra = chapter.sutras.find(s => s.id === state.sutraId);
    byId("source-reference-title").textContent = `${localeName(sourceLocale)} reference`;
    elements.reference.dir = state.data.localeDirections?.[sourceLocale] || "ltr";
    byId("source-pronunciation").textContent = sutra.pronunciation;
    byId("source-words").replaceChildren();
    for (const word of sutra.wordMeanings) {
      const term = document.createElement("dt");
      term.textContent = word.term; term.dir = "ltr";
      const meaning = document.createElement("dd");
      meaning.textContent = word.meaning;
      byId("source-words").append(term, meaning);
    }
    byId("source-meaning").textContent = sutra.meaning;
    byId("source-explanation").textContent = sutra.explanation;
    byId("source-title").textContent = chapter.title;
    byId("source-subtitle").textContent = chapter.subtitle;
    byId("source-description").textContent = chapter.description;
    byId("reference-sutra").hidden = state.active !== "sutra";
    byId("reference-chapter").hidden = state.active !== "chapter";
  }

  function renderContext() {
    const chapter = currentChapter();
    byId("chapter-context").textContent = `${localeName(state.locale)} / Chapter ${chapter.number} · ${chapter.title}`;
    const review = byId("review-status");
    review.textContent = chapter.reviewStatus === "source" ? "Source language" :
      chapter.reviewStatus === "current" ? "Source reviewed" : "Review needed";
    review.classList.toggle("needs-review", chapter.reviewStatus === "needsReview");
    elements.review.hidden = chapter.reviewStatus !== "needsReview";
    const route = `?lang=${encodeURIComponent(state.locale)}#chapter=${chapter.number}`;
    byId("preview-public").href = `/${route}`;
    byId("preview-full").href = `/full/${route}`;
  }

  function setTab(kind) {
    if (state.busy) return;
    state.active = kind;
    elements.sutraForm.hidden = kind !== "sutra";
    elements.chapterForm.hidden = kind !== "chapter";
    elements.sutraTab.setAttribute("aria-pressed", String(kind === "sutra"));
    elements.chapterTab.setAttribute("aria-pressed", String(kind === "chapter"));
    if (state.data) renderReference();
    updateControls();
  }

  function renderAll() {
    renderSelectors(); renderChapter(); renderSutra(); renderContext(); renderReference(); updateControls();
  }

  function confirmDiscard(kind = null) {
    return !(kind ? state.dirty[kind] : hasUnsavedChanges()) || window.confirm(
      kind ? `Discard unsaved ${kind} changes?` : "Discard all unsaved changes?"
    );
  }

  function selectAvailable(locale, chapterId, sutraId) {
    state.locale = state.data.content[locale] ? locale : state.data.defaultLocale;
    const chapter = currentChapters().find(c => c.id === chapterId) || currentChapters()[0];
    state.chapterId = chapter.id;
    state.sutraId = (chapter.sutras.find(s => s.id === sutraId) ||
      chapter.sutras.find(s => s.order === Number(sutraId?.split("_").at(-1))) ||
      chapter.sutras[0]).id;
  }

  function navigate(locale, chapterId, sutraId) {
    if (state.busy || !state.data) return;
    if (!confirmDiscard()) {
      renderSelectors();
      return;
    }
    selectAvailable(locale, chapterId, sutraId);
    elements.search.value = "";
    renderAll();
    setStatus("Ready");
  }

  function navigateSutra(sutraId) {
    if (state.busy || !sutraId || sutraId === state.sutraId) return;
    if (!confirmDiscard("sutra")) {
      renderSutraList();
      return;
    }
    state.sutraId = sutraId;
    if (![...elements.sutra.options].some(option => option.value === sutraId)) elements.search.value = "";
    renderSutraList(); renderSutra(); renderReference(); updateControls();
    setStatus("Ready");
  }

  async function responseJson(response, fallback) {
    let result;
    try { result = await response.json(); }
    catch { throw new Error(fallback); }
    if (!response.ok) throw new Error(result.error || fallback);
    return result;
  }

  async function loadData(preserveSelection = false) {
    if (state.busy || (preserveSelection && !confirmDiscard())) return;
    setBusy(true);
    setStatus("Loading content...");
    try {
      const response = await fetch("/api/editor-data", {cache:"no-store"});
      state.data = await responseJson(response, "Unable to load content. Start the local editor server.");
      selectAvailable(preserveSelection ? state.locale : state.data.defaultLocale,
        preserveSelection ? state.chapterId : null,
        preserveSelection ? state.sutraId : null);
      elements.search.value = "";
      byId("editor-main").hidden = false;
      renderAll();
      setStatus("Ready");
    } catch (error) {
      setStatus(error.message, "error");
    } finally {
      setBusy(false);
    }
  }

  async function postJson(path, payload, savedKind = null) {
    if (!state.data || state.busy) return;
    const request = {...payload, revision:state.data.revision};
    setBusy(true);
    setStatus("Validating and saving...");
    try {
      const response = await fetch(path, {
        method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(request)
      });
      const result = await responseJson(response, `Operation failed (${response.status}).`);
      state.data = result.data;
      if (savedKind) {
        renderSelectors();
        if (savedKind === "chapter") renderChapter(); else renderSutra();
        renderContext(); renderReference();
      } else {
        selectAvailable(state.locale, state.chapterId, state.sutraId);
        renderAll();
      }
      setStatus(result.message, "success");
    } catch (error) {
      setStatus(error.message, "error");
    } finally {
      setBusy(false);
    }
  }

  elements.locale.addEventListener("change", () => navigate(elements.locale.value, state.chapterId, state.sutraId));
  elements.chapter.addEventListener("change", () => navigate(state.locale, elements.chapter.value, null));
  elements.sutra.addEventListener("change", () => navigateSutra(elements.sutra.value));
  elements.search.addEventListener("input", () => { if (state.data && !state.busy) renderSutraList(); });
  function moveSutra(offset) {
    if (!state.data || state.busy) return;
    const sutras = currentChapter().sutras;
    const index = sutras.findIndex(sutra => sutra.id === state.sutraId);
    if (sutras[index + offset]) navigateSutra(sutras[index + offset].id);
  }
  elements.previous.addEventListener("click", () => moveSutra(-1));
  elements.next.addEventListener("click", () => moveSutra(1));
  elements.sutraTab.addEventListener("click", () => setTab("sutra"));
  elements.chapterTab.addEventListener("click", () => setTab("chapter"));
  elements.editSource.addEventListener("click", () => navigate(state.data.sourceLocale, state.chapterId, state.sutraId));
  elements.addWord.addEventListener("click", () => {
    if (state.busy) return;
    const row = addWordRow();
    updateDirty("sutra");
    row.querySelector(".word-term").focus();
  });
  for (const kind of ["sutra", "chapter"]) {
    const capitalized = kind[0].toUpperCase() + kind.slice(1);
    const form = elements[`${kind}Form`];
    form.addEventListener("input", () => updateDirty(kind));
    elements[`reset${capitalized}`].addEventListener("click", () => {
      if (state.busy || !confirmDiscard(kind)) return;
      if (kind === "sutra") renderSutra(); else renderChapter();
      updateControls();
      setStatus("Draft discarded.");
    });
    form.addEventListener("submit", event => {
      event.preventDefault();
      if (state.busy || !state.data || !state.dirty[kind] || !form.reportValidity()) return;
      postJson(`/api/${kind}`, payloadFor(kind), kind);
    });
  }
  elements.reload.addEventListener("click", () => loadData(true));
  elements.undo.addEventListener("click", () => {
    if (state.busy || hasUnsavedChanges() || !state.data?.undoAvailable) return;
    if (window.confirm("Undo the last editor save and restore the previous content?")) postJson("/api/undo", {});
  });
  elements.review.addEventListener("click", () => {
    if (state.busy || hasUnsavedChanges() || currentChapter().reviewStatus !== "needsReview") return;
    if (window.confirm("Confirm that you have reviewed this entire chapter against the current source.")) {
      postJson("/api/review", {locale:state.locale, chapterId:state.chapterId});
    }
  });
  window.addEventListener("keydown", event => {
    if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "s") return;
    event.preventDefault();
    if (!state.busy && state.dirty[state.active]) elements[`${state.active}Form`].requestSubmit();
  });
  window.addEventListener("beforeunload", event => {
    if (hasUnsavedChanges() || state.busy) {
      event.preventDefault();
      event.returnValue = "";
    }
  });
  loadData();
})();
