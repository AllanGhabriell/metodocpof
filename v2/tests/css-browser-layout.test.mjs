import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,existsSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
const root=fileURLToPath(new URL('../../',import.meta.url));
const read=p=>readFileSync(join(root,p),'utf8');
const browser=[process.env.CHROME_BIN,'/usr/bin/google-chrome','/usr/bin/google-chrome-stable','/usr/bin/chromium','/usr/bin/chromium-browser'].find(p=>p&&existsSync(p));
test('Chromium measures control geometry and overlay stacking at desktop and mobile widths',{skip:!browser&&'Chromium indisponível',timeout:45000},async()=>{
 const tmp=mkdtempSync(join(tmpdir(),'cfop-layout-'));
 const storage=new Map();globalThis.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
 try{
  const {profilePage}=await import('../features/progress.mjs');
  const {interfacePreferences}=await import('../features/profile-preferences.mjs');
  const base='<base href="'+pathToFileURL(root).href+'">';
  const styles=[...read('studio.html').matchAll(/<link rel="stylesheet"[^>]*>/g)].map(m=>m[0]).join('');
  const common=`const errors=[];const check=(ok,name)=>{if(!ok)errors.push(name)};const rect=e=>e.getBoundingClientRect();const center=r=>[r.left+r.width/2,r.top+r.height/2];const close=(a,b)=>Math.abs(a-b)<=1.5;const inside=(a,b)=>a.left>=b.left-1&&a.right<=b.right+1&&a.top>=b.top-1&&a.bottom<=b.bottom+1;function done(){parent.postMessage({kind:document.body.dataset.set||'profile',width:innerWidth,errors},'*')}`;
  const identity=profilePage('identity');
  const fixture='<!doctype html><html class="studio-page"><head>'+base+styles+'<style>.profile-switch span{transition:none!important}.card:hover{transform:none!important}</style></head><body class="studio-page"><div class="original-studio"><main class="original-studio-content" data-cfop-page="profile">'+identity+'<section class="card profile-preferences">'+interfacePreferences()+'</section><details open class="card cfop-group profile-admin-hub"><summary>Administração</summary><div class="cfop-group-body"><div class="profile-destination-grid"><a href="#">Minhas bibliotecas</a><button>Usuários</button><button>Revisão de casos</button><button>Base original</button></div></div></details></main></div><script>'+common+`
  addEventListener('load',()=>{
   const avatar=document.querySelector('.academy-profile-big-avatar'),person=document.querySelector('.academy-profile-person'),gear=document.querySelector('.profile-gear');
   avatar.classList.add('journey-frame-creator');person.querySelector('h1').textContent='Coelho da Touca';person.querySelector('.profile-rank-line strong').textContent='Deus Criador dos Cubos';
   const badge=document.createElement('span');badge.className='journey-creator-mark';badge.textContent='CRIADOR';person.querySelector('.profile-rank-line').append(badge);
   const ar=rect(avatar),pr=rect(person),gr=rect(gear),svg=rect(gear.querySelector('svg'));
   check(pr.left-ar.right>=10,'avatar invadiu identidade');check(close(center(ar)[1],center(pr)[1]),'identidade não centralizada');
   check(close(center(gr)[0],center(svg)[0])&&close(center(gr)[1],center(svg)[1]),'engrenagem fora do centro');
   for(const sw of document.querySelectorAll('.profile-switch')){const thumb=sw.querySelector('span');for(const state of ['false','true']){sw.setAttribute('aria-checked',state);const rail=rect(sw),t=rect(thumb);check(rail.width===46&&rail.height===28,'trilho deformado');check(inside(t,rail),'círculo fora do trilho');check(close(center(rail)[1],center(t)[1]),'círculo fora do eixo');check(close(state==='true'?rail.right-t.right:t.left-rail.left,4),'margem desigual do círculo')}}
   for(const el of document.querySelectorAll('.profile-destination-grid :is(button,a)')){const range=document.createRange();range.selectNodeContents(el);const a=center(rect(el)),b=center(range.getBoundingClientRect());check(close(a[0],b[0])&&close(a[1],b[1]),'texto de administração desalinhado')}
   check(document.documentElement.scrollWidth<=innerWidth+1,'rolagem horizontal do perfil');done();
  });`+'</script></body></html>';
  writeFileSync(join(tmp,'profile.html'),fixture);
  for(const stage of ['f2l','oll','pll']){
   let html=read(stage+'.html').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace('<head>','<head>'+base);
   html=html.replace('</body>','<script>'+common+`
   addEventListener('load',()=>{const top=document.querySelector('.topbar'),panel=document.getElementById('menu-panel');
    const library=document.createElement('label');library.className='trainer-library-choice';library.innerHTML='<span>Biblioteca</span><select><option>Biblioteca de casos</option></select><small>57/57 casos aprovados</small>';top.insertBefore(library,top.lastElementChild);
    panel.setAttribute('aria-hidden','false');check(panel.parentElement===document.body,'menu preso no conteúdo');
    const p=rect(panel);check(p.left>=0&&p.right<=innerWidth+1&&p.top>=0&&p.bottom<=innerHeight+1,'menu fora da viewport');
    const hit=document.elementFromPoint(p.left+p.width/2,p.top+20);check(panel.contains(hit),'menu atrás de outra camada');
    check(Number(getComputedStyle(panel).zIndex)>Number(getComputedStyle(top).zIndex),'ordem de camadas incorreta');done()
   });`+'</script></body>');
   writeFileSync(join(tmp,stage+'.html'),html);
  }
  const specs=[...[320,375,768,1280].map(w=>['profile',w]),...['f2l','oll','pll'].flatMap(s=>[375,1280].map(w=>[s,w]))];
  const wrapper='<!doctype html><body><script>const results=[];addEventListener("message",e=>{if(!e.data?.errors)return;results.push(e.data);document.body.dataset.results=JSON.stringify(results)});</script>'+specs.map(([s,w])=>'<iframe src="'+s+'.html" style="width:'+w+'px;height:800px;border:0;display:block"></iframe>').join('')+'</body>';
  const file=join(tmp,'layout.html');writeFileSync(file,wrapper);
  const output=execFileSync(browser,['--headless','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--allow-file-access-from-files','--disable-background-networking','--user-data-dir='+join(tmp,'chrome'),'--virtual-time-budget=8000','--dump-dom',pathToFileURL(file).href],{encoding:'utf8',timeout:30000,maxBuffer:4*1024*1024,stdio:['ignore','pipe','ignore']});
  const encoded=output.match(/data-results="([^"]*)"/)?.[1];assert.ok(encoded,'Chrome não retornou medições');
  const results=JSON.parse(encoded.replaceAll('&quot;','"').replaceAll('&amp;','&'));
  assert.equal(results.length,specs.length,JSON.stringify(results));assert.deepEqual(results.filter(result=>result.errors.length),[],JSON.stringify(results));
 }finally{delete globalThis.localStorage;rmSync(tmp,{recursive:true,force:true})}
});
