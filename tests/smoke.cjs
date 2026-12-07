const fs = require("node:fs");
const path = require("node:path");
const {pathToFileURL} = require("node:url");
const {JSDOM, VirtualConsole} = require("jsdom");


const root = path.resolve(__dirname, "..");


function waitFor(window, predicate, description, timeout = 5000) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    function check() {
      if (predicate()) {
        resolve();
      } else if (Date.now() - started >= timeout) {
        reject(new Error(`Timed out while waiting for ${description}.`));
      } else {
        window.setTimeout(check, 10);
      }
    }
    check();
  });
}


function installBrowserStubs(window) {
  window.Math.random = () => 0;
  const nativeSetTimeout = window.setTimeout.bind(window);
  window.__testTimeoutDelays = [];
  window.setTimeout = (callback, delay, ...arguments_) => {
    window.__testTimeoutDelays.push(delay);
    return nativeSetTimeout(callback, delay, ...arguments_);
  };

  class MockAudio extends window.EventTarget {
    constructor() {
      super();
      this.paused = true;
      this.ended = false;
      this.preload = "";
      this.src = "";
      this.duration = 0.05;
      this.currentTime = 0;
      this.muted = false;
      this.playCount = 0;
      window.__testAudio = this;
    }

    async play() {
      this.playCount += 1;
      this.paused = false;
      this.ended = false;
      this.dispatchEvent(new window.Event("play"));
    }

    pause() {
      if (!this.paused) {
        this.paused = true;
        this.dispatchEvent(new window.Event("pause"));
      }
    }

    load() {}

    removeAttribute(name) {
      if (name === "src") {
        this.src = "";
      }
    }
  }

  window.Audio = MockAudio;
  window.scrollTo = () => {};
}


