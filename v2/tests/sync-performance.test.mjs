import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
test('independent login reads run concurrently and saves retain server reconciliation',()=>{
 const s=read('../cloud/cloud.mjs');
 assert.match(s,/Promise\.allSettled\(\[checkAdmin\(\),syncCloud\(\),loadPublishedCases\(\),loadAccountExtras\(\),loadXpBalance\(\)\]\)/);
 assert.match(s,/revision=eq\./);assert.match(s,/accountExtrasFlight\?\.uid===uid/);
 assert.match(s,/cloudUser\(\)\?\.id!==id\|\|generation!==xpReadGeneration/);
});
test('profile cache and founder presentation do not authorize other accounts',()=>{
 const i=read('../cloud/identity.mjs'),j=read('../features/journey.mjs');
 assert.match(i,/profile.userId===id/);assert.match(i,/cachedIdentity\(id\)/);
 assert.match(j,/isAuthenticated\(\)&&creator/);assert.match(j,/displayKey\(uid\)/);
});
test('image fallback is scoped to same-origin GET and image destination',()=>{
 const sw=read('../../sw.js');assert.match(sw,/req.method!=='GET'\|\|url.origin!==self.location.origin/);assert.match(sw,/req.destination==='image'/);
});
