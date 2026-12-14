import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const trainer=read('../../assets/js/secao.js'),bridge=read('../../assets/js/library-trainer.js');
function harness(){
 const start=trainer.indexOf('  function librarySceneSnapshot()');
 const end=trainer.indexOf("  document.addEventListener('cpof:case-edited'",start);
 assert.ok(start>=0&&end>start);
 return new Function(`
   const console={warn(){}};
   let trainerInitialized=false,completed=false,currentCase=null,lastLibraryScene=null;
   let allowed=['1','2'],excluded=[],variant={algorithm:'R',imageData:'first'};
   let selections=0,renders=0,listener;
   const state={competitive:{enabled:false}};
   const document={addEventListener(name,fn){listener=fn}};
   const currentLibraryVariant=()=>({...variant});
   const publicAllowedIds=()=>allowed;
   const unexcludedCases=()=>allowed.filter(id=>!excluded.includes(id));
   function setCurrentCase(id){currentCase=id;selections++}
   async function renderCaseScene(){renders++;lastLibraryScene=librarySceneSnapshot()}
   ${trainer.slice(start,end)}
   return {
    notify:()=>listener(),
    init(id){setCurrentCase(id);trainerInitialized=true;renderCaseScene()},
    setAllowed(ids){allowed=ids},setExcluded(ids){excluded=ids},
    edit(){variant={...variant,algorithm:'U'}},finish(){completed=true},
    get:()=>({currentCase,selections,renders})
   };
 `)();
}
test('startup cache/server events never select or render a premature case',()=>{
 const h=harness();h.notify();h.setAllowed(['2','3']);h.notify();
 assert.deepEqual(h.get(),{currentCase:null,selections:0,renders:0});
 h.init('3');h.notify();h.notify();
 assert.deepEqual(h.get(),{currentCase:'3',selections:1,renders:1});
});
test('real library changes preserve valid case and refresh edited content once',()=>{
 const h=harness();h.init('1');h.setAllowed(['1','3']);h.notify();
 assert.deepEqual(h.get(),{currentCase:'1',selections:1,renders:1});
 h.edit();h.notify();h.notify();
 assert.deepEqual(h.get(),{currentCase:'1',selections:1,renders:2});
});
test('removed case replaced by eligible case; completed session remains closed',()=>{
 const h=harness();h.init('1');h.setExcluded(['2']);h.setAllowed(['2','3']);h.notify();h.notify();
 assert.deepEqual(h.get(),{currentCase:'3',selections:2,renders:2});
 h.finish();h.setAllowed(['4']);h.notify();
 assert.deepEqual(h.get(),{currentCase:'3',selections:2,renders:2});
});
test('first selection waits for only the active stage and founder permissions when needed',async()=>{
 const start=bridge.indexOf('const founderCandidate=');
 const end=bridge.indexOf("document.addEventListener('DOMContentLoaded'",start);
 assert.ok(start>=0&&end>start);
 for(const founder of [false,true]){
  let resolveAdmin,loads=0,scope;
  const admin=new Promise(r=>resolveAdmin=r),window={CPOFLibrary:{}};
  const document={body:{dataset:{set:'f2l'}}};
  new Function('window','document','cloudUser','checkAdmin','loadLibraries','console',
   bridge.slice(start,end))(window,document,()=>({email:founder?'coelhodatoca124@gmail.com':'visitor@example.com'}),
   ()=>admin,async opts=>{loads++;scope=opts.stage;if(opts.permissionsReady)await opts.permissionsReady;return []},{warn(){}});
  let ready=false;const pending=window.CPOFLibrary.ready.then(()=>{ready=true});
  for(let i=0;i<5;i++)await Promise.resolve();
  assert.equal(ready,!founder);assert.equal(loads,1);assert.equal(scope,'f2l');
  resolveAdmin();await pending;assert.equal(ready,true);
 }
 const init=trainer.slice(trainer.lastIndexOf('(async function init()'));
 assert.ok(init.indexOf('await window.CPOFLibrary.ready')<init.indexOf('first = pickNextCase()'));
 assert.ok(init.indexOf('first = pickNextCase()')<init.indexOf('trainerInitialized = true'));
 for(const stage of ['f2l','oll','pll']){
  const html=read('../../'+stage+'.html');
  assert.match(html,/secao\.js\?v=5\.15/);
  assert.match(html,/library-trainer\.js\?v=5\.15/);
  assert.match(html,/<div id="trainer-image-loading" class="trainer-image-loading" role="status">/);
 }
});
test('scoped library load does not await other stages or draft metadata',()=>{
 const lib=read('../cloud/libraries.mjs');
 assert.match(lib,/scoped\?\[trainingStage\]:STAGES/);
 assert.match(lib,/isOriginalOwner\(\)&&!scoped/);
 assert.match(lib,/loadLibraryCases\(id,!publicList,\{fast:scoped\}\)/);
 assert.match(lib,/const pending=fast&&online\?request\(\)/);
 assert.match(lib,/if\(!fast\)await persistence/);
});
test('visible loading begins immediately and priority jobs bypass speculative queue',()=>{
 assert.match(trainer,/loadingIndicator\.hidden = false;\s*imgEl\.hidden = true;/);
 assert.doesNotMatch(trainer,/imageLoadingTimer/);
 assert.match(trainer,/imageQueue\.findIndex\(job=>job\.src===src\)/);
 assert.match(trainer,/!imageQueue\[0\]\.priority && activeImageLoads >= IMAGE_CONCURRENCY-1/);
 assert.match(trainer,/!pendingImageSources\.has\(key\)/);
});