async function verifyPage(filePath) {
  const errors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on("error", (message) => errors.push(String(message)));
  virtualConsole.on("jsdomError", (error) => errors.push(error.message));

  const dom = new JSDOM(fs.readFileSync(filePath, "utf-8"), {
    beforeParse: installBrowserStubs,
    resources: "usable",
    runScripts: "dangerously",
    url: pathToFileURL(filePath).href,
    virtualConsole
  });

  try {
    const {document} = dom.window;
    await waitFor(
      dom.window,
      () => document.querySelectorAll(".chapter-card").length === 2,
      "the home page"
    );

    if (document.querySelector(".home-cover .subtitle")) {
      throw new Error("The removed home subtitle is still visible.");
    }
    const coverLinks = document.querySelectorAll(".cover-credit a");
    if (coverLinks.length !== 3) {
      throw new Error("The author and voice links are missing.");
    }
    if (coverLinks[0].href !== "https://www.instagram.com/marco.buttu/") {
      throw new Error("The first author link is incorrect.");
    }
    if (coverLinks[1].href !== "https://www.instagram.com/a.riamm/") {
      throw new Error("The second author link is incorrect.");
    }
    if (coverLinks[2].href !== "https://www.ashtangasaadhana.com/") {
      throw new Error("The voice link is incorrect.");
    }
    const authorCredit = document.querySelector(".cover-credit-authors");
    const authorLinks = authorCredit?.querySelectorAll(".cover-author-list a");
    if (!authorCredit || authorLinks.length !== 2) {
      throw new Error("The author credit is missing.");
    }
    if (
      authorLinks[0].textContent.trim() !== "Marco Buttu" ||
      authorLinks[1].textContent.trim() !== "Arianna Macciantelli"
    ) {
      throw new Error("The full author names are incorrect.");
    }
    if (!authorCredit.textContent.trim().startsWith("Autori:")) {
      throw new Error("The plural author label is missing.");
    }
    const authorText = authorCredit.textContent.replace(/\s+/g, " ").trim();
    if (authorText !== "Autori: Marco Buttu e Arianna Macciantelli") {
      throw new Error("The authors are not displayed on the requested line.");
    }
    const importantNote = document.querySelector(".cover-note");
    if (!importantNote || !importantNote.textContent.includes("solo ed esclusivamente mia")) {
      throw new Error("The important note is missing.");
    }
    const noteVoiceLink = importantNote.querySelector("p a");
    if (!noteVoiceLink || noteVoiceLink.textContent !== "Vijay Kumar" || noteVoiceLink.href !== coverLinks[2].href) {
      throw new Error("The note must link Vijay Kumar to the same address as the voice credit.");
    }
    if (importantNote.tagName !== "DETAILS" || importantNote.open) {
      throw new Error("The important note must be collapsible and closed by default.");
    }
    const importantNoteSummary = importantNote.querySelector("summary");
    if (!importantNoteSummary || importantNoteSummary.textContent.trim() !== "Nota importante") {
      throw new Error("The important note summary is missing or incorrect.");
    }
    importantNoteSummary.click();
    if (!importantNote.open) {
      throw new Error("The important note does not expand.");
    }

    const verificationPanel = document.querySelector(".verification-panel");
    if (!verificationPanel) {
      throw new Error("The verification panel is missing.");
    }
    if (verificationPanel.querySelector("#verification-title").textContent.trim() !== "Verifica") {
      throw new Error("The verification title is incorrect.");
    }
    if (verificationPanel.querySelector(".panel-description")) {
      throw new Error("The verification panel must not contain a subtitle.");
    }
    const verificationChapterField = verificationPanel.querySelector(
      ".verification-chapter-field"
    );
    const verificationStartField = verificationPanel.querySelector(
      ".verification-start-field"
    );
    const verificationMode = verificationPanel.querySelector("#verification-mode");
    if (!verificationChapterField.hidden || !verificationStartField.hidden) {
      throw new Error("The verification controls have incorrect defaults.");
    }
    verificationMode.value = "range";
    verificationMode.dispatchEvent(new dom.window.Event("change"));
    if (verificationChapterField.hidden || verificationStartField.hidden) {
      throw new Error("The verification interval controls were not revealed.");
    }
    verificationMode.value = "all";
    verificationMode.dispatchEvent(new dom.window.Event("change"));
    verificationPanel.querySelector("#verification-next").click();
    const verificationCard = verificationPanel.querySelector("#verification-card");
    if (verificationCard.hidden) {
      throw new Error("The random verification question was not shown.");
    }
    if (!verificationCard.querySelector(".verification-number").textContent.includes("1.1")) {
      throw new Error("The random verification question has the wrong sutra number.");
    }
    verificationPanel.querySelector("#verification-hint").click();
    if (verificationCard.querySelector(".verification-hint-sanskrit").textContent !== "atha") {
      throw new Error("The first progressive Sanskrit hint is incorrect.");
    }
    if (verificationCard.querySelector(".verification-hint-pronunciation").textContent !== "àta") {
      throw new Error("The first progressive pronunciation hint is incorrect.");
    }
    verificationPanel.querySelector("#verification-hint").click();
    if (
      verificationCard.querySelector(".verification-hint-sanskrit").textContent !==
      "atha yogānuśāsanam"
    ) {
      throw new Error("The progressive hint did not reveal the next word.");
    }
    if (!verificationPanel.querySelector("#verification-hint").disabled) {
      throw new Error("The hint control remains enabled after revealing every word.");
    }
    verificationPanel.querySelector("#verification-solution").click();
    const verificationSolution = verificationCard.querySelector(".verification-solution");
    if (verificationSolution.hidden) {
      throw new Error("The verification solution was not shown.");
    }
    if (verificationSolution.querySelector(".verification-solution-meaning")) {
      throw new Error("The public verification solution exposes the hidden meaning.");
    }
    if (!verificationSolution.querySelector(".audio-button")) {
      throw new Error("The verification solution audio control is missing.");
    }
    await verifySolutionSeeking(dom.window, verificationSolution);
    verificationMode.value = "range";
    verificationMode.dispatchEvent(new dom.window.Event("change"));
    verificationPanel.querySelector("#verification-start").value = "1";
    verificationPanel.querySelector("#verification-start").dispatchEvent(
      new dom.window.Event("change")
    );
    verificationPanel.querySelector("#verification-end").value = "1";
    verificationPanel.querySelector("#verification-end").dispatchEvent(
      new dom.window.Event("change")
    );
    verificationPanel.querySelector("#verification-next").click();
    verificationPanel.querySelector("#verification-hint").click();
    verificationPanel.querySelector("#verification-hint").click();
    if (
      verificationCard.querySelector(".verification-hint-pronunciation").textContent !==
      "yogas citta vritti nirodaa"
    ) {
      throw new Error("A compound progressive pronunciation hint is incorrect.");
    }

    await verifyContinuousSeeking(dom.window);
    const bellInput = document.querySelector("#sequence-bell");
    const pauseModeSelect = document.querySelector("#sequence-pause-mode");
    const repeatCurrentButton = document.querySelector("#sequence-repeat-current");
    const currentTrack = document.querySelector("#sequence-current");
    const pauseModeLabel = document.querySelector(".pause-mode-field > span");
    if (
      !bellInput.checked ||
      pauseModeSelect.value !== "none" ||
      !repeatCurrentButton.disabled ||
      !currentTrack.hidden
    ) {
      throw new Error("The continuous recitation defaults are incorrect.");
    }
    if (pauseModeLabel.textContent.trim() !== "Pausa per ripetere") {
      throw new Error("The repetition-pause label is incorrect.");
    }

    const modeSelect = document.querySelector("#sequence-mode");
    modeSelect.value = "range";
    modeSelect.dispatchEvent(new dom.window.Event("change"));
    document.querySelector("#sequence-start").value = "0";
    document.querySelector("#sequence-end").value = "0";
    document.querySelector("#sequence-play").click();
    await waitFor(dom.window, () => !currentTrack.hidden, "the first sequence track");
    if (!currentTrack.querySelector(".sequence-current-sanskrit").textContent.trim()) {
      throw new Error("The current Sanskrit text is missing.");
    }
    if (!currentTrack.querySelector(".sequence-current-pronunciation").textContent.trim()) {
      throw new Error("The current pronunciation is missing.");
    }
    if (!repeatCurrentButton.disabled) {
      throw new Error("The repeat-current control must be disabled during playback.");
    }
    const firstTrackSource = dom.window.__testAudio.src;

    dom.window.__testAudio.ended = true;
    dom.window.__testAudio.dispatchEvent(new dom.window.Event("ended"));
    const expectedBellSource =
      dom.window.SUTRA_BY_HEART_EMBEDDED_AUDIO?.["audio/restarting.mp3"] ||
      "audio/restarting.mp3";
    await waitFor(
      dom.window,
      () => dom.window.__testAudio.src === expectedBellSource,
      "the bell cue"
    );
    if (!currentTrack.hidden) {
      throw new Error("The sutra text must be hidden while the bell is playing.");
    }
    if (!document.querySelector("#sequence-seek").disabled) {
      throw new Error("Seeking must be disabled during the bell.");
    }
    if (repeatCurrentButton.disabled) {
      throw new Error("The last sutra cannot be repeated during the cycle bell.");
    }

    repeatCurrentButton.click();
    await waitFor(
      dom.window,
      () => dom.window.__testAudio.src === firstTrackSource && !currentTrack.hidden,
      "the last sutra repeated from the cycle bell"
    );
    if (!repeatCurrentButton.disabled) {
      throw new Error("The repeat-current control must be disabled during a replay.");
    }

    dom.window.__testAudio.ended = true;
    dom.window.__testAudio.dispatchEvent(new dom.window.Event("ended"));
    await waitFor(
      dom.window,
      () => dom.window.__testAudio.src === firstTrackSource && !currentTrack.hidden,
      "the next cycle after the bell replay"
    );
    if (!repeatCurrentButton.disabled) {
      throw new Error("The repeat-current control is active during normal playback.");
    }
    document.querySelector("#sequence-stop").click();

    bellInput.checked = false;
    pauseModeSelect.value = "after";
    document.querySelector("#sequence-play").click();
    await waitFor(dom.window, () => !currentTrack.hidden, "the after-pause track");
    if (!repeatCurrentButton.disabled) {
      throw new Error("The repeat-current control is active before a sutra is completed.");
    }
    dom.window.__testAudio.ended = true;
    dom.window.__testAudio.dispatchEvent(new dom.window.Event("ended"));
    await waitFor(
      dom.window,
      () => document.querySelector("#sequence-status").textContent.includes("Pausa dopo"),
      "the pause after the sutra"
    );
    if (!dom.window.__testTimeoutDelays.some((delay) => Math.abs(delay - 55) < 0.001)) {
      throw new Error("The pause after the sutra is not 110% of its duration.");
    }
    if (currentTrack.hidden) {
      throw new Error("The sutra text must remain visible during the pause after it.");
    }
    if (repeatCurrentButton.disabled) {
      throw new Error("The current sutra cannot be repeated during the pause after it.");
    }
    const afterPauseCount = dom.window.__testTimeoutDelays.filter(
      (delay) => Math.abs(delay - 55) < 0.001
    ).length;
    const playCountBeforeAfterReplay = dom.window.__testAudio.playCount;
    repeatCurrentButton.click();
    await waitFor(
      dom.window,
      () => dom.window.__testAudio.playCount > playCountBeforeAfterReplay,
      "the sutra replayed from the following pause"
    );
    if (!repeatCurrentButton.disabled || dom.window.__testAudio.src !== firstTrackSource) {
      throw new Error("The sutra was not replayed correctly from the pause after it.");
    }
    if (document.querySelector("#sequence-seek").disabled) {
      throw new Error("Seeking must be available during a sutra replay.");
    }
    dom.window.__testAudio.ended = true;
    dom.window.__testAudio.dispatchEvent(new dom.window.Event("ended"));
    await waitFor(
      dom.window,
      () => dom.window.__testTimeoutDelays.filter(
        (delay) => Math.abs(delay - 55) < 0.001
      ).length > afterPauseCount,
      "the restarted pause after a replay"
    );
    if (repeatCurrentButton.disabled) {
      throw new Error("The repeat-current control did not reactivate after the replay.");
    }
    if (!document.querySelector("#sequence-seek").disabled) {
      throw new Error("Seeking must be disabled during the automatic pause after a sutra.");
    }
    document.querySelector("#sequence-stop").click();

    bellInput.checked = true;
    pauseModeSelect.value = "before";
    document.querySelector("#sequence-end").value = "1";
    document.querySelector("#sequence-play").click();
    await waitFor(
      dom.window,
      () => dom.window.__testAudio.src === expectedBellSource,
      "the initial bell before the first pause"
    );
    if (!currentTrack.hidden || !repeatCurrentButton.disabled) {
      throw new Error("The text and repeat control must be hidden during the initial bell.");
    }
    dom.window.__testAudio.ended = true;
    dom.window.__testAudio.dispatchEvent(new dom.window.Event("ended"));
    await waitFor(
      dom.window,
      () => document.querySelector("#sequence-status").textContent.includes("Pausa prima"),
      "the pause before the sutra"
    );
    if (!dom.window.__testTimeoutDelays.some((delay) => Math.abs(delay - 50) < 0.001)) {
      throw new Error("The pause before the sutra is not equal to its duration.");
    }
    if (!currentTrack.hidden || !repeatCurrentButton.disabled) {
      throw new Error("The sutra must remain hidden during the pause before it.");
    }
    if (!document.querySelector("#sequence-seek").disabled) {
      throw new Error("Seeking must be disabled during the automatic pause before a sutra.");
    }
    await waitFor(dom.window, () => !currentTrack.hidden, "the track after its leading pause");
    if (!repeatCurrentButton.disabled) {
      throw new Error("The repeat-current control must be disabled during the first sutra.");
    }
    const firstBeforeTrackSource = dom.window.__testAudio.src;
    dom.window.__testAudio.ended = true;
    dom.window.__testAudio.dispatchEvent(new dom.window.Event("ended"));
    await waitFor(
      dom.window,
      () => currentTrack.hidden && !repeatCurrentButton.disabled,
      "the repeat control in the pause before the second sutra"
    );
    repeatCurrentButton.click();
    await waitFor(
      dom.window,
      () => dom.window.__testAudio.src === firstBeforeTrackSource && !currentTrack.hidden,
      "the first sutra replayed before the second"
    );
    if (!repeatCurrentButton.disabled) {
      throw new Error("The repeat-current control must be disabled during the replay.");
    }
    dom.window.__testAudio.ended = true;
    dom.window.__testAudio.dispatchEvent(new dom.window.Event("ended"));
    await waitFor(
      dom.window,
      () => currentTrack.hidden && !repeatCurrentButton.disabled,
      "the full leading pause restarted after the replay"
    );
    await waitFor(
      dom.window,
      () => !currentTrack.hidden && dom.window.__testAudio.src !== firstBeforeTrackSource,
      "the second sutra after its restarted leading pause"
    );
    if (!repeatCurrentButton.disabled) {
      throw new Error("The repeat-current control is active during the second sutra.");
    }
    const secondBeforeTrackSource = dom.window.__testAudio.src;
    dom.window.__testAudio.ended = true;
    dom.window.__testAudio.dispatchEvent(new dom.window.Event("ended"));
    await waitFor(
      dom.window,
      () => dom.window.__testAudio.src === expectedBellSource,
      "the bell before the repeated cycle"
    );
    if (repeatCurrentButton.disabled) {
      throw new Error("The final sutra cannot be repeated during the cycle bell.");
    }
    repeatCurrentButton.click();
    await waitFor(
      dom.window,
      () => dom.window.__testAudio.src === secondBeforeTrackSource && !currentTrack.hidden,
      "the final sutra repeated from the cycle bell"
    );
    dom.window.__testAudio.ended = true;
    dom.window.__testAudio.dispatchEvent(new dom.window.Event("ended"));
    await waitFor(
      dom.window,
      () => currentTrack.hidden && !repeatCurrentButton.disabled,
      "the first leading pause after the bell replay"
    );
    if (dom.window.__testAudio.src === expectedBellSource) {
      throw new Error("The bell was replayed after repeating the final sutra.");
    }
    document.querySelector("#sequence-stop").click();

    bellInput.checked = false;
    pauseModeSelect.value = "before";
    document.querySelector("#sequence-end").value = "0";
    document.querySelector("#sequence-play").click();
    await waitFor(
      dom.window,
      () => document.querySelector("#sequence-status").textContent.includes("Pausa prima"),
      "the initial leading pause without a bell"
    );
    if (!repeatCurrentButton.disabled) {
      throw new Error("The initial pause incorrectly exposes a previous sutra.");
    }
    await waitFor(dom.window, () => !currentTrack.hidden, "the only sutra in the range");
    dom.window.__testAudio.ended = true;
    dom.window.__testAudio.dispatchEvent(new dom.window.Event("ended"));
    await waitFor(
      dom.window,
      () => currentTrack.hidden && !repeatCurrentButton.disabled,
      "the leading pause at a silent cycle boundary"
    );
    if (dom.window.__testAudio.src === expectedBellSource) {
      throw new Error("The disabled bell played at the cycle boundary.");
    }
    document.querySelector("#sequence-stop").click();

    document.querySelector(".chapter-card").click();
    await waitFor(
      dom.window,
      () => document.querySelectorAll("article.sutra").length === 51,
      "chapter 1"
    );
    await verifySutraSeeking(dom.window);
    await verifyRecitations(dom.window);

    if (document.querySelector(".meaning, .sutra-explanation, .chapter-introduction, .chapter-cover .subtitle")) {
      throw new Error("The public chapter exposes explanations, its introduction or its removed subtitle.");
    }
    if (document.querySelector(".chapter-toolbar-note").innerHTML !== "Capitolo <strong>1</strong> di 2") {
      throw new Error("Only the current chapter number should be bold.");
    }
    const detailsLink = document.querySelector(".details-link");
    if (!detailsLink || !detailsLink.getAttribute("aria-label")) {
      throw new Error("The discreet details link is missing or unnamed.");
    }
    const detailsUrl = new URL(detailsLink.href);
    if (detailsUrl.searchParams.get("approfondimenti") !== "1" || detailsUrl.hash !== "#chapter=1") {
      throw new Error("The details link does not preserve the current chapter.");
    }
    const chapterButton = document.querySelector("#chapter-button");
    if (!chapterButton || chapterButton.textContent.trim() !== "Vai al capitolo 2") {
      throw new Error("The button to chapter 2 is missing.");
    }
    chapterButton.click();
    await waitFor(
      dom.window,
      () => document.querySelectorAll("article.sutra").length === 55,
      "chapter 2"
    );
    await verifySutraSeeking(dom.window);
    await verifyRecitations(dom.window);
    if (document.querySelector(".meaning, .sutra-explanation, .chapter-introduction, .chapter-cover .subtitle")) {
      throw new Error("The public second chapter exposes hidden content or its removed subtitle.");
    }
    if (document.querySelector(".chapter-toolbar-note").innerHTML !== "Capitolo <strong>2</strong> di 2") {
      throw new Error("The second chapter indicator has incorrect emphasis.");
    }
    document.querySelector("#chapter-button").click();
    await waitFor(dom.window, () => document.querySelectorAll("article.sutra").length === 51, "return to chapter 1");
    document.querySelector("#home-button").click();
    await waitFor(dom.window, () => document.querySelectorAll(".chapter-card").length === 2, "return home");
    const homeDetailsUrl = new URL(document.querySelector(".details-link").href);
    if (homeDetailsUrl.searchParams.get("approfondimenti") !== "1" || homeDetailsUrl.hash) {
      throw new Error("The home details link has an incorrect destination.");
    }

    if (errors.length) {
      throw new Error(`DOM errors: ${JSON.stringify(errors)}`);
    }
  } finally {
    dom.window.close();
  }
}


