const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {JSDOM}=require('jsdom');
const root=path.resolve(__dirname,'..');
const bundle=fs.readFileSync(path.join(root,'data/content.bundle.js'),'utf8');
const app=fs.readFileSync(path.join(root,'js/sutra-by-heart.js'),'utf8');
function page(query,embedded=false){
 const dom=new JSDOM(embedded?fs.readFileSync(path.join(root,'dist/sutra_by_heart_embedded.html'),'utf8'):'<div id="app"></div>',{url:`https://example.org/sutra/${query}`,runScripts:embedded?'dangerously':'outside-only',beforeParse(w){w.scrollTo=()=>{};w.Audio=class extends w.EventTarget{pause(){}load(){}removeAttribute(){}};}});
 if(!embedded){dom.window.eval(bundle);dom.window.eval(app);}return dom;
}
for(const embedded of [false,true])for(const query of ['#chapter=1','?lang=it#chapter=2','?lang=fr&approfondimenti=1#chapter=1','?lang=fa#chapter=2','']){
 const dom=page(query,embedded);try{
  const d=dom.window.document,nav=d.querySelector('.language-switcher');
  assert.equal(d.querySelector('.cover-inner').lastElementChild,nav,'Language picker must be last in cover');
  assert.deepEqual([...nav.querySelectorAll(':scope > .language-primary')].map(e=>e.lang),['en','it']);
  assert.deepEqual([...nav.querySelector('.language-options').children].map(e=>e.lang),['fr','es','zh-CN','de','fa']);
  assert.equal(nav.children.length,3,'Only two primary languages plus the menu');
  const menu=nav.querySelector('details'),summary=menu.querySelector('summary');
  assert.equal(menu.open,false);
  const active=d.documentElement.lang;
  const label=['en','it'].includes(active)?dom.window.SUTRA_BY_HEART_DATA.locales[active].ui.navigation.moreLanguages:dom.window.SUTRA_BY_HEART_DATA.locales[active].ui.metadata.languageName;
  assert.equal(summary.querySelector('.language-menu-label').textContent,label);
  summary.click();assert.equal(menu.open,true);
  summary.dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));assert.equal(menu.open,false);
  assert.equal(d.activeElement,summary);
  summary.click();d.querySelector('h1').click();assert.equal(menu.open,false);
  if(query.includes('chapter')){
   const url=new URL(nav.querySelector('a[lang="es"]').href);assert.equal(url.pathname,'/sutra/');assert.equal(url.hash,dom.window.location.hash);assert.equal(url.searchParams.get('lang'),'es');assert.equal(url.searchParams.has('approfondimenti'),query.includes('approfondimenti=1'));
  }
  if(query==='#chapter=1')assert.equal(active,'en','Visitors start in English');
  if(!query)assert.equal(active,'en','Home starts in English');
 }finally{dom.window.close();}
}
console.log('Cover language menu, ordering, default and dismissal passed in both builds.');
