const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {test} = require("node:test");
const {JSDOM} = require("jsdom");

const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "admin/index.html"), "utf8")
  .replace('<script src="/admin/admin.js"></script>', "");
const application = fs.readFileSync(path.join(root, "admin/admin.js"), "utf8");

function fixture() {
  function chapter(number, locale, inherited = false) {
    return {
      id: `chapter_${number}`, number, title: `Chapter ${number} ${locale}`,
      subtitle: "Subtitle", description: inherited ? "" : `Description ${locale}`,
      detailsLocale: inherited ? "it" : locale,
      reviewStatus: locale === "it" ? "source" : "needsReview",
      sutras: [1, 2].map(order => ({
        id: `sutra_${number}_0${order}`, number: `${number}.${order}`, order,
        sanskrit: order === 1 ? "atha yogānuśāsanam" : "yogaś cittavṛtti",
        pronunciation: order === 1 ? "a-tha yo-gā-nu-śā-sa-nam" : "yo-gash chit-ta",
        hintPronunciations: order === 1 ? ["a-tha", "yo-gā-nu-śā-sa-nam"] : ["yo-gash", "chit-ta"],
        wordMeanings: [{term: "atha", meaning: "now"}, {term: "yoga", meaning: "yoga"}],
        meaning: inherited ? "" : `Meaning ${locale}`,
        explanation: inherited ? "" : `Explanation ${locale}`
      }))
    };
  }
  return {
    defaultLocale: "it", sourceLocale: "it", locales: ["it", "en", "fa"],
    localeNames: {it:"Italiano", en:"English", fa:"Persian"},
    localeDirections: {it:"ltr", en:"ltr", fa:"rtl"},
    revision: "revision-1", undoAvailable: false,
    content: {
      it: [chapter(1,"it"),chapter(2,"it")],
      en: [chapter(1,"en"),chapter(2,"en",true)],
      fa: [chapter(1,"fa",true)]
    }
  };
}

async function waitFor(predicate, label) {
  const start = Date.now();
  while (!predicate()) {
    if (Date.now() - start > 3000) throw new Error(`Timed out: ${label}`);
    await new Promise(resolve => setTimeout(resolve, 10));
  }
}

async function editor(t) {
  let data = fixture(), pending = null, confirmation = true, fail = false;
  const requests = [];
  const dom = new JSDOM(html, {
    runScripts: "dangerously",
    url: "http://127.0.0.1:8765/admin/",
    beforeParse(window) {
      window.confirm = () => confirmation;
      window.fetch = async (url, options = {}) => {
        if (url === "/api/editor-data") return {ok:true,json:async()=>structuredClone(data)};
        const payload = JSON.parse(options.body);
        requests.push({url,payload});
        if (pending) await pending;
        if (fail) return {ok:false,status:400,json:async()=>({error:"Rejected edit"})};
        const chapter = data.content[payload.locale]?.find(c => c.id === (payload.chapterId ?? `chapter_${payload.sutraId?.split("_")[1]}`));
        if (url === "/api/sutra") {
          const sutra = chapter.sutras.find(s => s.id === payload.sutraId);
          for (const field of ["sanskrit","pronunciation","wordMeanings","meaning","explanation"]) sutra[field] = payload[field];
        } else if (url === "/api/chapter") {
          for (const field of ["title","subtitle","description"]) chapter[field] = payload[field];
        } else if (url === "/api/review") {
          chapter.reviewStatus = "current";
        } else if (url === "/api/undo") {
          data = fixture();
        } else throw new Error(`Unexpected request: ${url}`);
        data.revision = "revision-updated";
        data.undoAvailable = url !== "/api/undo";
        return {ok:true,json:async()=>({message:"Saved.",data:structuredClone(data)})};
      };
    }
  });
  t.after(() => dom.window.close());
  const d = dom.window.document;
  const $ = id => d.getElementById(id);
  function update(id,value,event="input") {
    const element = $(id);
    element.value = value;
    element.dispatchEvent(new dom.window.Event(event,{bubbles:true}));
  }
  function click(id) { $(id).click(); }
  dom.window.eval(application);
  await waitFor(() => $("sutra-select").options.length === 2, "loaded content");
  return {$, d, dom, update, click, requests,
    denyDiscard:()=>{confirmation=false;}, allowDiscard:()=>{confirmation=true;},
    failSave:()=>{fail=true;}, holdSave:()=>{
      let release;
      pending = new Promise(resolve=>{release=resolve;});
      return release;
    }, loaded:()=>data};
}

test("editor removes the duplicate hint field and sends the pronunciation once", async t => {
  const e=await editor(t);
  assert.equal(e.$("sanskrit").value,"atha yogānuśāsanam");
  assert.equal(e.$("hint-pronunciations"),null);
  e.update("pronunciation","atha yoganushasanam");
  assert.equal(e.$("save-sutra").disabled,false);
  e.click("save-sutra");
  await waitFor(()=>e.requests.length===1,"save request");
  assert.equal(e.requests[0].payload.pronunciation,"atha yoganushasanam");
  assert.equal("hintPronunciations" in e.requests[0].payload,false);
  assert.equal(e.requests[0].payload.revision,"revision-1");
  await waitFor(()=>e.$("editor-status").textContent==="Saved.","completed save");
});

