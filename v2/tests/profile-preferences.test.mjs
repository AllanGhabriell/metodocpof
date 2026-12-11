import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {preferenceValue,setPreference,interfacePreferences} from '../features/profile-preferences.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
test('interface settings persist and control actual effects, default on',()=>{
 const data=new Map();globalThis.localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 try{assert.equal(preferenceValue('sound'),true);assert.equal(setPreference('sound',false),true);assert.equal(preferenceValue('sound'),false);assert.equal(setPreference('unknown',false),false);assert.match(interfacePreferences(),/aria-checked="false" data-profile-setting="sound"/);assert.match(read('../../assets/js/secao.js'),/cfop-trainer-sound/);assert.match(read('../cursor-glow.js'),/cfop-pointer-glow/);}finally{delete globalThis.localStorage}
});
test('profile has one identity, four functional tabs and separate appearance gear',()=>{
 const app=read('../app.js'),p=read('../features/progress.mjs'),css=read('../../assets/css/cfop-consistency.css');
 assert.match(app,/profileTabs=\[\['account','Conta'\],\['interface','Interface'\],\['goals','Treino'\],\['data','Dados'\]\]/);
 assert.match(p,/profile-unified/);assert.match(p,/data-profile-tab="appearance"/);
 assert.match(css,/\[data-cfop-page="profile"\] \[hidden\]\{display:none!important\}/);
 assert.match(css,/journey-radio-mark/);assert.match(css,/clip-path:inset\(50%\)/);assert.doesNotMatch(app,/data-profile-owner="/);
});
test('startup slow status differs from failure, lazy admin and review, release core files exist',()=>{
 const html=read('../../studio.html'),app=read('../app.js'),sw=read('../../sw.js');
 assert.match(html,/setTimeout\(slow,9000\)/);assert.match(html,/\.catch\(window.cfopStartupFailure\)/);
 assert.match(app,/import\('\.\/cloud\/admin\.mjs/);assert.doesNotMatch(app,/^import \{adminPanel/m);
 assert.match(app,/if\(needsLibraries\(\)\)loadLibraries/);
 const paths=JSON.parse(sw.match(/const RELEASE_CORE=(\[[\s\S]*?\]);/)[1]);
 for(const path of paths)assert.ok(existsSync(new URL('../../'+path.split('?')[0],import.meta.url)),path);
 assert.match(sw,/await Promise.all\(RELEASE_CORE.map/);
});

test('actual guest profile module renders a single identity and keeps configuration separate',async()=>{
 const values=new Map();globalThis.localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
 try{const {profilePage}=await import('../features/progress.mjs');
 const identity=profilePage('identity'),appearance=profilePage('appearance'),goals=profilePage('goals'),data=profilePage('data');
 assert.match(identity,/profile-unified/);assert.match(identity,/data-profile-tab="appearance"/);
 assert.doesNotMatch(identity,/journey-cosmetics|journey-answers-form/);
 assert.match(appearance,/journey-radio-mark/);assert.match(appearance,/disabled/);
 assert.match(goals,/journey-answers-form/);assert.match(data,/data-progress="backup"/);
 }finally{delete globalThis.localStorage}
});
