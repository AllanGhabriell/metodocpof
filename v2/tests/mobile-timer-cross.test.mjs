import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createTimerHistory} from '../../assets/js/timer-history-ui.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
test('shared history opens with results, toggles tools, and keeps selection accessible',async()=>{
 let rows=[{id:'one',ms:12500,penalty:'OK',date:'2026-12-01',session:'Geral'},{id:'two',ms:9900,penalty:'OK',date:'2026-12-02',session:'Geral'}];
 const handlers={},panel={hidden:true},button={setAttribute(k,v){this[k]=v},focus(){}};
 const root={innerHTML:'',addEventListener(n,fn){handlers[n]=fn},querySelector(s){return s==='#timer-history-options'?panel:button}};
 const history=createTimerHistory({root,getRecords:()=>rows,setRecords:r=>rows=r});
 const click=key=>handlers.click({target:{closest:s=>s==='[data-timer-history]'?{dataset:{timerHistory:key}}:null}});
 history.render();assert.match(root.innerHTML,/id="timer-history-options" hidden/);assert.match(root.innerHTML,/data-timer-record="two"/);assert.match(root.innerHTML,/9\.90/);
 await click('tools');assert.equal(panel.hidden,false);assert.equal(button['aria-expanded'],'true');
 await click('select');assert.match(root.innerHTML,/id="timer-history-options" hidden/);assert.match(root.innerHTML,/class="timer-selection-actions"/);assert.match(root.innerHTML,/Cancelar seleção/);
 await click('select');assert.doesNotMatch(root.innerHTML,/class="timer-selection-actions"/);
 for(const action of ['export','backup','select'])assert.match(root.innerHTML,new RegExp('data-timer-history="'+action+'"'));assert.match(root.innerHTML,/timer-json-import/);assert.equal(rows.length,2);
});
test('Cross has the compact settings dialog, preserves four levels and hides the cube while running',async()=>{
 const data=new Map();globalThis.localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 globalThis.cancelAnimationFrame=()=>{};globalThis.requestAnimationFrame=()=>0;
 try{const {crossTimerPage,crossTimerAction,crossTimerChange}=await import('../features/cross-timer.mjs');
 const page=crossTimerPage();assert.match(page,/id="cross-settings-dialog"/);assert.match(page,/id="cross-lab-view"/);assert.match(page,/data-cross-timer="cube-size" aria-expanded="false"/);
 for(let n=1;n<=4;n++)assert.match(page,new RegExp('data-cross-timer="level-'+n+'"'));
 crossTimerAction({dataset:{crossTimer:'cube-size'}});assert.match(crossTimerPage(),/data-cross-timer="cube-size" aria-expanded="true"/);
 crossTimerChange({id:'cross-lab-inspection',value:'0'});crossTimerAction({dataset:{crossTimer:'clock'}});assert.doesNotMatch(crossTimerPage(),/data-cross-timer="cube-size"/);crossTimerAction({dataset:{crossTimer:'clock'}});assert.match(crossTimerPage(),/save-1/);assert.equal(crossTimerChange({id:'cross-lab-length',value:'25'}),false);
 }finally{delete globalThis.localStorage;delete globalThis.cancelAnimationFrame;delete globalThis.requestAnimationFrame}
});
test('both timer implementations use the same compact history module',()=>{for(const path of ['../../assets/js/scramble.js','../features/cross-timer.mjs'])assert.match(read(path),/timer-history-ui\.mjs\?v=5\.13/);assert.match(read('../../assets/css/timer-upgrade.css'),/\.timer-history-tools\[hidden\]\{display:none!important\}/)});
