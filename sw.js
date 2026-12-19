/* GitHub Pages app shell — network-first, version-aware resource fallback.
   Never reuse an old JS module under a different ?v= version. */
const CACHE='cfop-studio-offline-20261218-v516';
const RELEASE_CORE=[
  "./index.html",
  "./studio.html",
  "./v2/app.css?v=20261127-sim-v502",
  "./assets/css/studio-original.css?v=1",
  "./assets/css/cursor-glow.css?v=1",
  "./assets/css/academy.css?v=20261030-1",
  "./assets/css/academy-tools.css?v=20261030-22",
  "./assets/css/studio-shell-fix.css?v=20261030-31",
  "./assets/css/admin-timer.css?v=20261031-1",
  "./assets/css/notice-banner.css?v=20261031-admin-2",
  "./assets/css/journey.css?v=20261031-1",
  "./assets/css/studio-admin-mobile.css?v=20261031-1",
  "./assets/css/cfop-consistency.css?v=5.13",
  "./assets/css/home-backdrop.css?v=5.10",
  "./v2/app.js?v=20261210-ui-v512",
  "./v2/features/profile-preferences.mjs?v=5.10",
  "./v2/features/library-reference.mjs?v=5.08",
  "./v2/cloud/libraries.mjs?v=20261103-originaledit-1",
  "./v2/cloud/cloud.mjs?v=20261031-58",
  "./v2/cloud/online.mjs?v=20261030-55",
  "./v2/features/cross.mjs",
  "./v2/features/progress.mjs?v=5.12",
  "./v2/features/journey.mjs?v=20261031-rpg-3",
  "./v2/features/academy-insights.mjs",
  "./v2/cloud/identity.mjs?v=20261103-profile-2",
  "./v2/features/avatar-crop.mjs",
  "./v2/features/share-cards.mjs?v=20261031-rpg-4",
  "./v2/features/practice.mjs",
  "./v2/cube/recognition.mjs",
  "./v2/cube/case-visual.mjs",
  "./v2/timer/stats.mjs",
  "./v2/cube/validation.mjs",
  "./v2/cube/visual.mjs?v=20261030-8",
  "./v2/cube/engine.mjs",
  "./assets/js/release-refresh.js?v=5.10",
  "./assets/js/version-badge.js?v=5.16",
  "./v2/cursor-glow.js?v=5.10"
];
const CORE=[
 './assets/css/cross-standard.css?v=5.13','./assets/js/timer-history-ui.mjs?v=5.13',
 './assets/css/trainer-unified.css?v=5.12',
 './assets/js/admin-icons.js?v=5.11','./assets/js/importer-editor.js?v=5.11','./assets/js/importer.js?v=5.11','./assets/js/trainer-quick-editor.js?v=5.11','./assets/css/admin-workspace.css?v=5.11','./assets/js/version-badge.js?v=5.16',
 './index.html','./studio.html','./f2l.html','./oll.html','./pll.html','./importer.html',
 './cross.html','./scramble.html',
 './manifest.webmanifest','./assets/icons/academia-cfop.svg?v=20261031-1',
 './assets/css/cross-lab.css?v=20261031-1',
 './assets/css/timer-upgrade.css?v=20261031-timer-interact-1',
 './assets/js/timer-history-ui.mjs?v=20261031-profile-1',
 './v2/timer/records.mjs?v=20261031-profile-1','./v2/timer/telemetry.mjs?v=20261031-1',
 './v2/features/cross-timer.mjs?v=5.13',
 './v2/features/cross-ideas.mjs?v=20261031-1',
 './v2/features/cross.mjs?v=5.13',
 './v2/app.js?v=20261210-ui-v512',
 './assets/css/journey.css?v=20261031-1','./assets/css/cfop-consistency.css?v=5.13','./assets/css/timer-upgrade.css?v=5.13','./assets/js/scramble.js?v=5.13',
 './v2/features/progression.mjs?v=20261031-rpg-2',
 './v2/features/journey.mjs?v=20261031-rpg-3',
 './v2/features/progress.mjs?v=5.12',
 './v2/features/achievements.mjs?v=20261031-rpg-2',
 './v2/features/share-cards.mjs?v=20261031-rpg-4',
 './v2/features/share-profile.mjs?v=20261031-1',
 './v2/cloud/admin.mjs?v=20261031-rpg-1',
 './v2/cloud/admin-rewards.mjs?v=20261031-1',
 './v2/app.css?v=20261103-libraryhub-2',
 './assets/css/studio-original.css?v=1',
 './assets/css/academy.css?v=20261030-1',
 './assets/css/home-layout.css?v=20261031-mobile-logo-3',
 './assets/js/home-mobile-menu.js?v=20261031-1',
 './assets/css/academy-tools.css?v=20261030-22',
 './assets/css/studio-shell-fix.css?v=20261030-31',
 './assets/css/studio-admin-mobile.css?v=20261031-1',
 './assets/css/notice-banner.css?v=20261031-admin-2',
 './assets/css/cursor-glow.css?v=1',
 './assets/css/trainer-unified.css?v=20261103-mobile-2',
 './assets/css/importer.css?v=20261103-originaledit-1',
 './assets/js/library-trainer.js?v=5.15','./v2/cloud/libraries.mjs?v=5.15','./assets/js/trainer-quick-editor.js?v=5.15',
 './assets/js/importer.js?v=20261103-originaledit-2',
 './v2/data/case-catalog.mjs','./v2/data/algorithm-match.mjs','./v2/data/image-match.mjs','./v2/data/pdf-layout.mjs','./v2/cloud/libraries.mjs?v=20261103-originaledit-1',
 './v2/cursor-glow.js?v=5.10',
 './assets/css/home-backdrop.css?v=5.10','./assets/js/release-refresh.js?v=5.10','./assets/js/version-badge.js?v=5.16',
 './v2/features/library-reference.mjs?v=5.08','./v2/data/trainer-reference.mjs'
];
const OPTIONAL=[
 './v2/cube/engine.mjs','./v2/cube/visual.mjs',
 './v2/cube/visual.mjs?v=20261030-8',
 './v2/cube/visual.mjs?v=20261030-20',
 './v2/cube/case-visual.mjs','./v2/cube/recognition.mjs',
 './v2/cube/f2l-recognition.mjs','./v2/cube/validation.mjs',
 './v2/timer/stats.mjs','./v2/features/cross.mjs?v=20261031-brand-cfop-1','./v2/features/cross-physical.mjs?v=20261031-brand-cfop-1',
 './v2/features/progress.mjs','./v2/features/academy-insights.mjs?v=20261106-delete-fix-3',
 './v2/features/practice.mjs','./v2/features/editor.mjs',
 './v2/features/sticker-editor.mjs',
 './v2/cloud/cloud.mjs?v=20261031-58','./v2/cloud/coach-merge.mjs?v=20261106-delete-fix-3',
 './v2/cloud/project-config.mjs',
 './v2/cloud/identity.mjs?v=20261103-profile-2','./v2/features/avatar-crop.mjs',
 './assets/js/notice-banner.js?v=20261031-admin-notify-1','./assets/css/notice-banner.css?v=20261031-admin-2',
 './v2/features/achievements.mjs','./v2/features/share-cards.mjs',
 './v2/cloud/admin.mjs?v=20261031-timers-5','./v2/cloud/admin-timer.mjs?v=20261031-2',
 './assets/css/admin-timer.css?v=20261031-1','./v2/cloud/online.mjs?v=20261030-55',
 './v2/data/pdf-import.mjs',
 './assets/js/trainer-coach.js?v=20261030-43',
 './assets/js/secao.js?v=5.16',
 './assets/js/trainer-quick-editor.js?v=20261109-4',
 './assets/css/trainer-quick-editor.css?v=20261109-2',
 './assets/js/importer-editor.js?v=20261031-2',
 './assets/css/trainer-unified.css?v=20261030-43',
 './assets/js/scramble.js?v=20261106-delete-fix-3',
 './assets/css/scramble.css?v=20261031-9'
];
self.addEventListener('install',event=>{
 event.waitUntil(caches.open(CACHE).then(async cache=>{
  // Offline installation should survive a temporary missing optional resource.
  // Activate only after the Studio shell and its direct dependencies are complete.
  await Promise.all(RELEASE_CORE.map(path=>cache.add(new Request(path,{cache:'reload'}))));
  const optional=[...new Set([...CORE,...OPTIONAL])].filter(path=>!RELEASE_CORE.includes(path));
  await Promise.allSettled(optional.map(path=>cache.add(new Request(path,{cache:'reload'}))));
 }).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
 event.waitUntil(
  caches.keys()
   .then(keys=>Promise.all(keys.filter(key=>key.startsWith('cfop-studio-offline-')&&key!==CACHE).map(key=>caches.delete(key))))
   .then(()=>self.clients.claim())
 );
});
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=='GET'||url.origin!==self.location.origin)return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  // Only public same-origin static images use stale-while-revalidate.
  if(req.destination==='image'&&/\.(png|webp|jpe?g|gif|svg|ico)$/i.test(url.pathname)){
   const cached=await cache.match(req);
   if(cached){
    event.waitUntil(fetch(req).then(response=>{if(response.ok&&response.type==='basic')return cache.put(req,response)}).catch(()=>{}));
    return cached;
   }
  }
  // Immutable release-tagged resources need no round trip. Older stable URLs remain network-first.
  const version=url.searchParams.get('v');
  if((req.destination==='script'||req.destination==='style')&&(version==='5.16'||version==='5.15'||version==='5.14'||version==='5.13'||version==='5.12'||version==='5.11'||version==='5.10'||version==='20261210-ui-v512')){
   const cached=await cache.match(req);if(cached)return cached;
  }
  try{
   const response=await fetch(req,{cache:'no-cache'});
   if(response.ok&&response.type==='basic')event.waitUntil(cache.put(req,response.clone()).catch(()=>{}));
   if(response.status>=500){const cached=await cache.match(req);if(cached)return cached}
   return response;
  }catch{
   const exact=await cache.match(req);
   if(exact)return exact;
   if(req.mode==='navigate'){
    // Preserve the requested page. Do not show the homepage for Studio when offline.
    const name=url.pathname.split('/').pop()||'index.html';
    const page=await cache.match('./'+name);
    if(page)return page;
    return new Response(
     '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Academia CFOP — Sem conexão</title><body style="margin:0;background:#071427;color:#e8f7ff;font:16px system-ui;padding:48px 22px"><h1>Sem conexão</h1><p>Não foi possível carregar esta página offline. Seus treinos salvos continuam no dispositivo.</p><button onclick="location.reload()" style="padding:12px 18px;border-radius:10px;background:#1d5c98;color:white;border:0">Tentar novamente</button></body></html>',
     {status:503,headers:{'Content-Type':'text/html; charset=utf-8'}}
    );
   }
   // A versão antiga de um módulo não pode substituir a versão atual.
   return Response.error();
  }
 })());
});