test("editing, adding, and reordering glosses and saving preserves values", async t=>{
  const e=await editor(t);
  e.click("add-word");
  const row=e.d.querySelector(".word-row:last-child");
  row.querySelector(".word-term").value="added";
  row.querySelector(".word-meaning").value="new word";
  row.querySelector(".word-term").dispatchEvent(new e.dom.window.Event("input",{bubbles:true}));
  row.querySelector(".move-up").click();
  e.update("meaning","Updated meaning");
  e.click("save-sutra");
  await waitFor(()=>e.requests.length===1,"save");
  assert.equal(e.requests[0].payload.wordMeanings[1].term,"added");
  assert.equal(e.requests[0].payload.meaning,"Updated meaning");
  await waitFor(()=>e.$("change-state").textContent==="Saved","completed save");
  assert.equal(e.$("meaning").value,"Updated meaning");
});

test("language switches retain the selected chapter and sutra, including fallback", async t=>{
  const e=await editor(t);
  e.update("chapter-select","chapter_2","change");
  e.update("sutra-select","sutra_2_02","change");
  e.update("locale-select","en","change");
  assert.equal(e.$("chapter-select").value,"chapter_2");
  assert.equal(e.$("sutra-select").value,"sutra_2_02");
  assert.equal(e.$("sanskrit").readOnly,true);
  assert.equal(e.$("meaning").disabled,true);
  assert.match(e.$("source-reference").textContent,/Meaning it/);
  assert.match(e.$("preview-full").href,/full\/\?lang=en#chapter=2/);
  e.update("locale-select","fa","change");
  assert.equal(e.$("chapter-select").value,"chapter_1");
  assert.equal(e.$("meaning").dir,"rtl");
  assert.equal(e.$("pronunciation").dir,"ltr");
});

test("cancelled navigation leaves the unsaved draft and selector intact", async t=>{
  const e=await editor(t);
  e.update("meaning","Unsaved draft");
  e.denyDiscard();
  e.update("sutra-select","sutra_1_02","change");
  assert.equal(e.$("sutra-select").value,"sutra_1_01");
  assert.equal(e.$("meaning").value,"Unsaved draft");
  e.click("next-sutra");
  assert.equal(e.$("meaning").value,"Unsaved draft");
});

test("chapter draft survives sutra navigation and a distinct sutra save", async t=>{
  const e=await editor(t);
  e.click("chapter-tab");
  e.update("chapter-title","Unsaved chapter");
  e.click("sutra-tab");
  e.click("next-sutra");
  e.update("meaning","Save only this sutra");
  e.click("save-sutra");
  await waitFor(()=>e.requests.length===1,"sutra save with separate chapter draft");
  await waitFor(()=>e.$("editor-status").textContent==="Saved.","completed save");
  e.click("chapter-tab");
  assert.equal(e.$("chapter-title").value,"Unsaved chapter");
  assert.equal(e.$("save-chapter").disabled,false);
});

test("save in progress locks editing, navigation, and duplicate submissions", async t=>{
  const e=await editor(t);
  const release=e.holdSave();
  e.update("meaning","Pending edit");
  e.click("save-sutra");
  await waitFor(()=>e.requests.length===1,"pending save");
  assert.equal(e.$("sutra-fields").disabled,true);
  assert.equal(e.$("locale-select").disabled,true);
  assert.equal(e.$("chapter-select").disabled,true);
  assert.equal(e.$("next-sutra").disabled,true);
  e.$("sutra-form").dispatchEvent(new e.dom.window.Event("submit",{bubbles:true,cancelable:true}));
  assert.equal(e.requests.length,1);
  release();
  await waitFor(()=>e.$("locale-select").disabled===false,"unlocked");
});

test("failed save preserves the draft and makes retry available", async t=>{
  const e=await editor(t);
  e.failSave();
  e.update("meaning","Do not lose this text");
  e.click("save-sutra");
  await waitFor(()=>e.$("editor-status").textContent==="Rejected edit","error");
  assert.equal(e.$("meaning").value,"Do not lose this text");
  assert.equal(e.$("save-sutra").disabled,false);
  assert.match(e.$("change-state").textContent,/Unsaved/);
});

test("search narrows the available sutras without discarding the draft", async t=>{
  const e=await editor(t);
  e.update("meaning","Draft");
  e.update("sutra-search","1.2");
  assert.deepEqual([...e.$("sutra-select").options].map(o=>o.value),["sutra_1_02"]);
  assert.equal(e.$("meaning").value,"Draft");
  e.update("sutra-search","");
  assert.equal(e.$("sutra-select").value,"sutra_1_01");
});

test("pronunciation word count feedback prevents invalid saves", async t=>{
  const e=await editor(t);
  e.update("pronunciation","onlyone");
  assert.match(e.$("pronunciation-feedback").textContent,/1 of 2/);
  e.click("save-sutra");
  assert.equal(e.requests.length,0);
  e.update("pronunciation","two words");
  e.click("save-sutra");
  await waitFor(()=>e.requests.length===1,"valid save");
  await waitFor(()=>e.$("editor-status").textContent==="Saved.","completed save");
});

test("mark reviewed and undo require explicit clean-state actions", async t=>{
  const e=await editor(t);
  e.update("locale-select","en","change");
  e.click("mark-reviewed");
  await waitFor(()=>e.requests[0]?.url==="/api/review","review");
  await waitFor(()=>e.$("undo-save").disabled===false,"available undo");
  e.click("undo-save");
  await waitFor(()=>e.requests[1]?.url==="/api/undo","undo");
  await waitFor(()=>e.$("undo-save").disabled===true && e.$("editor-status").textContent==="Saved.","completed undo");
});
