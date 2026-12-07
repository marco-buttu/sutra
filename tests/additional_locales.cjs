const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {JSDOM} = require('jsdom');
const root = path.resolve(__dirname, '..');
const bundle = fs.readFileSync(path.join(root, 'data/content.bundle.js'), 'utf8');
const application = fs.readFileSync(path.join(root, 'js/sutra-by-heart.js'), 'utf8');
const requested = process.argv.slice(2);
const locales = requested.length ? requested : ['de', 'zh-CN', 'fa'];
function page(locale, number, details, embedded) {
  const dom = new JSDOM(embedded ? fs.readFileSync(path.join(root, 'dist/sutra_by_heart_embedded.html'), 'utf8') : '<div id="app"></div>', {
    url: `https://example.org/sutra/?lang=${locale}${details ? '&approfondimenti=1' : ''}${number ? `#chapter=${number}` : ''}`,
    runScripts: embedded ? 'dangerously' : 'outside-only',
    beforeParse(window) {
      window.scrollTo = () => {};
      window.Audio = class extends window.EventTarget {
        constructor() { super(); this.paused=true; this.currentTime=0; this.duration=60; }
        pause() { this.paused=true; }
        play() { this.paused=false; this.dispatchEvent(new window.Event('play')); return Promise.resolve(); }
        removeAttribute() {} load() {}
      };
    }
  });
  if (!embedded) { dom.window.eval(bundle); dom.window.eval(application); }
  return dom;
}
let cases = 0;
for (const locale of locales) for (const embedded of [false,true]) for (const details of [false,true]) for (const number of [1,2]) {
  const dom=page(locale,number,details,embedded);
  try {
    const {document}=dom.window;
    assert.equal(document.documentElement.lang,locale,`${locale} chapter ${number} must use its translation`);
    const data=dom.window.SUTRA_BY_HEART_DATA;
    const translated=data.locales[locale].chapters.find(c=>c.chapterId===`chapter_${number}`);
    const source=data.locales.it.chapters.find(c=>c.chapterId===`chapter_${number}`);
    assert.equal(document.querySelectorAll('.sutra').length,number===1 ? 51 : 55);
    translated.sutras.forEach((sutra,index)=>{
      const article=document.getElementById(sutra.sutraId);
      assert.deepEqual([...article.querySelectorAll('.word-term')].map(e=>e.textContent),Array.from(source.sutras[index].wordMeanings,e=>e.term));
      assert.equal(article.querySelector('.pronunciation').hidden,!details);
      assert.equal(article.querySelector('.pronunciation').textContent,sutra.pronunciation);
      assert.equal(sutra.meaning,null);
      assert.equal(sutra.explanation,null);
      assert.ok(article.querySelector('.words').textContent.includes(sutra.wordMeanings[0].meaning));
      if(details) {
        assert.equal(article.querySelector('.meaning').lang,'it');
        assert.ok(article.querySelector('.meaning').textContent.includes(source.sutras[index].meaning));
        assert.equal(article.querySelector('.sutra-explanation-text').lang,'it');
      } else {
        assert.equal(article.querySelector('.meaning'),null);
        assert.equal(article.querySelector('.sutra-explanation'),null);
      }
    });
    const italian=new URL(document.querySelector('.language-switcher a[lang="it"]').href);
    assert.equal(italian.pathname,'/sutra/');
    assert.equal(italian.hash,`#chapter=${number}`);
    assert.equal(italian.searchParams.has('approfondimenti'),details);
    assert.equal(document.querySelector('.language-switcher [aria-current="true"]').lang,locale);
    const publicDetailsLink=new URL(document.querySelector('.details-link').href);
    assert.equal(publicDetailsLink.searchParams.get('lang'),locale);
    assert.equal(publicDetailsLink.searchParams.has('approfondimenti'),!details);
    const play=document.querySelector('.sutra .audio-button');play.click();
    assert.equal(play.querySelector('.audio-label').textContent,data.locales[locale].ui.audio.pause);
    if(locale==='fa') {
      assert.equal(document.documentElement.dir,'rtl');
      assert.equal(document.querySelector('.sanskrit').dir,'ltr');
      assert.equal(document.querySelector('.number').dir,'ltr');
      assert.equal(document.querySelector('.audio-time').dir,'ltr');
      if(details) assert.equal(document.querySelector('.meaning').dir,'ltr');
    }
    cases++;
  } finally {dom.window.close();}
}
for(const locale of locales) {
  const dom=page(locale,null,false,false);
  try {
    assert.equal(dom.window.document.documentElement.lang,locale);
    assert.equal(dom.window.document.querySelector('.locale-notice'),null);
    assert.equal(dom.window.document.documentElement.dir,locale==='fa'?'rtl':'ltr');
  } finally {dom.window.close();}
}
console.log(`${cases} translated chapter cases passed for ${locales.join(', ')} (public/details; separate/embedded).`);
