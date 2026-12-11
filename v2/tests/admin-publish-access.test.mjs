import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const app=read('../app.js'),importer=read('../../assets/js/importer.js');
const html=read('../../importer.html'),trainer=read('../../assets/js/library-trainer.js');
const library=read('../cloud/libraries.mjs');

test('publication is available through the authorized profile, without duplicated header controls',()=>{
 const profile=app.slice(app.indexOf("function profileLayout()"),app.indexOf("function updateProfileTab"));
 assert.match(profile,/isAdmin\(\)/);assert.match(profile,/Minhas bibliotecas/);assert.match(profile,/href="importer.html"/);
 assert.doesNotMatch(app.slice(app.indexOf('function render(){'),app.indexOf('function tick()')),/studio-admin-publish/);
});
test('training page shows quick publish only after checking founder permissions',()=>{
 assert.match(trainer,/checkAdmin\(\)\.then\(async\(\)=>/);
 assert.match(trainer,/mountAdminPublishShortcut\(\)/);
 assert.match(trainer,/isAdmin\(\)&&?|\!isAdmin\(\)/);
 assert.match(trainer,/cloudUser\(\)\?\.email/);
 assert.match(trainer,/params\.set\('library',selectedLibrary\(stage\)\)/);
 assert.match(trainer,/new URLSearchParams\(\{stage\}\)/);
});
test('PDF importer keeps all existing controls with review and publish prominent',()=>{
 for(const id of ['import-file','import-library','import-stage','import-save','import-publish','import-publish-summary','import-approve-all','import-cards'])assert.ok(html.includes('id="'+id+'"'),id);
 assert.match(html,/importer-steps/);
 assert.match(html,/importer-publish-bar/);
 assert.match(importer,/\$\('import-file'\)\.addEventListener\('change'/);
 assert.match(importer,/saveLibraryCasesBatch\(libraryId,records/);
 assert.match(importer,/publishApprovedLibrary\(id\)/);
 assert.match(importer,/LAST_LIBRARY/);
 assert.match(importer,/data-approve/);
});
test('permission constraints still enforce founder-only writes and review before publication',()=>{
 assert.match(importer,/const owner=\(\)=>isAdmin\(\)&&cloudUser\(\)\?\.email/);
 assert.match(importer,/if\(!records\.some\(r=>r\.status==='approved'\)\)/);
 assert.match(library,/function requireOwner\(\)/);
 assert.match(library,/cfop_library_case_drafts/);
 assert.match(library,/rpc\/cfop_publish_library/);
});