async function verifySolutionSeeking(window, solution) {
  const audio = window.__testAudio;
  const range = solution.querySelector('input[type="range"]');
  const button = solution.querySelector(".audio-button");
  if (!range || !range.disabled || !range.getAttribute("aria-label")) {
    throw new Error("Verification solutions need a named seek bar, disabled until playback loads metadata.");
  }
  button.click();
  audio.duration = 20;
  audio.dispatchEvent(new window.Event("loadedmetadata"));
  range.value = "6";
  range.dispatchEvent(new window.Event("input", {bubbles:true}));
  if (audio.currentTime !== 6 || audio.paused) throw new Error("The solution seek bar must move its playing audio.");
  button.click();
  range.value = "3";
  range.dispatchEvent(new window.Event("input", {bubbles:true}));
  if (audio.currentTime !== 3 || !audio.paused) throw new Error("The paused solution must seek without playing.");
  button.click();
  if (audio.currentTime !== 3 || audio.paused) throw new Error("The solution must resume at the selected point.");
  audio.duration = 0.05;
}


async function verifyContinuousSeeking(window) {
  const {document} = window;
  const audio = window.__testAudio;
  const range = document.querySelector("#sequence-seek");
  if (!range || !range.disabled || !range.getAttribute("aria-label")) {
    throw new Error("Continuous recitation needs a named seek bar, initially disabled.");
  }
  const play = document.querySelector("#sequence-play");
  const bell = document.querySelector("#sequence-bell");
  const repeat = document.querySelector("#sequence-repeat");
  const mode = document.querySelector("#sequence-mode");
  bell.checked = false;
  repeat.checked = false;
  mode.value = "range";
  mode.dispatchEvent(new window.Event("change"));
  document.querySelector("#sequence-start").value = "0";
  document.querySelector("#sequence-end").value = "1";
  audio.duration = 10;
  play.click();
  await waitFor(window, () => !document.querySelector("#sequence-current").hidden, "sequence seek track");
  audio.currentTime = 3;
  audio.dispatchEvent(new window.Event("timeupdate"));
  if (range.disabled || Number(range.value) !== 3 || Number(range.max) !== 10) throw new Error("The continuous seek bar must track the current sutra.");
  range.value = "6";
  range.dispatchEvent(new window.Event("input", {bubbles:true}));
  if (audio.currentTime !== 6 || audio.paused) throw new Error("Seeking a playing sequence must move the current sutra.");
  play.click();
  range.value = "2";
  range.dispatchEvent(new window.Event("input", {bubbles:true}));
  if (audio.currentTime !== 2 || !audio.paused) throw new Error("A manually paused sequence must allow seeking.");
  play.click();
  audio.ended = true;
  audio.dispatchEvent(new window.Event("ended"));
  if (Number(range.value) !== 0 || audio.currentTime !== 0 || range.disabled) throw new Error("Advancing to the next sutra must reset the seek bar.");
  audio.ended = true;
  audio.dispatchEvent(new window.Event("ended"));
  if (!range.disabled || Number(range.value) !== 0) throw new Error("Completing a sequence must reset and disable its seek bar.");
  mode.value = "all";
  mode.dispatchEvent(new window.Event("change"));
  bell.checked = true;
  repeat.checked = true;
  audio.duration = 0.05;
}


