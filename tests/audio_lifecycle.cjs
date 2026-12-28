const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const {JSDOM} = require("jsdom");

const root = path.resolve(__dirname, "..");
const bundle = fs.readFileSync(path.join(root, "data/content.bundle.js"), "utf8");
const application = fs.readFileSync(path.join(root, "js/sutra-by-heart.js"), "utf8");

function page(t, route = "") {
  let audio;
  let now = 1000;
  let nextTimer = 0;
  const timers = new Map();
  const dom = new JSDOM('<div id="app"></div>', {
    url: `https://example.org/sutra/?lang=en${route}`,
    runScripts: "outside-only",
    beforeParse(window) {
      window.scrollTo = () => {};
      window.Date.now = () => now;
      window.setTimeout = (callback, delay = 0) => {
        const id = ++nextTimer;
        timers.set(id, {callback, at: now + delay});
        return id;
      };
      window.clearTimeout = (id) => timers.delete(id);
      // The browser's media element is the external boundary. Play promises
      // and media events are controlled independently to model queued events.
      window.Audio = class extends window.EventTarget {
        constructor() {
          super();
          this.requests = [];
          this.muted = false;
          this.src = "";
          audio = this;
        }
        set src(source) {
          this.source = source;
          this.paused = true;
          this.ended = false;
          this.currentTime = 0;
          this.duration = NaN;
          this.readyState = 0;
          this.error = null;
        }
        get src() { return this.source; }
        event(name) { this.dispatchEvent(new window.Event(name)); }
        play() {
          this.paused = false;
          this.ended = false;
          this.event("play");
          return new Promise((resolve, reject) => this.requests.push({resolve, reject}));
        }
        pause() {
          if (!this.paused) {
            this.paused = true;
            this.event("pause");
          }
        }
        load() {}
        removeAttribute(name) { if (name === "src") this.src = ""; }
        metadata(duration) {
          this.duration = duration;
          this.readyState = 1;
          this.event("loadedmetadata");
        }
        finish() {
          this.paused = true;
          this.ended = true;
          this.event("ended");
        }
        fail() {
          this.error = {code: 2, message: "Media download failed."};
          this.paused = true;
          this.event("error");
        }
      };
    }
  });
  t.after(() => dom.window.close());
  dom.window.eval(bundle);
  dom.window.eval(application);
  const query = (selector) => dom.window.document.querySelector(selector);
  return {
    audio,
    query,
    click: (selector) => query(selector).click(),
    navigate(route) {
      dom.window.history.replaceState(null, "", `?lang=en${route}`);
      dom.window.dispatchEvent(new dom.window.HashChangeEvent("hashchange"));
    },
    advance(milliseconds) {
      const target = now + milliseconds;
      while (true) {
        const pending = [...timers].filter(([, timer]) => timer.at <= target)
          .sort((left, right) => left[1].at - right[1].at)[0];
        if (!pending) break;
        const [id, timer] = pending;
        timers.delete(id);
        now = timer.at;
        timer.callback();
      }
      now = target;
    },
    pendingTimers: () => timers.size
  };
}

async function flush() {
  for (let index = 0; index < 5; index += 1) await Promise.resolve();
}

function startBeforeWithBell(p) {
  p.query("#sequence-pause-mode").value = "before";
  p.query("#sequence-bell").checked = true;
  p.click("#sequence-play");
  p.audio.requests.at(-1).resolve();
  p.audio.finish();
}

test("a superseded single play rejection cannot reset the next sutra", async (t) => {
  const p = page(t, "#chapter=1");
  const first = "#sutra_1_01 .audio-button";
  const second = "#sutra_1_02 .audio-button";
  p.click(first);
  const old = p.audio.requests.at(-1);
  p.click(second);
  p.audio.requests.at(-1).resolve();
  old.reject(new Error("Interrupted"));
  await flush();
  assert.equal(p.query(second).getAttribute("aria-pressed"), "true");
  p.click(second);
  assert.equal(p.query(second).getAttribute("aria-pressed"), "false");
  assert.equal(p.audio.paused, true);
});

test("a rejected old sequence cannot stop a newly started sequence", async (t) => {
  const p = page(t);
  p.click("#sequence-play");
  const old = p.audio.requests.at(-1);
  p.click("#sequence-stop");
  p.click("#sequence-play");
  p.audio.requests.at(-1).resolve();
  old.reject(new Error("Interrupted"));
  await flush();
  assert.equal(p.query("#sequence-stop").disabled, false);
  assert.equal(p.query("#sequence-play").getAttribute("aria-pressed"), "true");
  assert.equal(p.audio.paused, false);
});

test("stopping priming restores audible playback and ignores its late completion", async (t) => {
  const p = page(t);
  p.query("#sequence-pause-mode").value = "before";
  p.query("#sequence-bell").checked = false;
  p.click("#sequence-play");
  const old = p.audio.requests.at(-1);
  p.click("#sequence-stop");
  p.query("#sequence-pause-mode").value = "none";
  p.click("#sequence-play");
  p.audio.requests.at(-1).resolve();
  assert.equal(p.audio.muted, false, "The new track must not inherit priming's mute");
  old.resolve();
  await flush();
  assert.equal(p.audio.paused, false);
  assert.equal(p.query("#sequence-play").getAttribute("aria-pressed"), "true");
});

test("metadata that never becomes available terminates the sequence with an error", async (t) => {
  const p = page(t);
  startBeforeWithBell(p);
  assert.equal(p.query("#sequence-stop").disabled, false);
  p.advance(60000);
  await flush();
  assert.equal(p.query("#sequence-stop").disabled, true);
  assert.equal(p.query("#sequence-status").textContent, "Unable to play sutra 1.1.");
});

