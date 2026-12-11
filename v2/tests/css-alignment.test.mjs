import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
test('special profile controls are excluded from general button dimensions',()=>{
 const css=read('../../assets/css/cfop-consistency.css');
 assert.match(css,/button:not\(\.move-button\):not\(\.sim-move-tab\):where\(:not\(\.profile-switch,\.profile-gear\)\)/);
 assert.match(css,/\.profile-pref-row \.profile-switch\{[^}]*padding:0/);
 assert.match(css,/\.profile-switch span\{[^}]*top:50%/);
 assert.match(css,/left:calc\(100% - var\(--switch-thumb\) - var\(--switch-inset\)\)/);
 assert.match(css,/\.academy-profile-main \.profile-gear\{[^}]*place-items:center/);
});
test('avatar shares its column size and profile buttons align centrally',()=>{
 const css=read('../../assets/css/cfop-consistency.css');
 assert.match(css,/grid-template-columns:var\(--cfop-avatar-size\) minmax\(0,1fr\) var\(--cfop-gear-size\);align-items:center/);
 assert.match(css,/\.academy-profile-big-avatar\{[^}]*width:var\(--cfop-avatar-size\);height:var\(--cfop-avatar-size\)/);
 assert.match(css,/\.profile-destination-grid :is\(button,a\)\{[^}]*align-items:center;justify-content:center/);
});
test('trainer settings are outside the lower content stacking context for all three stages',()=>{
 for(const stage of ['f2l','oll','pll']){
  const html=read('../../'+stage+'.html');
  assert.ok(html.indexOf('</main>')<html.indexOf('<aside id="menu-panel"'));
  assert.equal((html.match(/id="menu-panel"/g)||[]).length,1);
  assert.match(html,/aria-controls="menu-panel" aria-expanded="false"/);
  assert.match(html,/trainer-unified\.css\?v=5\.12/);
 }
 const css=read('../../assets/css/trainer-unified.css');
 assert.match(css,/body\[data-set\] > #menu-panel\{position:fixed;z-index:5200/);
 const js=read('../../assets/js/secao.js');assert.match(js,/menuBtn.setAttribute\('aria-expanded', 'true'\)/);assert.match(js,/menuBtn.setAttribute\('aria-expanded', 'false'\)/);
});