async function verifySutraSeeking(window) {
  const {document} = window;
  const audio = window.__testAudio;
  const first = document.querySelector("article.sutra");
  const next = document.querySelectorAll("article.sutra")[1];
  const range = first.querySelector('input[type="range"]');
  if (!range || !range.disabled || !range.getAttribute("aria-label")) {
    throw new Error("Every sutra needs a named seek bar, disabled before its duration loads.");
  }
  first.querySelector(".audio-button").click();
  audio.duration = 20;
  audio.currentTime = 4;
  audio.dispatchEvent(new window.Event("loadedmetadata"));
  audio.dispatchEvent(new window.Event("timeupdate"));
  if (range.disabled || Number(range.value) !== 4 || Number(range.max) !== 20 || first.querySelector(".audio-time").textContent !== "00:04 / 00:20") {
    throw new Error("The seek bar does not reflect the playing sutra's position and duration.");
  }
  const plays = audio.playCount;
  range.value = "9";
  range.dispatchEvent(new window.Event("input", {bubbles:true}));
  if (audio.currentTime !== 9 || audio.paused || audio.playCount !== plays) {
    throw new Error("Seeking during playback must move the audio without restarting it.");
  }
  first.querySelector(".audio-button").click();
  range.value = "3";
  range.dispatchEvent(new window.Event("input", {bubbles:true}));
  if (audio.currentTime !== 3 || !audio.paused) {
    throw new Error("Seeking while paused must retain the selected position without playing.");
  }
  first.querySelector(".audio-button").click();
  if (audio.currentTime !== 3 || audio.paused) {
    throw new Error("Play must resume at the point selected with the seek bar.");
  }
  audio.currentTime = 20;
  audio.ended = true;
  audio.paused = true;
  audio.dispatchEvent(new window.Event("ended"));
  range.value = "6";
  range.dispatchEvent(new window.Event("input", {bubbles:true}));
  first.querySelector(".audio-button").click();
  if (audio.currentTime !== 6 || audio.paused) {
    throw new Error("An ended sutra must still support seeking and replaying a passage.");
  }
  next.querySelector(".audio-button").click();
  if (!range.disabled || Number(range.value) !== 0 || audio.currentTime !== 0) {
    throw new Error("Changing sutras must reset the old bar and start the new audio at its beginning.");
  }
  audio.duration = NaN;
  audio.dispatchEvent(new window.Event("durationchange"));
  if (!next.querySelector('input[type="range"]').disabled) {
    throw new Error("An unknown duration must disable seeking.");
  }
  audio.duration = 0.05;
  audio.currentTime = 0;
  document.querySelector(".recitation.opening .audio-button").click();
  if (!next.querySelector('input[type="range"]').disabled) {
    throw new Error("A recitation must not leave another sutra's seek bar active.");
  }
  // The next checks expect the invocation to be initially closed.
  document.querySelector(".recitation.opening .recitation-toggle").click();
}


