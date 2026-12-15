const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {JSDOM} = require('jsdom');
const root = path.resolve(__dirname, '..');
const application = fs.readFileSync(path.join(root, 'js/sutra-by-heart.js'), 'utf8');
const bundle = fs.readFileSync(path.join(root, 'data/content.bundle.js'), 'utf8');
function page(query, embedded = false) {
  const dom = new JSDOM(embedded ? fs.readFileSync(path.join(root, 'dist/sutra_by_heart_embedded.html'), 'utf8') : '<div id="app"></div>', {
    url: `https://example.org/sutra/${query}`, runScripts: embedded ? 'dangerously' : 'outside-only',
    beforeParse(window) {
      window.scrollTo = () => {};
      window.Audio = class extends window.EventTarget {
        constructor() { super(); this.paused = true; this.currentTime = 0; this.duration = 60; }
        pause() { this.paused = true; }
        play() { this.paused = false; this.dispatchEvent(new window.Event('play')); return Promise.resolve(); }
        removeAttribute() {} load() {}
      };
    }
  });
  if (!embedded) { dom.window.eval(bundle); dom.window.eval(application); }
  return dom;
}
for (const embedded of [false, true]) {
  const dom = page('full/?lang=en#chapter=1', embedded);
  try {
    const {document} = dom.window;
    assert.equal(document.documentElement.lang, 'en', 'Chapter 1 must use English');
    assert.equal(document.querySelectorAll('.sutra').length, 51);
    assert.equal(document.querySelector('#home-button').textContent, 'Back to home');
    assert.match(document.querySelector('#sutra_1_02 .words').textContent, /mind/);
    assert.match(document.querySelector('#sutra_1_02 .meaning').textContent, /cessation/);
    assert.match(document.querySelector('#sutra_1_51 .sutra-explanation-text').textContent, /seedless/);
    assert.equal(document.querySelector('.language-switcher [aria-current="true"]').lang, 'en');
    const italian = new URL(document.querySelector('.language-switcher a[lang="it"]').href);
    assert.equal(italian.pathname, '/sutra/full/');
    assert.equal(italian.hash, '#chapter=1');
    assert.equal(italian.searchParams.has('approfondimenti'), false);
    assert.equal(italian.searchParams.get('lang'), 'it');
    assert.equal(document.querySelector('.details-link'), null);
    const sutraPlay = document.querySelector('#sutra_1_02 .audio-button');
    sutraPlay.click();
    assert.equal(sutraPlay.querySelector('.audio-label').textContent, 'Pause');
    dom.window.history.replaceState(null, '', '?lang=en#chapter=2');
    dom.window.dispatchEvent(new dom.window.HashChangeEvent('hashchange'));
    assert.equal(document.documentElement.lang, 'en', 'Chapter 2 must use English glossaries');
    assert.equal(document.querySelector('#home-button').textContent, 'Back to home');
    assert.equal(document.querySelectorAll('.sutra').length, 55);
    assert.match(document.querySelector('#sutra_2_01 .words').textContent, /discipline, austerity/);
    assert.match(document.querySelector('#sutra_2_55 .words').textContent, /mastery, control/);
    assert.equal(document.querySelector('#sutra_2_01 .meaning').lang, 'it');
    assert.match(document.querySelector('#sutra_2_01 .meaning').textContent, /La disciplina/);
    assert.equal(document.querySelector('#sutra_2_01 .sutra-explanation-text').lang, 'it');
    assert.equal(document.querySelector('.chapter-introduction-text').lang, 'it');
    assert.match(document.querySelector('.details-locale-notice').textContent, /available in Italian/);
    assert.equal(document.querySelector('.language-switcher [aria-current="true"]').lang, 'en');
    assert.equal(document.querySelector('.locale-notice'), null);
    dom.window.history.replaceState(null, '', '?lang=en#chapter=1');
    dom.window.dispatchEvent(new dom.window.HashChangeEvent('hashchange'));
    assert.equal(document.documentElement.lang, 'en');
  } finally { dom.window.close(); }
}
for (const query of ['?lang=en', '?lang=fr', '?lang=unknown#chapter=1', '#chapter=1', '?lang=en&approfondimenti=1#chapter=1']) {
  const dom = page(query);
  try {
    assert.equal(dom.window.document.documentElement.lang, query === '?lang=fr' ? 'fr' : 'en');
    assert.equal(dom.window.document.querySelector('.locale-notice'), null);
    if (query.endsWith('#chapter=1')) {
      assert.equal(dom.window.document.querySelector('.meaning'), null);
      assert.equal(dom.window.document.querySelector('.sutra-explanation'), null);
      for (const link of dom.window.document.querySelectorAll('a')) {
        assert.ok(!/\/full(?:\/|$)/.test(new URL(link.href).pathname), 'Public chapters must not link to /full');
      }
    }
  } finally { dom.window.close(); }
}
for (const embedded of [false, true]) {
  const dom = page('?lang=en#chapter=2', embedded);
  try {
    const {document} = dom.window;
    assert.equal(document.documentElement.lang, 'en');
    assert.equal(document.querySelector('.meaning'), null);
    assert.equal(document.querySelector('.sutra-explanation'), null);
    assert.equal(document.querySelector('.details-locale-notice'), null);
    assert.equal(document.querySelectorAll('.sutra').length, 55);
    assert.match(document.querySelector('.opening .recitation-title').textContent, /Opening recitation and chapter opening/);
    assert.match(document.querySelector('.closing .recitation-title').textContent, /Chapter closing and closing recitation/);
  } finally { dom.window.close(); }
}
for (const embedded of [false, true]) {
  const dom = page('full/?lang=fr#chapter=1', embedded);
  try {
    const {document} = dom.window;
    assert.equal(document.documentElement.lang, 'fr', 'Chapter 1 must offer French word meanings');
    assert.equal(document.querySelectorAll('.sutra').length, 51);
    assert.equal(document.querySelector('#home-button').textContent, "Retour à l'accueil");
    assert.match(document.querySelector('#sutra_1_02 .words').textContent, /esprit/);
    assert.match(document.querySelector('#sutra_1_12 .words').textContent, /non-attachement/);
    assert.match(document.querySelector('#sutra_1_51 .words').textContent, /sans germe/);
    assert.equal(document.querySelector('#sutra_1_02 .meaning').lang, 'it');
    assert.match(document.querySelector('#sutra_1_02 .meaning').textContent, /Lo yoga/);
    assert.match(document.querySelector('.details-locale-notice').textContent, /disponibles en italien/);
    const en = new URL(document.querySelector('.language-switcher a[lang="en"]').href);
    assert.equal(en.hash, '#chapter=1');
    assert.equal(en.searchParams.has('approfondimenti'), false);
    assert.equal(en.pathname, '/sutra/full/');
    assert.equal(en.searchParams.get('lang'), 'en');
    dom.window.history.replaceState(null, '', '?lang=fr#chapter=2');
    dom.window.dispatchEvent(new dom.window.HashChangeEvent('hashchange'));
    assert.equal(document.documentElement.lang, 'fr', 'Chapter 2 must offer French word meanings');
    assert.equal(document.querySelectorAll('.sutra').length, 55);
    assert.match(document.querySelector('#sutra_2_01 .words').textContent, /discipline, ascèse/);
    assert.match(document.querySelector('#sutra_2_55 .words').textContent, /maîtrise, contrôle/);
    assert.equal(document.querySelector('#sutra_2_01 .meaning').lang, 'it');
    assert.match(document.querySelector('#sutra_2_01 .meaning').textContent, /La disciplina/);
    assert.equal(document.querySelector('#sutra_2_01 .sutra-explanation-text').lang, 'it');
    assert.match(document.querySelector('.details-locale-notice').textContent, /disponibles en italien/);
    assert.equal(document.querySelector('.language-switcher [aria-current="true"]').lang, 'fr');
    const chapter2Italian = new URL(document.querySelector('.language-switcher a[lang="it"]').href);
    assert.equal(chapter2Italian.hash, '#chapter=2');
    assert.equal(chapter2Italian.searchParams.has('approfondimenti'), false);
    assert.equal(chapter2Italian.pathname, '/sutra/full/');
    dom.window.history.replaceState(null, '', '?lang=fr#chapter=1');
    dom.window.dispatchEvent(new dom.window.HashChangeEvent('hashchange'));
    assert.equal(document.documentElement.lang, 'fr');
  } finally { dom.window.close(); }
  const publicPage = page('?lang=fr#chapter=2', embedded);
  try {
    assert.equal(publicPage.window.document.documentElement.lang, 'fr');
    assert.equal(publicPage.window.document.querySelectorAll('.sutra').length, 55);
    assert.equal(publicPage.window.document.querySelector('.meaning'), null);
    assert.equal(publicPage.window.document.querySelector('.sutra-explanation'), null);
    assert.equal(publicPage.window.document.querySelector('.details-locale-notice'), null);
  } finally { publicPage.window.close(); }
}
for (const embedded of [false, true]) for (const details of [false, true]) {
  const dom = page(`${details ? 'full/' : ''}?lang=es#chapter=1`, embedded);
  try {
    const {document} = dom.window;
    assert.equal(document.documentElement.lang, 'es', 'Chapter 1 must offer Spanish word meanings');
    assert.equal(document.querySelectorAll('.sutra').length, 51);
    assert.equal(document.querySelector('#home-button').textContent, 'Volver al inicio');
    assert.match(document.querySelector('#sutra_1_02 .words').textContent, /mente/);
    assert.match(document.querySelector('#sutra_1_12 .words').textContent, /desapego/);
    assert.match(document.querySelector('#sutra_1_51 .words').textContent, /sin semilla/);
    assert.equal(document.querySelector('#sutra_1_02 .pronunciation').hidden, !details);
    if (details) {
      assert.equal(document.querySelector('#sutra_1_02 .meaning').lang, 'it');
      assert.match(document.querySelector('#sutra_1_02 .meaning').textContent, /Lo yoga/);
      assert.match(document.querySelector('.details-locale-notice').textContent, /disponibles en italiano/);
    } else {
      assert.equal(document.querySelector('.meaning'), null);
      assert.equal(document.querySelector('.sutra-explanation'), null);
    }
    const french = new URL(document.querySelector('.language-switcher a[lang="fr"]').href);
    assert.equal(french.hash, '#chapter=1');
    assert.equal(french.pathname, details ? '/sutra/full/' : '/sutra/');
    assert.equal(french.searchParams.has('approfondimenti'), false);
    dom.window.history.replaceState(null, '', '?lang=es#chapter=2');
    dom.window.dispatchEvent(new dom.window.HashChangeEvent('hashchange'));
    assert.equal(document.documentElement.lang, 'es', 'Chapter 2 must offer Spanish word meanings');
    assert.equal(document.querySelectorAll('.sutra').length, 55);
    assert.match(document.querySelector('#sutra_2_01 .words').textContent, /disciplina, ascesis/);
    assert.match(document.querySelector('#sutra_2_55 .words').textContent, /dominio, control/);
    assert.equal(document.querySelector('#sutra_2_01 .pronunciation').hidden, !details);
    if (details) {
      assert.equal(document.querySelector('#sutra_2_01 .meaning').lang, 'it');
      assert.match(document.querySelector('#sutra_2_01 .meaning').textContent, /La disciplina/);
      assert.equal(document.querySelector('#sutra_2_01 .sutra-explanation-text').lang, 'it');
    } else {
      assert.equal(document.querySelector('.meaning'), null);
    }
    assert.equal(document.querySelector('.language-switcher [aria-current="true"]').lang, 'es');
    dom.window.history.replaceState(null, '', '?lang=es#chapter=1');
    dom.window.dispatchEvent(new dom.window.HashChangeEvent('hashchange'));
    assert.equal(document.documentElement.lang, 'es');
  } finally { dom.window.close(); }
}
console.log('Locale routing, language links and translated content passed in separate and embedded builds.');
