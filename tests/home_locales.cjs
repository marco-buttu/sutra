const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {JSDOM} = require('jsdom');
const root = path.resolve(__dirname, '..');
const application = fs.readFileSync(path.join(root,'js/sutra-by-heart.js'),'utf8');
const bundle = fs.readFileSync(path.join(root,'data/content.bundle.js'),'utf8');
const interpolate = (text, values) => text.replace(/\{(\w+)\}/g, (_,key) => values[key]);
async function check(locale, details, embedded) {
  const dom = new JSDOM(embedded ? fs.readFileSync(path.join(root,'dist/sutra_by_heart_embedded.html'),'utf8') : '<div id="app"></div>', {
    url:`https://example.org/sutra/${details?'full/':''}?lang=${locale}`,
    runScripts:embedded?'dangerously':'outside-only',
    beforeParse(w) {
      w.scrollTo=()=>{}; w.Math.random=()=>0;
      w.Audio=class extends w.EventTarget {
        constructor(){super();this.paused=true;this.currentTime=0;this.duration=60;}
        play(){this.paused=false;this.dispatchEvent(new w.Event('play'));return Promise.resolve();}
        pause(){this.paused=true;this.dispatchEvent(new w.Event('pause'));}
        load(){} removeAttribute(){}
      };
    }
  });
  try {
    const w=dom.window,d=w.document;
    if(!embedded){w.eval(bundle);w.eval(application);}
    const data=w.SUTRA_BY_HEART_DATA,ui=data.locales[locale].ui;
    assert.equal(d.documentElement.lang,locale);
    assert.equal(d.documentElement.dir,locale==='fa'?'rtl':'ltr');
    assert.equal(d.querySelector('.locale-notice'),null);
    assert.equal(d.querySelector('.sequence-current-pronunciation'),null);
    const footer=d.querySelector('.site-footer');
    assert.equal(d.querySelector('#app').lastElementChild,footer);
    assert.equal(footer.lang,locale);
    assert.equal(footer.dir,locale==='fa'?'rtl':'ltr');
    assert.equal(footer.querySelector('p').textContent,ui.navigation.contributePrompt.replace('{contact}',ui.navigation.contactLabel));
    assert.equal(footer.querySelector('a').textContent,ui.navigation.contactLabel);
    assert.equal(footer.querySelector('a').href,'https://www.instagram.com/marco.buttu/');
    assert.equal(d.querySelector('.panel-title').textContent,ui.home.studyTitle);
    assert.equal(d.querySelector('.study-panel .panel-description'),null);
    assert.equal(d.querySelector('#verification-title').textContent,ui.verification.title);
    assert.equal(d.querySelector('#sequence-status').textContent.trim(),ui.continuous.ready);
    assert.equal(d.querySelector('.cover-credit-authors, .cover-author-list'),null);
    assert.equal(d.querySelectorAll('.cover-credit a').length,1);
    const voiceCredit=d.querySelector('.cover-credit:not(.cover-credit-authors)');
    assert.equal(voiceCredit.textContent.replace(/\s+/g,' ').trim(),`${ui.cover.voiceLabel} Guruji Vijay Kumar`);
    assert.equal(voiceCredit.querySelector('a').href,data.catalog.credits.voiceUrl);
    if(locale==='it')assert.equal(ui.cover.voiceLabel,'Recitazione del nostro maestro,');
    if(locale==='en')assert.equal(ui.cover.voiceLabel,'Chanted by our teacher,');
    assert.equal(d.querySelector('.language-switcher').querySelectorAll('a').length,7,'Home must offer all seven languages');
    for(const link of d.querySelectorAll('.language-switcher a')) {
      const url=new URL(link.href);
      assert.equal(url.pathname,details?'/sutra/full/':'/sutra/');
      assert.equal(url.searchParams.has('approfondimenti'),false);
    }
    const note=d.querySelector('.cover-note');
    if(details) {
      assert.ok(note);assert.equal(note.open,false);
      assert.equal(note.querySelector('summary').textContent,ui.cover.importantNoteTitle);
      assert.equal(note.querySelector('p').textContent,ui.cover.importantNote);
      const link=note.querySelector('p a');
      assert.equal(link.textContent,'Vijay Kumar');
      assert.equal(link.href,data.catalog.credits.voiceUrl);
      note.querySelector('summary').click();assert.equal(note.open,true);
    } else {assert.equal(note,null);assert.ok(!d.querySelector('#app').textContent.includes(ui.cover.importantNote));}
    assert.equal(d.querySelector('.details-link'),null);
    if(!details) for(const link of d.querySelectorAll('a')) {
      assert.ok(!/\/full(?:\/|$)/.test(new URL(link.href).pathname),'Public home must not link to /full');
    }

    // Exercise translated runtime states and second-chapter inherited meanings.
    const mode=d.querySelector('#verification-mode');mode.value='chapter';mode.dispatchEvent(new w.Event('change'));
    const chapter=d.querySelector('#verification-chapter');chapter.value='2';chapter.dispatchEvent(new w.Event('change'));
    d.querySelector('#verification-next').click();
    assert.equal(d.querySelector('.verification-number').textContent,interpolate(ui.verification.prompt,{number:'2.1'}));
    d.querySelector('#verification-hint').click();
    assert.equal(d.querySelector('.verification-hint-sanskrit').textContent,'tapaḥ');
    d.querySelector('#verification-solution').click();
    assert.equal(d.querySelector('.verification-solution .audio-button').getAttribute('aria-label'),interpolate(ui.verification.playLabel,{number:'2.1'}));
    const meaning=d.querySelector('.verification-meaning-text');
    if(details) {
      assert.equal(meaning.lang,'it');assert.equal(meaning.dir,'ltr');
      assert.equal(d.querySelector('.verification-details-notice')?.textContent,locale==='it'?undefined:ui.verification.untranslatedMeaning);
    } else assert.equal(meaning,null);
    d.querySelector('#sequence-bell').checked=false;
    d.querySelector('#sequence-play').click();
    for(let n=0;n<10;n++) await Promise.resolve();
    assert.equal(d.querySelector('#sequence-play').textContent.trim(),ui.continuous.pause);
    assert.equal(d.querySelector('#sequence-status').textContent,interpolate(ui.continuous.trackStatus,{state:ui.continuous.playingState,number:'1.1',current:1,total:51}));
    d.querySelector('#sequence-stop').click();
    assert.equal(d.querySelector('#sequence-play').textContent.trim(),ui.continuous.start);
    d.querySelector('[data-chapter-link="2"]').click();
    await new Promise(resolve=>w.setTimeout(resolve,0));
    assert.equal(d.documentElement.lang,locale);
    assert.equal(d.querySelectorAll('.sutra').length,55);
    d.querySelector('#home-button').click();
    await new Promise(resolve=>w.setTimeout(resolve,0));
    assert.equal(d.documentElement.lang,locale);
    assert.equal(!!d.querySelector('.cover-note'),details);
  } finally {dom.window.close();}
}
(async()=>{
  for(const locale of ['it','en','fr','es','de','zh-CN','fa'])for(const details of [false,true])for(const embedded of [false,true])await check(locale,details,embedded);
  console.log('28 translated home cases passed: public/hidden, normal/embedded, runtime controls, attribution, routes and inherited notes.');
})().catch(error=>{console.error(error);process.exitCode=1;});