async function verifyRecitations(window) {
  const {document} = window;
  const firstChapter = Boolean(document.querySelector("#sutra_1_01"));
  for (const kind of ["opening", "closing"]) {
    const recitation = document.querySelector(`.recitation.${kind}`);
    const text = recitation.querySelector(".recitation-text");
    const button = recitation.querySelector(".audio-button");
    const toggle = recitation.querySelector(".recitation-toggle");
    const range = recitation.querySelector('input[type="range"]');
    const audio = window.__testAudio;
    if (!range || !range.getAttribute("aria-label")) {
      throw new Error("Each opening and closing recitation needs its own named seek bar.");
    }
    if (!text || !text.hidden) {
      throw new Error("The invocation must exist and remain hidden before playback.");
    }
    const hasColophon = kind === "closing";
    const hasOpening = !firstChapter && kind === "opening";
    const colophon = firstChapter ? "iti samādhipādaḥ" : "iti sādhanapādaḥ";
    const expectedStart = hasColophon ? `${colophon}\nOm\n` : "Om\n";
    const expectedEnd = hasOpening ? "Om śāntiḥ śāntiḥ śāntiḥ\natha sādhanapādaḥ" : "Om śāntiḥ śāntiḥ śāntiḥ";
    if (text.textContent.trim().split("\n").length !== (hasColophon || hasOpening ? 7 : 6) || !text.textContent.startsWith(expectedStart) || !text.textContent.trim().endsWith(expectedEnd)) {
      throw new Error("The invocation must begin with Om and end with Om shanti shanti shanti.");
    }
    if (!toggle || toggle.getAttribute("aria-expanded") !== "false" || toggle.getAttribute("aria-controls") !== text.id) {
      throw new Error("The invocation needs an accessible collapsed toggle.");
    }
    const playsBeforeToggle = audio.playCount;
    toggle.click();
    if (text.hidden || toggle.getAttribute("aria-expanded") !== "true" || audio.playCount !== playsBeforeToggle) {
      throw new Error("The plus must open the invocation without starting audio.");
    }
    toggle.click();
    if (!text.hidden || toggle.getAttribute("aria-expanded") !== "false") {
      throw new Error("The minus must close the invocation.");
    }
    document.querySelector("article.sutra .audio-button").click();
    if (!text.hidden) {
      throw new Error("Playing a sutra must not reveal the invocation.");
    }
    const play = audio.play;
    audio.play = async () => { throw new Error("Simulated playback failure"); };
    button.click();
    await new Promise((resolve) => window.setTimeout(resolve, 0));
    audio.play = play;
    if (!text.hidden) {
      throw new Error("A failed playback must not reveal the invocation.");
    }
    button.click();
    await waitFor(window, () => !text.hidden, "invocation revealed by playback");
    if (button.getAttribute("aria-pressed") !== "true") {
      throw new Error("The recitation did not start playing.");
    }
    audio.duration = 20;
    audio.dispatchEvent(new window.Event("loadedmetadata"));
    range.value = "9";
    range.dispatchEvent(new window.Event("input", {bubbles:true}));
    if (audio.currentTime !== 9 || audio.paused || range.disabled) {
      throw new Error("Seeking in a playing recitation must move its audio and keep it playing.");
    }
    toggle.click();
    if (!text.hidden || audio.paused) {
      throw new Error("The minus must hide the text without interrupting playback.");
    }
    button.click();
    button.click();
    if (text.hidden || toggle.getAttribute("aria-expanded") !== "true") {
      throw new Error("Resuming playback must reopen the invocation.");
    }
    button.click();
    if (text.hidden || !audio.paused) {
      throw new Error("Pausing the recitation must keep the invocation visible.");
    }
    range.value = "3";
    range.dispatchEvent(new window.Event("input", {bubbles:true}));
    if (audio.currentTime !== 3 || !audio.paused) {
      throw new Error("Seeking in a paused recitation must set its position without starting audio.");
    }
    button.click();
    audio.currentTime = 20;
    audio.ended = true;
    audio.paused = true;
    audio.dispatchEvent(new window.Event("ended"));
    if (!text.hidden || toggle.getAttribute("aria-expanded") !== "false") {
      throw new Error("The invocation must close automatically when its audio ends.");
    }
    range.value = "6";
    range.dispatchEvent(new window.Event("input", {bubbles:true}));
    button.click();
    if (audio.currentTime !== 6 || audio.paused || text.hidden) {
      throw new Error("An ended recitation must allow selecting a passage and reopening its text with Play.");
    }
    button.click();
    toggle.click();
    toggle.click();
    audio.duration = 0.05;
    if (text.hidden) {
      throw new Error("The plus must reopen the invocation after playback ends.");
    }
    toggle.click();
  }
  const texts = [...document.querySelectorAll(".recitation-text")];
  const prefix = firstChapter ? "iti samādhipādaḥ\n" : "iti sādhanapādaḥ\n";
  const suffix = firstChapter ? "" : "\natha sādhanapādaḥ";
  if (texts.length !== 2 || prefix + texts[0].textContent !== texts[1].textContent + suffix || texts[0].id === texts[1].id) {
    throw new Error("Recitation boxes must retain the shared invocation and each chapter's opening and closing formulas.");
  }
}


