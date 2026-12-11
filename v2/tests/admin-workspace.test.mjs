import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {floodRegion} from '../../assets/js/importer-editor.js';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
test('connected fill preserves disconnected regions of identical color',()=>{
 const data=new Uint8ClampedArray([0,0,0,255,255,255,255,255,0,0,0,255,0,0,0,255,255,255,255,255,0,0,0,255]);
 floodRegion({width:3,height:2,data},0,0,[255,0,0,255],0);
 assert.deepEqual([...data.slice(0,4)],[255,0,0,255]);assert.deepEqual([...data.slice(12,16)],[255,0,0,255]);assert.deepEqual([...data.slice(8,12)],[0,0,0,255]);
});
test('library sections preserve all existing administrative operations',()=>{
 const html=read('../../importer.html'),js=read('../../assets/js/importer.js');
 for(const id of ['import-library','import-new-library','import-create-library','import-stage','import-reload','import-rename-library','import-delete-library','import-file','import-run','import-approve-all','import-save','import-publish','import-global-apply','import-global-all','import-case-search','import-case-filter','import-download','import-clear'])assert.ok(html.includes('id="'+id+'"'),id);
 for(const tab of ['libraries','defaults','cases','pdf'])assert.ok(html.includes('data-hub-panel="'+tab+'"'));
 assert.match(js,/aria-busy/);assert.match(js,/details name="admin-cases"/);assert.match(js,/if\(libraryLoading\|\|busy\)return/);
});
test('shared editor has contextual tools and preserves publication guard',()=>{
 const image=read('../../assets/js/importer-editor.js'),quick=read('../../assets/js/trainer-quick-editor.js'),hub=read('../../assets/js/importer.js');
 for(const tool of ['move','paint','erase','picker','fill','crop','zoom','rotate','adjust'])assert.ok(image.includes("['"+tool+"'"));
 assert.match(image,/destination-out/);assert.match(image,/await onSave\(exportImage\(preview\),original\)/);
 assert.match(quick,/guardSingleCasePublication/);assert.match(quick,/await verifyPublished/);assert.match(quick,/await checkAdmin/);assert.doesNotMatch(quick,/📋/);
 for(const js of [quick,hub])assert.match(js,/importer-editor\.js\?v=5\.11/);
});
