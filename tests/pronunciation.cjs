const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {JSDOM} = require('jsdom');
const root = path.resolve(__dirname, '..');
const bundle = fs.readFileSync(path.join(root, 'data/content.bundle.js'), 'utf8');
const app = fs.readFileSync(path.join(root, 'js/sutra-by-heart.js'), 'utf8');
for (const details of [false, true]) for (const embedded of [false, true]) for (const locale of ['it','en','fr','es','de','zh-CN','fa']) {
  const dom = new JSDOM(embedded ? fs.readFileSync(path.join(root, 'dist/sutra_by_heart_embedded.html'), 'utf8') : '<div id="app"></div>', {
    url: `https://example.org/sutra/?lang=${locale}${details ? '&approfondimenti=1' : ''}#chapter=1`,
    runScripts: embedded ? 'dangerously' : 'outside-only',
    beforeParse(w) { w.scrollTo = () => {}; w.Audio = class extends w.EventTarget { pause() {} load() {} removeAttribute() {} }; }
  });
  try {
    const w = dom.window, d = w.document;
    if (!embedded) { w.eval(bundle); w.eval(app); }
    const data = w.SUTRA_BY_HEART_DATA;
    assert.equal(data.sutras.find(s => s.id === 'sutra_1_26').sanskrit, 'pūrveṣām api guruḥ kālena anavacchedāt');
    assert.equal(data.sutras.find(s => s.id === 'sutra_1_26').initialWord, 'pūrveṣām');
    assert.equal(data.sutras.find(s => s.id === 'sutra_2_03').sanskrit, 'avidyā asmitā rāga dveṣa abhiniveśāḥ pañca kleśāḥ');
    for (const chapter of [1,2]) {
      if (chapter === 2) { w.location.hash = 'chapter=2'; w.dispatchEvent(new w.HashChangeEvent('hashchange')); }
      const localized = data.locales[locale].chapters.find(c => c.chapterId === `chapter_${chapter}`);
      const footer=d.querySelector('.site-footer'),ui=data.locales[locale].ui;
      assert.equal(d.querySelector('#app').lastElementChild,footer);
      assert.equal(footer.lang,locale);
      assert.equal(footer.dir,locale==='fa'?'rtl':'ltr');
      assert.equal(footer.querySelector('p').textContent,ui.navigation.contributePrompt.replace('{contact}',ui.navigation.contactLabel));
      assert.equal(footer.querySelector('a').textContent,ui.navigation.contactLabel);
      assert.equal(footer.querySelector('a').href,'https://www.instagram.com/marco.buttu/');
      assert.equal(d.querySelector('.pronunciation-help'), null);
      assert.equal(data.locales[locale].ui.sutra.pronunciationHelpLabel, undefined);
      assert.equal(data.locales[locale].ui.sutra.pronunciationHelp, undefined);
      for (const sutra of localized.sutras) {
        if (sutra.sutraId === 'sutra_1_26') {
          assert.equal(sutra.wordMeanings[0].term, 'pūrveṣām');
          assert.ok(!sutra.wordMeanings.some(word => word.term === 'sa'));
        }
        if (sutra.sutraId === 'sutra_2_03') {
          const glosses = {it:'cinque',en:'five',fr:'cinq',es:'cinco',de:'fünf','zh-CN':'五',fa:'پنج'};
          assert.equal(sutra.wordMeanings.at(-2).term, 'pañca');
          assert.equal(sutra.wordMeanings.at(-2).meaning, glosses[locale]);
        }
        const article = d.getElementById(sutra.sutraId), guide = article.querySelector('.pronunciation');
        assert.equal(guide.hidden, !details);
        assert.equal(guide.dir, 'ltr', 'Latin pronunciation aids remain LTR in Persian');
        assert.equal(guide.previousElementSibling.className, 'sanskrit');
        assert.equal(guide.textContent, sutra.pronunciation);
        assert.equal(sutra.initialPronunciation, sutra.pronunciation.split(/\s+/)[0]);
        const canonical = data.sutras.find(s => s.id === sutra.sutraId);
        assert.equal(article.querySelector('.sanskrit').textContent, canonical.sanskrit);
        assert.equal(sutra.pronunciation.split(/\s+/).length, canonical.sanskrit.split(/\s+/).length);
        assert.equal(Array.from(sutra.hintPronunciations).join(' '), sutra.pronunciation);
        assert.equal(!!article.querySelector('.meaning'), details);
        assert.equal(!!article.querySelector('.sutra-explanation'), details);
      }
    }
  } finally { dom.window.close(); }
}
console.log('Hidden-only pronunciation, removed legends and hint alignment passed for both chapters, seven languages, and both builds.');