async function verifyDetailsPage(filePath) {
  const errors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on("jsdomError", (error) => errors.push(error.message));
  const dom = new JSDOM(fs.readFileSync(filePath, "utf-8"), {
    beforeParse: installBrowserStubs,
    resources: "usable",
    runScripts: "dangerously",
    url: `${pathToFileURL(filePath).href}?approfondimenti=1#chapter=1`,
    virtualConsole
  });
  try {
    const {document} = dom.window;
    await waitFor(dom.window, () => document.querySelectorAll("article.sutra").length === 51, "details chapter 1");
    await verifySutraSeeking(dom.window);
    await verifyRecitations(dom.window);
    if (document.querySelector(".chapter-cover .subtitle, .cover-note")) {
      throw new Error("The details view restored removed cover content.");
    }
    const explanations = document.querySelectorAll(".sutra-explanation");
    if (explanations.length !== 51 || document.querySelector(".sutra-explanation[open]")) {
      throw new Error("The details view must expose 51 initially collapsed explanations.");
    }
    if (!document.querySelector(".chapter-introduction-text")?.textContent.trim()) {
      throw new Error("The details chapter introduction is missing.");
    }
    if (document.querySelectorAll(".meaning").length !== 51 || document.querySelectorAll(".words").length !== 51) {
      throw new Error("The details view must retain meanings and word definitions.");
    }
    explanations[0].querySelector("summary").click();
    if (!explanations[0].open || explanations[0].querySelector("p").textContent.trim().length < 80) {
      throw new Error("The details explanation does not expand with its content.");
    }
    document.querySelector("#chapter-button").click();
    await waitFor(dom.window, () => document.querySelectorAll("article.sutra").length === 55, "details chapter 2");
    if (document.querySelectorAll(".sutra-explanation").length !== 55 || !document.querySelector(".chapter-introduction")) {
      throw new Error("Chapter navigation lost the details content.");
    }
    const publicUrl = new URL(document.querySelector(".details-link").href);
    if (publicUrl.searchParams.has("approfondimenti") || publicUrl.hash !== "#chapter=2") {
      throw new Error("The return link must hide details and preserve chapter 2.");
    }
    document.querySelector("#home-button").click();
    await waitFor(dom.window, () => document.querySelectorAll(".chapter-card").length === 2, "details home");
    document.querySelector("#verification-next").click();
    document.querySelector("#verification-solution").click();
    if (!document.querySelector(".verification-solution-meaning")?.textContent.includes("Ora comincia")) {
      throw new Error("The details verification solution must include its meaning.");
    }
    document.querySelector('[data-chapter-link="2"]').click();
    await waitFor(dom.window, () => document.querySelectorAll(".sutra-explanation").length === 55, "details retained through home");
    if (errors.length) {
      throw new Error(`Details DOM errors: ${JSON.stringify(errors)}`);
    }
  } finally {
    dom.window.close();
  }
}


async function main() {
  await verifyPage(path.join(root, "index.html"));
  await verifyDetailsPage(path.join(root, "index.html"));
  const embeddedPath = path.join(root, "dist/sutra_by_heart_embedded.html");
  if (fs.existsSync(embeddedPath)) {
    await verifyPage(embeddedPath);
    await verifyDetailsPage(embeddedPath);
    console.log("DOM smoke tests passed for separate and embedded builds.");
  } else {
    console.log("DOM smoke tests passed for the separate build.");
  }
}


main().catch((error) => {
  console.error(error);
  process.exit(1);
});
