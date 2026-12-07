const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {JSDOM} = require('jsdom');
const root = path.resolve(__dirname, '..');
const bundle = fs.readFileSync(path.join(root, 'data/content.bundle.js'), 'utf8');
const app = fs.readFileSync(path.join(root, 'js/sutra-by-heart.js'), 'utf8');
for (const embedded of [false, true]) for (const locale of ['it','en','fr','es','de','zh-CN','fa']) {
  const dom = new JSDOM(embedded ? fs.readFileSync(path.join(root, 'dist/sutra_by_heart_embedded.html'), 'utf8') : '<div id="app"></div>', {
    url: `https://example.org/sutra/?lang=${locale}#chapter=1`,
    runScripts: embedded ? 'dangerously' : 'outside-only',
    beforeParse(w) { w.scrollTo = () => {}; w.Audio = class extends w.EventTarget { pause() {} load() {} removeAttribute() {} }; }
  });
  try {
    const w = dom.window, d = w.document;
    if (!embedded) { w.eval(bundle); w.eval(app); }
    const data = w.SUTRA_BY_HEART_DATA;
    for (const chapter of [1,2]) {
      if (chapter === 2) { w.location.hash = 'chapter=2'; w.dispatchEvent(new w.HashChangeEvent('hashchange')); }
      const localized = data.locales[locale].chapters.find(c => c.chapterId === `chapter_${chapter}`);
      const help = d.querySelector('.pronunciation-help');
      assert.equal(help.open, false, 'Pronunciation legend starts collapsed');
      assert.equal(help.querySelector('p').lang, locale);
      assert.equal(help.querySelector('p').textContent, data.locales[locale].ui.sutra.pronunciationHelp);
      assert.ok(help.querySelector('p').textContent.length > 80, 'Readers need a localized convention explanation');
      help.querySelector('summary').click(); assert.equal(help.open, true);
      for (const sutra of localized.sutras) {
        const article = d.getElementById(sutra.sutraId), guide = article.querySelector('.pronunciation');
        assert.equal(guide.hidden, false);
        assert.equal(guide.dir, 'ltr', 'Latin pronunciation aids remain LTR in Persian');
        assert.equal(guide.previousElementSibling.className, 'sanskrit');
        assert.equal(guide.textContent, sutra.pronunciation);
        assert.equal(sutra.initialPronunciation, sutra.pronunciation.split(/\s+/)[0]);
        const canonical = data.sutras.find(s => s.id === sutra.sutraId);
        assert.equal(article.querySelector('.sanskrit').textContent, canonical.sanskrit);
        assert.equal(sutra.pronunciation.split(/\s+/).length, canonical.sanskrit.split(/\s+/).length);
        assert.equal(Array.from(sutra.hintPronunciations).join(' '), sutra.pronunciation);
        assert.equal(article.querySelector('.meaning'), null);
        assert.equal(article.querySelector('.sutra-explanation'), null);
      }
    }
  } finally { dom.window.close(); }
}
console.log('Localized pronunciation, legends and hint alignment passed for both chapters, seven languages, and both builds.');
