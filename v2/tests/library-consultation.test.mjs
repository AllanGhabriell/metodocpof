import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {consultationCases} from '../features/library-reference.mjs';
import {TRAINER_MOVES,TRAINER_SETUPS,originalTrainerReference} from '../data/trainer-reference.mjs';
import {trainerCaseToCatalog} from '../data/case-catalog.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
test('original F2L and PLL use the same IDs, images, algorithms and setups as protected trainers',()=>{
 const src=read('../../assets/js/secao.js');
 for(const [name,ref] of [['MOVES_BY_SET',TRAINER_MOVES],['SETUPS_BY_SET',TRAINER_SETUPS]]){
  const start=src.indexOf('const '+name+' = {'),end=src.indexOf('\n  };',start);
  const raw=src.slice(start,end);
  for(const stage of ['f2l','pll']){
   const block=raw.match(new RegExp('    '+stage+': \\{([\\s\\S]*?)\\n    \\}'))[1];
   const actual=Object.fromEntries([...block.matchAll(/^\s*(\w+):\s*("(?:[^"\\]|\\.)*")/gm)].map(m=>[m[1],JSON.parse(m[2])]));
   assert.deepEqual(ref[stage],actual);
   for(const legacy of Object.keys(actual)){const row=originalTrainerReference(stage,trainerCaseToCatalog(stage,legacy));assert.ok(existsSync(new URL('../../'+row.imageUrl,import.meta.url)));}
  }
 }
 assert.equal(consultationCases('f2l',{source:'original',originalAllowed:true}).length,41);
 assert.equal(consultationCases('pll',{source:'original',originalAllowed:true}).length,21);
 assert.equal(originalTrainerReference('f2l','F2L-01').imageUrl,'f2l/38.png');
 assert.equal(originalTrainerReference('pll','PLL-01').imageUrl,'pll/Ua.png');
});
test('original permission and published overrides are respected, no draft or wrong-stage fallback',()=>{
 assert.deepEqual(consultationCases('f2l',{source:'original'}),[]);
 assert.deepEqual(consultationCases('oll',{source:'original',originalAllowed:true}),[]);
 const input={source:'original',originalAllowed:true,rows:[{id:'F2L-01',stage:'f2l',originalEdited:true,algorithm:'edited',setup:'edited setup',imageData:'data:image/png;base64,AAAA'},{id:'F2L-02',stage:'f2l',algorithm:'draft'}]};
 const cases=consultationCases('f2l',input);assert.equal(cases[0].algorithm,'edited');assert.equal(cases[0].imageUrl,'data:image/png;base64,AAAA');assert.notEqual(cases[1].algorithm,'draft');
 assert.equal(consultationCases('oll',{source:'public',rows:[{id:'OLL-01',stage:'oll',libraryApproved:true,imageData:'data:image/png;base64,AAAA'},{id:'OLL-02',stage:'oll',libraryApproved:false}]}).length,1);
 assert.equal(consultationCases('f2l',{source:'public',rows:[{id:'F2L-01',stage:'f2l',libraryApproved:true}]}).at(0).imageUrl,null);
});
test('home has only the three requested menu links; profile has no redundant shortcuts',()=>{
 const home=read('../../index.html'),menu=home.slice(home.indexOf('<nav class="academy-side-menu"'),home.indexOf('</nav>',home.indexOf('<nav class="academy-side-menu"')));
 assert.deepEqual([...menu.matchAll(/page=(\w+)/g)].map(m=>m[1]),['learn','library','challenges']);
 const app=read('../app.js'),profile=app.slice(app.indexOf("function profileLayout()"),app.indexOf("function updateProfileTab"));
 assert.doesNotMatch(profile,/Meu desempenho|data-page="(?:learn|dashboard|plan|drills|challenges)"/);
 assert.match(app,/if\(page==='library'\)return consultationPage\(\)/);
});
test('homepage and Studio use same backdrop and release URLs; user storage not cleared',()=>{
 const home=read('../../index.html'),studio=read('../../studio.html'),sw=read('../../sw.js'),refresh=read('../../assets/js/release-refresh.js');
 for(const html of [home,studio])assert.match(html,/home-backdrop\.css\?v=5\.10/);
 assert.match(home,/page=profile&amp;v=5\.12/);assert.match(sw,/v512/);assert.match(sw,/cache:'no-cache'/);assert.match(refresh,/updateViaCache:'none'/);assert.doesNotMatch(refresh,/localStorage\.clear|sessionStorage\.clear|location\.reload/);
});
