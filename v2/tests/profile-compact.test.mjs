import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
test('profile cosmetics have bounded category lists, wrapping, and locked radio controls',()=>{
 const journey=read('../features/journey.mjs'),css=read('../../assets/css/cfop-consistency.css');
 assert.match(journey,/name="journey-category"/);
 assert.match(journey,/data-journey-equip/);
 assert.match(journey,/options.filter\(unlocked\)/);
 assert.match(journey,/locked\?'disabled'/);
 assert.match(css,/\.journey-choice-list\{[^}]*max-height:[^}]*overflow:auto/);
 assert.match(css,/overflow-wrap:anywhere/);
});
test('focus and all eight answers remain in the compact form; performance report is not rendered',()=>{
 const journey=read('../features/journey.mjs'),panel=journey.slice(journey.indexOf('export function journeyPanel'),journey.indexOf('export function journeyEquip'));
 assert.match(panel,/name="focus"/);assert.match(panel,/journey-questions/);
 for(const name of ['experience','solves','method','goal','cross','f2l','oll','pll'])assert.ok(panel.includes("],'"+name+"')"),name);
 assert.doesNotMatch(panel,/report\(records\)/);
 const app=read('../app.js');assert.match(app,/formDraft/);assert.match(app,/data-profile-scroll/);
});
test('backend technical panel is absent for all profiles; administrative actions remain gated',()=>{
 const cloud=read('../cloud/cloud.mjs').split('export function cloudPanel(')[1];
 assert.doesNotMatch(cloud,/Projeto conectado|Identificador da conta|account-advanced|data-cloud="copyid"/);
 assert.match(cloud,/data-cloud="sync"/);assert.match(cloud,/data-cloud="logout"/);
 const app=read('../app.js'),profile=app.slice(app.indexOf("function profileLayout()"),app.indexOf("function updateProfileTab"));
 assert.match(profile,/isAdmin\(\)/);assert.match(profile,/Minhas bibliotecas/);
});