test("stopping metadata loading cancels its timeout before a new sequence begins", async (t) => {
  const p = page(t);
  startBeforeWithBell(p);
  assert.ok(p.pendingTimers() > 0, "A pending metadata load must have a deadline");
  p.click("#sequence-stop");
  assert.equal(p.pendingTimers(), 0);
  p.query("#sequence-pause-mode").value = "none";
  p.click("#sequence-play");
  p.audio.requests.at(-1).resolve();
  await flush();
  p.advance(60000);
  await flush();
  assert.equal(p.query("#sequence-play").getAttribute("aria-pressed"), "true");
});

test("replaying during metadata loading ignores an obsolete media error", async (t) => {
  const p = page(t);
  startBeforeWithBell(p);
  p.audio.metadata(0.1);
  await flush();
  p.advance(100);
  p.audio.requests.at(-1).resolve();
  p.audio.finish();
  assert.equal(p.query("#sequence-repeat-current").disabled, false);
  p.click("#sequence-repeat-current");
  p.audio.requests.at(-1).resolve();
  p.audio.event("error"); // The prior source was aborted; no current MediaError.
  await flush();
  assert.equal(p.query("#sequence-stop").disabled, false);
  assert.equal(p.audio.src, "audio/sutra_1_01_vijay.mp3");
  assert.equal(p.audio.paused, false);
});

test("a queued pause event does not pause a currently playing track", (t) => {
  const p = page(t);
  p.click("#sequence-play");
  p.audio.event("pause");
  assert.equal(p.query("#sequence-play").getAttribute("aria-pressed"), "true");
});

test("a queued ended event does not advance a track that is not ended", (t) => {
  const p = page(t);
  p.click("#sequence-play");
  p.audio.event("ended");
  assert.equal(p.audio.src, "audio/sutra_1_01_vijay.mp3");
});

test("a failed single play displays a localized error and allows retry", async (t) => {
  const p = page(t, "#chapter=1");
  const button = "#sutra_1_01 .audio-button";
  p.click(button);
  p.audio.requests.at(-1).reject(new Error("Cannot play"));
  await flush();
  const error = p.query("#sutra_1_01 .audio-error");
  assert.ok(error && !error.hidden);
  assert.equal(error.textContent, "Unable to play the audio.");
  p.click(button);
  p.audio.requests.at(-1).resolve();
  await flush();
  assert.equal(error.hidden, true);
  assert.equal(p.query(button).getAttribute("aria-pressed"), "true");
});

test("an error after single playback starts resets controls and reports failure", async (t) => {
  const p = page(t, "#chapter=1");
  p.click("#sutra_1_01 .audio-button");
  p.audio.requests.at(-1).resolve();
  p.audio.metadata(5);
  p.audio.fail();
  await flush();
  assert.equal(p.query("#sutra_1_01 .audio-button").getAttribute("aria-pressed"), "false");
  assert.equal(p.query("#sutra_1_01 .audio-seek").disabled, true);
  assert.equal(p.query("#sutra_1_01 .audio-error").textContent, "Unable to play the audio.");
});

test("an error after sequence playback starts releases the controls", async (t) => {
  const p = page(t);
  p.click("#sequence-play");
  p.audio.requests.at(-1).resolve();
  p.audio.fail();
  await flush();
  assert.equal(p.query("#sequence-stop").disabled, true);
  assert.equal(p.query("#sequence-status").textContent, "Unable to play sutra 1.1.");
});

test("priming that never starts times out and releases the sequence controls", async (t) => {
  const p = page(t);
  p.query("#sequence-pause-mode").value = "before";
  p.query("#sequence-bell").checked = false;
  p.click("#sequence-play");
  p.advance(60000);
  await flush();
  assert.equal(p.query("#sequence-stop").disabled, true);
  assert.equal(p.query("#sequence-status").textContent, "Unable to play sutra 1.1.");
  assert.equal(p.audio.muted, false);
});

test("a single play that never starts reports an error instead of remaining busy", async (t) => {
  const p = page(t, "#chapter=1");
  p.click("#sutra_1_01 .audio-button");
  p.advance(60000);
  await flush();
  assert.equal(p.query("#sutra_1_01 .audio-button").getAttribute("aria-pressed"), "false");
  assert.equal(p.query("#sutra_1_01 .audio-error").textContent, "Unable to play the audio.");
});

test("a failed sequence from an old route cannot stop a chapter's playback", async (t) => {
  const p = page(t);
  p.click("#sequence-play");
  const old = p.audio.requests.at(-1);
  p.navigate("#chapter=1");
  const button = "#sutra_1_01 .audio-button";
  p.click(button);
  p.audio.requests.at(-1).resolve();
  old.reject(new Error("Interrupted by navigation"));
  await flush();
  assert.equal(p.audio.src, "audio/sutra_1_01_vijay.mp3");
  assert.equal(p.audio.paused, false);
  assert.equal(p.query(button).getAttribute("aria-pressed"), "true");
  p.click(button);
  assert.equal(p.audio.paused, true);
});

test("metadata that becomes valid later starts the pause and cancels the loading deadline", async (t) => {
  const p = page(t);
  startBeforeWithBell(p);
  p.audio.metadata(NaN);
  p.audio.duration = 0.1;
  p.audio.event("durationchange");
  await flush();
  assert.equal(p.pendingTimers(), 1);
  p.advance(100);
  await flush();
  assert.equal(p.audio.src, "audio/sutra_1_01_vijay.mp3");
  assert.equal(p.audio.paused, false);
  p.audio.requests.at(-1).resolve();
  await flush();
  assert.equal(p.pendingTimers(), 0);
});
