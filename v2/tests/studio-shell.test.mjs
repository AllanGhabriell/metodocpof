import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {runInNewContext} from 'node:vm';

const root=resolve(import.meta.dirname,'../..');
const read=path=>readFileSync(resolve(root,path),'utf8');
const html=read('studio.html');
const watchdog=html.match(/<script>([\s\S]*?)<\/script>/)?.[1];

function fakePage(rendered){
 const calls=new Map(),handlers=new Map();let counter=0,slowMessage='',hasRetry=false;
 let markup=rendered?'<div class="original-studio">Página carregada</div>':'<main class="studio-loading-screen">Carregando</main>';
 const retry={addEventListener(){}};
 const rootNode={get innerHTML(){return markup},set innerHTML(value){markup=value},querySelector(selector){
  if(selector==='.original-studio')return markup.includes('class="original-studio"')?{}:null;
  if(selector==='.studio-loading-screen p')return {set textContent(value){slowMessage=value}};
  if(selector==='.studio-loading-screen')return {append(){hasRetry=true}};
  if(selector==='#cfop-retry')return hasRetry||markup.includes('id="cfop-retry"')?retry:null;
  return null;
 }};
 const document={getElementById:id=>id==='root'?rootNode:null,createElement:()=>({})};
 const window={addEventListener:(name,handler)=>handlers.set(name,handler)};
 const setTimeout=(fn,ms)=>{calls.set(++counter,{fn,ms});return counter};
 const clearTimeout=id=>calls.delete(id);
 runInNewContext(watchdog,{document,window,setTimeout,clearTimeout,location:{href:'https://test.invalid/studio.html',replace(){}},URL,console:{error(){}}});
 return {get markup(){return markup},get slowMessage(){return slowMessage},get hasRetry(){return hasRetry},handlers,calls,fail:window.cfopStartupFailure};
}
test('Studio watchdog does not replace the current original-studio interface',()=>{
 const page=fakePage(true),before=page.markup;for(const call of [...page.calls.values()])call.fn();page.fail(Error('unrelated'));assert.equal(page.markup,before);
});
test('Studio signals when ready and keeps its normal view after the old timeout',()=>{
 const page=fakePage(false),before=page.markup;page.handlers.get('cfop:ready')?.({});for(const call of [...page.calls.values()])call.fn();page.fail(Error('late error'));assert.equal(page.markup,before);
});
test('Studio distinguishes slow startup from an actual failed import',()=>{
 const page=fakePage(false);
 for(const call of [...page.calls.values()])if(call.ms===9000)call.fn();
 assert.equal(page.slowMessage,'Ainda carregando…');assert.equal(page.hasRetry,true);assert.doesNotMatch(page.markup,/Não foi possível iniciar/);
 page.fail(Error('module failure'));
 assert.match(page.markup,/Não foi possível iniciar o aplicativo/);assert.match(page.markup,/Tentar novamente/);assert.match(page.markup,/index.html/);
});
test('Studio render handles individual view failures without losing the navigation',()=>{
 const app=read('v2/app.js');
 assert.ok(app.includes("window.dispatchEvent(new Event('cfop:ready'))"));
 assert.ok(app.includes('try{pageMarkup=content()}'));
 assert.ok(app.includes("data-action=\"reload-view\""));
 assert.ok(app.includes("if(b.dataset.action==='reload-view')"));
 assert.ok(app.includes('readLocalTimes()'));
 assert.ok(app.includes('class="original-back"'));
 assert.ok(app.includes('href="index.html" class="secondary">Voltar ao início'));
});

test('Studio background has exactly one blue source and no old purple pseudo layers',()=>{
 const css=read('assets/css/studio-shell-fix.css');
 assert.match(html,/<html lang="pt-BR" class="studio-page">/);
 assert.match(html,/<body class="studio-page">/);
 assert.match(css,/html\.studio-page\s*\{[^}]*background:#071427/s);
 assert.match(css,/body\.studio-page\s*\{[^}]*background:/s);
 assert.match(css,/body\.studio-page::before,[\s\S]*?body\.studio-page::after\s*\{[^}]*content:none!important/s);
 assert.match(css,/body\.studio-page \.studio-page-identity\s*\{[^}]*border:0!important/s);
 assert.match(css,/border-left:0!important/);
 assert.match(css,/\.academy-load-error/);
 const cssLinks=[...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map(m=>m[1]);
 assert.ok(cssLinks.at(-1).startsWith('assets/css/studio-shell-fix.css'));
});

test('service worker rotates its cache and never substitutes old module versions',()=>{
 const sw=read('sw.js');
 assert.match(sw,/cfop-studio-offline-202610\d\d-v\d+/);
 assert.match(sw,/\.\/studio\.html/);
 assert.match(sw,/studio-shell-fix\.css\?v=20261030-31/);
 const appVersion=html.match(/v2\/app\.js\?v=([\d-]+)/)?.[1];
 const cssVersion=html.match(/v2\/app\.css\?v=([\d-]+)/)?.[1];
 assert.ok(appVersion&&cssVersion);
 assert.ok(sw.includes('v2/app.js?v='+appVersion));
 assert.ok(sw.includes('v2/app.css?v='+cssVersion));
 assert.doesNotMatch(sw,/ignoreSearch\s*:\s*true/);
 assert.match(sw,/const exact=await cache\.match\(req\)/);
 assert.match(sw,/const name=url\.pathname\.split\('\/'\)/);
});
