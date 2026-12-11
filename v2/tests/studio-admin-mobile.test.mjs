import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const root=resolve(import.meta.dirname,'../..');
const read=path=>readFileSync(resolve(root,path),'utf8');
const app=read('v2/app.js');
const style=read('assets/css/studio-admin-mobile.css');
const html=read('studio.html');

test('mobile and desktop share the authorized profile administration group',()=>{
 const profile=app.slice(app.indexOf("function profileLayout()"),app.indexOf("function updateProfileTab"));
 assert.match(profile,/isAdmin\(\)/);assert.match(profile,/class="card cfop-group profile-admin-hub"/);
 assert.match(profile,/href="importer.html"/);assert.match(profile,/data-page="admin-users"/);
 assert.doesNotMatch(app.slice(app.indexOf('function render(){'),app.indexOf('function tick()')),/studio-mobile-admin-menu/);
});
test('header has three responsive columns and ADM buttons are hidden only at mobile sizes',()=>{
 assert.match(style,/@media \(max-width:860px\)/);
 assert.match(style,/grid-template-columns:46px minmax\(0,1fr\) 46px/);
 assert.match(style,/\.studio-header-actions > \.studio-admin-publish/);
 assert.match(style,/\.studio-header-actions > \.original-admin-button/);
 assert.match(style,/display:none!important/);
 assert.match(style,/\.studio-mobile-admin-menu-actions/);
 assert.match(style,/grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
});
test('updated assets are in the Studio and the service worker cache',()=>{
 const worker=read('sw.js');
 assert.match(html,/studio-admin-mobile\.css\?v=20261031-1/);
 assert.match(html,/app\.js\?v=20261031-share-profile-1/);
 assert.match(worker,/studio-admin-mobile\.css\?v=20261031-1/);
 assert.match(worker,/app\.js\?v=20261031-share-profile-1/);
});
