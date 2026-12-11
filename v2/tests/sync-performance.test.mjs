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

test('restores only the current account cached XP and refreshes it from the server',async()=>{
 const {PUBLIC_SUPABASE_CONFIG:cfg}=await import('../cloud/project-config.mjs');
 const values=new Map([
  ['cfop-cloud-config-v1',JSON.stringify({url:cfg.url,key:cfg.publishableKey})],
  ['cfop-cloud-session-v1',JSON.stringify({access_token:'a',refresh_token:'r',expires_at:Date.now()+3600000,user:{id:'alice'}})],
  ['cfop-account-display-v1:'+cfg.url+':alice',JSON.stringify({serverXp:125,accountXp:7})],
  ['cfop-account-display-v1:'+cfg.url+':bob',JSON.stringify({serverXp:900,accountXp:99})]
 ]);
 globalThis.localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)};
 const oldFetch=globalThis.fetch;
 try{
  const c=await import('../cloud/cloud.mjs?performance=cache');
  assert.equal(c.serverXpBalance(),125);assert.equal(c.adminXpAdjustment(),7);assert.equal(c.isAdmin(),false);
  globalThis.fetch=async()=>new Response(JSON.stringify(140),{status:200});
  assert.equal(await c.loadXpBalance(),140);
  assert.equal(JSON.parse(values.get('cfop-account-display-v1:'+cfg.url+':alice')).serverXp,140);
  c.disconnectCloud();assert.equal(c.serverXpBalance(),0);assert.equal(c.adminXpAdjustment(),0);
 }finally{globalThis.fetch=oldFetch;delete globalThis.localStorage}
});
