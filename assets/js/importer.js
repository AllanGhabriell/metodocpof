import {icon} from './admin-icons.js?v=5.11';
import {isAdmin,isConfigured,cloudUser,initializeCloud,acceptAuthRedirect,cloudTable} from '../../v2/cloud/cloud.mjs?v=20261031-58';
import {FIXED_CASES,CASE_BY_ID,LIMITS} from '../../v2/data/case-catalog.mjs';
import {assignFixedCases,cropDiagram} from '../../v2/data/pdf-layout.mjs';
import {algorithmIndex,identifyByAlgorithm} from '../../v2/data/algorithm-match.mjs';
import {matchDiagrams} from '../../v2/data/image-match.mjs';
import {openImageEditor,bulkAdjustImages,standardizeImages} from './importer-editor.js?v=5.11';
import {loadLibraries,libraryList,createLibrary,saveLibraryCasesBatch,publishApprovedLibrary,renameLibrary,deleteLibrary,loadOriginalBase,originalCases,originalEditorCases,isOriginalOwner,saveOriginalDraftsBatch,publishOriginalOverrides,restoreOriginalCase,verifyOriginalCases,setDefaultLibrary,stageDefaultInfo,stageDefaultStatus,publicCasesInStage,publicLibraryStatus,originalBaseInfo} from '../../v2/cloud/libraries.mjs?v=20261103-originaledit-1';
const PDF='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.min.mjs';
const LAST_LIBRARY='cpof-admin-last-library-v1',ORIGINAL='original';
const editingOriginal=()=>$('import-library').value===ORIGINAL;
const originalUnavailable=()=>editingOriginal()&&!originalBaseInfo().editable;
const context=new URLSearchParams(location.search);
const $=id=>document.getElementById(id);
let records=[],stage='f2l',busy=false,doc=null,pdfFile=null,pageImageCache=new Map(),existingRecords=[];
let loadedLibraryId='',defaultSaving=new Set(),libraryLoading=false,openCaseId=null,hubTab='libraries';
const defaultMessages=Object.create(null);
const unsavedStages=new Map();
const editedCaseIds=new Set();
function rememberStage(){unsavedStages.set(stage,records.map(r=>({...r})));}
function clearLocalEdits(){unsavedStages.clear();}
function markEdited(record){if(record?.case_id)editedCaseIds.add(record.case_id);}
function allCaseRecords(){
 const byId=new Map(existingRecords.map(r=>[r.case_id,{
  case_id:r.case_id,algorithm:r.algorithm,setup:r.setup,orientation:r.orientation,
  imageData:r.image_data||null,imageOriginal:r.image_original||null,
  status:r.status,sourcePage:r.source_page,
  hasDraft:!!r.hasDraft,hasPublished:!!r.hasPublished,originalEdited:!!r.originalEdited
 }]));
 for(const r of stagedRecords())byId.set(r.case_id,r);
 return [...byId.values()];
}
function notYetApproved(){
 const byId=new Map(allCaseRecords().map(r=>[r.case_id,r]));
 return [...editedCaseIds].filter(id=>!byId.has(id)||byId.get(id).status!=='approved');
}
function stagedRecords(){
 const stages=new Map(unsavedStages);
 stages.set(stage,records);
 const combined=new Map();
 for(const [name,items] of stages){
  if(!['f2l','oll','pll'].includes(name))continue;
  for(const item of items){
   if(!item?.case_id)continue;
   if(CASE_BY_ID.get(item.case_id)?.stage!==name)throw Error('O caso '+item.case_id+' não pertence à etapa '+name.toUpperCase()+'.');
   if(combined.has(item.case_id))throw Error('Caso duplicado: '+item.case_id);
   combined.set(item.case_id,item);
  }
 }
 return [...combined.values()];
}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const status=s=>{$('import-status').textContent=s;const near=$('import-action-status');if(near)near.textContent=''};
function switchHub(tab){if(!['libraries','defaults','cases','pdf'].includes(tab))return;hubTab=tab;for(const p of document.querySelectorAll('[data-hub-panel]'))p.hidden=p.dataset.hubPanel!==tab;for(const b of document.querySelectorAll('[data-hub-tab]'))b.setAttribute('aria-pressed',String(b.dataset.hubTab===tab));const name=$('import-library').selectedOptions[0]?.textContent||'Selecione uma biblioteca';$('admin-pdf-stage').value=$('import-stage').value;$('admin-pdf-stage').disabled=libraryLoading||busy;$('admin-selected-library').textContent=name;$('admin-pdf-destination').textContent=$('import-library').value?'Destino: '+name:'Selecione ou crie uma biblioteca na aba Bibliotecas.';}
document.querySelector('.admin-library-tabs').addEventListener('click',e=>{const tab=e.target.closest('[data-hub-tab]')?.dataset.hubTab;if(tab)switchHub(tab)});

const owner=()=>isAdmin()&&cloudUser()?.email?.toLowerCase()==='coelhodatoca124@gmail.com';
function libraryOptions(){
 const previous=$('import-library').value;
 const showOriginal=isOriginalOwner()&&originalBaseInfo().state!=='deleted';
 $('import-library').innerHTML='<option value="">Selecione a biblioteca</option>'+
 (showOriginal?'<option value="original">Base Original · F2L e PLL</option>':'')+
 libraryList().map(l=>'<option value="'+esc(l.id)+'">'+esc(l.title)+(l.is_public?' · pública':' · rascunho')+'</option>').join('');
 const options=libraryList().map(l=>l.id).concat(showOriginal?[ORIGINAL]:[]),requested=previous||context.get('library')||localStorage.getItem(LAST_LIBRARY);
 const picked=options.includes(requested)?requested:options.length===1?options[0]:'';
 if(picked)$('import-library').value=picked;
 renderLibraryCards();
}

const STAGE_LABELS={f2l:'F2L',oll:'OLL',pll:'PLL'};
function renderLibraryCards(){
 const host=$('import-library-cards');if(!host)return;
 const list=libraryList(),selected=$('import-library').value,publicInfo=publicLibraryStatus();
 const hasOriginal=isOriginalOwner()&&originalBaseInfo().state!=='deleted';
 const originalTile=hasOriginal?'<article class="hub-library-card hub-library-original '+(selected===ORIGINAL?'is-active':'')+'">'+
  '<span class="hub-library-status"><strong>Biblioteca do sistema</strong></span>'+
  '<h3>Base Original</h3><p class="hub-library-counts">F2L e PLL · os casos que já vêm com o sistema. Abra para editar, sem PDF.</p>'+
  '<button type="button" class="importer-secondary" data-open-library="original">Editar casos originais</button></article>':'';
 host.innerHTML=originalTile+(list.length?list.map(l=>{
  const verified=l.is_public&&!publicInfo.error;
  const counts=verified?['f2l','oll','pll'].map(s=>s.toUpperCase()+': '+publicCasesInStage(l.id,s)).join(' · '):'';
  return '<article class="hub-library-card '+(selected===l.id?'is-active':'')+'">'+
   '<span class="hub-library-status"><strong>'+(l.is_public?'Publicada':'Rascunho')+'</strong></span>'+
   '<h3>'+esc(l.title)+'</h3>'+
   '<p class="hub-library-counts">'+(counts||'Abra para consultar e editar os casos salvos.')+'</p>'+
   '<button type="button" class="importer-secondary" data-open-library="'+esc(l.id)+'">Editar biblioteca</button>'+
   '</article>';
 }).join(''):hasOriginal?'':'<div class="hub-library-empty">Nenhuma biblioteca cadastrada. Use <strong>+ Criar</strong> para começar.</div>');
}
function renderDefaults(){
 const host=$('import-default-cards'),notice=$('import-default-notice');if(!host||!notice)return;
 const data=stageDefaultInfo(),sync=stageDefaultStatus(),publicData=publicLibraryStatus(),list=libraryList();
 notice.innerHTML=(!sync.loaded?'<p class="hub-default-warning" role="alert">Não foi possível confirmar as bibliotecas principais. Tente novamente.</p>':'')+
 (publicData.error?'<p class="hub-default-warning" role="alert">Não foi possível verificar todas as bibliotecas públicas.</p>':'');
 host.innerHTML=['f2l','oll','pll'].map(s=>{
  const entry=data[s]||{},saved=entry.source==='library'?(entry.library_id||'none'):(entry.source||'none');
  const options=[{id:'none',name:'Sem biblioteca principal'}];
  if(s!=='oll'&&originalBaseInfo().state!=='deleted')options.push({id:'original',name:'Original · '+s.toUpperCase()});
  for(const l of list){
   const n=publicCasesInStage(l.id,s);
   options.push({id:l.id,name:l.title+(l.is_public?(n?' · '+n+' casos':' · sem casos publicados'):' · rascunho'),disabled:!l.is_public||(!publicData.error&&n===0)});
  }
  if(!options.some(o=>o.id===saved))options.push({id:saved,name:'Base atual indisponível',disabled:true});
  const current=options.find(o=>o.id===saved)?.name||'Indisponível',saving=defaultSaving.has(s);
  return '<article class="hub-default-card"><h3>'+s.toUpperCase()+'</h3>'+
   '<label for="hub-default-'+s+'">Biblioteca principal para todos'+
   '<select id="hub-default-'+s+'" '+(!sync.loaded||saving?'disabled':'')+'>'+
   options.map(o=>'<option value="'+esc(o.id)+'"'+(o.id===saved?' selected':'')+(o.disabled?' disabled':'')+'>'+esc(o.name)+'</option>').join('')+'</select></label>'+
   '<p class="hub-default-current">Atual: '+esc(current)+'</p>'+
   '<button type="button" data-save-default="'+s+'" '+(!sync.loaded||saving?'disabled':'')+'>'+(saving?'Salvando…':'Salvar padrão de '+s.toUpperCase())+'</button>'+
   '<p class="hub-default-feedback" role="status">'+esc(defaultMessages[s]||'')+'</p>'+
   '</article>';
 }).join('');
}

function originalImagePath(id){
 const info=CASE_BY_ID.get(id);if(!info)return '';
 if(info.stage==='f2l'){
  const n=Number(info.ordinal);
  return n>=1&&n<=41?'f2l/'+(n<=4?n+37:n-4)+'.png':'';
 }
 if(info.stage==='pll')return 'pll/'+encodeURIComponent(info.name)+'.png';
 return '';
}
function normalizedImage(img){
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=512;
 const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas indisponível.');
 ctx.fillStyle='#ffffff';ctx.fillRect(0,0,512,512);
 const fit=Math.min(512/img.width,512/img.height);
 ctx.drawImage(img,256-img.width*fit/2,256-img.height*fit/2,img.width*fit,img.height*fit);
 const output=canvas.toDataURL('image/webp',.84);
 if(output.length>650000)throw Error('Imagem muito grande após compactação.');
 return output;
}
async function normalizedOriginalImage(caseId){
 const src=originalImagePath(caseId);
 if(!src)throw Error('O caso não possui imagem local de referência.');
 const image=await new Promise((resolve,reject)=>{
  const img=new Image();img.onload=()=>resolve(img);
  img.onerror=()=>reject(Error('A imagem original não pôde ser aberta.'));
  img.src=src;
 });
 return normalizedImage(image);
}
async function normalizeUploadedImage(file){
 if(!file||!/^image\/(png|jpeg|webp)$/.test(file.type)||file.size>10e6)
  throw Error('Escolha PNG, JPG ou WebP com até 10 MB.');
 const url=URL.createObjectURL(file);
 try{
  const img=await new Promise((resolve,reject)=>{
   const image=new Image();image.onload=()=>resolve(image);
   image.onerror=()=>reject(Error('Não foi possível abrir a imagem.'));image.src=url;
  });
  return normalizedImage(img);
 }finally{URL.revokeObjectURL(url);}
}
function cropRotated(data,turns){
 if(!turns)return Promise.resolve(data);
 return new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>{
  const canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
  const ctx=canvas.getContext('2d');ctx.translate(canvas.width/2,canvas.height/2);ctx.rotate(turns*Math.PI/2);
  ctx.drawImage(image,-image.width/2,-image.height/2);resolve(canvas.toDataURL('image/webp',.78));
 };image.onerror=()=>reject(Error('Imagem inválida'));image.src=data})
}
function resetCaseFilters(){if($('import-case-search'))$('import-case-search').value='';if($('import-case-filter'))$('import-case-filter').value='all';}
function update(){
 const active=$('import-cards').querySelector('details[open]');openCaseId=active?.dataset.caseId||null;
 const checked=records.filter(r=>r.status==='approved').length,unknown=records.filter(r=>!['nome','algoritmo','visual','manual'].includes(r.confidence)).length;
 const anyApproved=allCaseRecords().some(r=>r.status==='approved');
 const pendingApproval=notYetApproved();
 $('import-count').textContent=(editingOriginal()?'Base Original · ':'')+records.length+' de '+LIMITS[stage]+' casos · '+checked+' aprovados'+(editingOriginal()?'':' · '+unknown+' exigem conferência da identidade');
 $('import-publish-summary').textContent=originalUnavailable()?'Edição temporariamente indisponível':pendingApproval.length?pendingApproval.length+' edição(ões) aguardando aprovação.':checked+' caso'+(checked===1?'':'s')+' aprovado'+(checked===1?'':'s')+' nesta etapa';
 const originalChanged=allCaseRecords().some(r=>editedCaseIds.has(r.case_id)||r.hasDraft);
 $('import-publish').disabled=busy||originalUnavailable()||!anyApproved||pendingApproval.length>0||
 (editingOriginal()&&!originalChanged)||(!$('import-library').value&&$('import-new-library').value.trim().length<2);
 $('import-save').disabled=busy||originalUnavailable();
 const approvedCount=allCaseRecords().filter(r=>r.status==='approved'&&(!editingOriginal()||editedCaseIds.has(r.case_id)||r.hasDraft)).length;
 $('import-publish').textContent=approvedCount?'Publicar '+approvedCount+' aprovado'+(approvedCount===1?'':'s'):'Publicar casos aprovados';
 $('import-results').hidden=!records.length;
 const empty=$('import-empty-state');if(empty){
  empty.hidden=!!records.length;
  empty.innerHTML='<h2>Editar casos da biblioteca</h2><p>'+(editingOriginal()&&stage==='oll'?'Não existe Base Original de OLL no sistema. Escolha F2L ou PLL.':$('import-library').value?'Esta etapa não contém casos. Escolha outra etapa ou importe um PDF em uma biblioteca comum.':'Selecione uma biblioteca acima para editar os casos existentes.')+'</p>';
 }
 const setup=$('import-original-setup');if(setup)setup.hidden=!originalUnavailable();
 const disabledEdit=originalUnavailable()?'disabled title="Edição temporariamente indisponível"':'';
 const fixed=FIXED_CASES.filter(c=>c.stage===stage);
 const search=String($('import-case-search').value||'').trim().toLowerCase();
 const filter=$('import-case-filter').value||'all';
 const visible=records.map((r,i)=>({r,i})).filter(({r})=>{
  if(filter!=='all'&&r.status!==filter)return false;
  if(!search)return true;
  const label=CASE_BY_ID.get(r.case_id)?.name||'';
  return [r.case_id,label,r.algorithm,r.setup].some(value=>String(value||'').toLowerCase().includes(search));
 });
 $('import-case-visible').textContent='Exibindo '+visible.length+' de '+records.length+' casos';
 $('import-cards').innerHTML=visible.length?visible.map(({r,i})=>'<article class="importer-card" data-index="'+i+'">'+
 '<details name="admin-cases" data-case-id="'+esc(r.case_id)+'" '+(openCaseId===r.case_id?'open':'')+'><summary class="admin-case-summary"><img src="'+esc(r.imageData||(editingOriginal()?originalImagePath(r.case_id):''))+'" alt="" loading="lazy"><span><strong>'+esc(CASE_BY_ID.get(r.case_id)?.name||r.case_id)+'</strong><small>'+({draft:'Pendente',approved:'Aprovado',rejected:'Rejeitado'}[r.status]||'Pendente')+'</small></span></summary><div class="admin-case-fields"><div class="importer-card-title"><h3>'+esc(CASE_BY_ID.get(r.case_id)?.name||r.case_id)+'</h3><span class="'+(['nome','algoritmo','visual','manual'].includes(r.confidence)?'importer-detected':'importer-warning')+'">'+(r.confidence==='nome'?'Nome reconhecido':r.confidence==='algoritmo'?'Algoritmo reconhecido':r.confidence==='visual'?'Diagrama reconhecido':r.confidence==='manual'?'Caso salvo':'Conferir associação')+'</span></div>'+
 '<img src="'+esc(r.imageData||(editingOriginal()?originalImagePath(r.case_id):''))+'" alt="Imagem do '+esc(r.case_id)+'" loading="lazy">'+
 (editingOriginal()&&!r.imageData?'<small>Imagem original do site (editável)</small>':'')+
 '<label>Caso fixo<select data-field="case_id" '+(editingOriginal()?'disabled':'')+'>'+fixed.map(c=>'<option value="'+esc(c.id)+'" '+(c.id===r.case_id?'selected':'')+'>'+esc(c.name)+' ('+c.id+')</option>').join('')+'</select></label>'+
 '<label>Algoritmo<input data-field="algorithm" '+disabledEdit+' value="'+esc(r.algorithm||'')+'" placeholder="Sequência para resolver o caso"></label>'+
 '<label>Setup<input data-field="setup" '+disabledEdit+' value="'+esc(r.setup||'')+'" placeholder="Sequência para montar o caso"></label>'+
 '<label>Orientação<input data-field="orientation" '+disabledEdit+' value="'+esc(r.orientation||'')+'" placeholder="Ex.: branco embaixo, frente vermelha"></label>'+
 '<label>Revisão<select data-field="status" '+disabledEdit+'><option value="draft" '+(r.status==='draft'?'selected':'')+'>Pendente</option><option value="approved" '+(r.status==='approved'?'selected':'')+'>Aprovado</option><option value="rejected" '+(r.status==='rejected'?'selected':'')+'>Rejeitado</option></select></label>'+
 (r.page?'<small>Página '+r.page+' · '+(r.alternatives?.length?'Possui algoritmos alternativos':'Uma sequência reconhecida')+'</small>':'<small>Versão já cadastrada</small>')+
 (r.rect?'<div class="importer-crop-controls"><span>Corrigir enquadramento:</span><button type="button" data-crop="up" data-index="'+i+'" title="Subir recorte">↑</button><button type="button" data-crop="left" data-index="'+i+'" title="Mover à esquerda">←</button><button type="button" data-crop="right" data-index="'+i+'" title="Mover à direita">→</button><button type="button" data-crop="down" data-index="'+i+'" title="Descer recorte">↓</button><button type="button" data-crop="zoom-in" data-index="'+i+'" title="Aproximar">+</button><button type="button" data-crop="zoom-out" data-index="'+i+'" title="Afastar">−</button></div>':'')+
 '<label class="hub-case-image-upload">Adicionar ou substituir imagem <input type="file" data-image-upload="'+i+'" accept="image/png,image/jpeg,image/webp" '+disabledEdit+'></label>'+
 '<div class="importer-card-actions"><button type="button" data-edit-image="'+i+'" class="importer-edit-image" '+((!r.imageData&&!editingOriginal())||originalUnavailable()?'disabled':'')+'>'+icon('paint')+' Editar imagem</button><button type="button" data-approve="'+i+'" '+(r.status==='approved'||originalUnavailable()?'disabled':'')+'>'+(r.status==='approved'?'Aprovado':'Aprovar caso')+'</button><button type="button" '+disabledEdit+' data-rotate="'+i+'" data-direction="-1" aria-label="Girar 90 graus no sentido anti-horário">↶ 90°</button><button type="button" '+disabledEdit+' data-rotate="'+i+'" data-direction="1" aria-label="Girar 90 graus no sentido horário">↷ 90°</button><button type="button" data-download="'+i+'">Baixar imagem</button>'+(editingOriginal()&&(r.hasPublished||r.hasDraft)?'<button type="button" class="importer-secondary" data-restore-original="'+i+'">Restaurar versão original</button>':'')+'</div>'+
 '</div></details></article>').join(''):'<p class="hub-filter-empty">Nenhum caso corresponde à busca. Altere os filtros para visualizar os demais.</p>';
}
function saveBlob(name,data){const url=URL.createObjectURL(new Blob([data],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function guard(){if(!owner())throw Error('Somente o administrador fundador pode editar as bibliotecas.')}
async function renderPage(number){
 if(pageImageCache.has(number))return pageImageCache.get(number);
 const page=await doc.getPage(number);const vp=page.getViewport({scale:1.55});
 const canvas=document.createElement('canvas');canvas.width=Math.floor(vp.width);canvas.height=Math.floor(vp.height);
 await page.render({canvasContext:canvas.getContext('2d',{alpha:false}),viewport:vp}).promise;
 const content=await page.getTextContent();
 const items=content.items.filter(i=>i.str?.trim()).map(i=>({text:i.str,x:i.transform[4]*1.55,y:canvas.height-i.transform[5]*1.55}));
 const result={page:number,canvas,items,width:canvas.width,height:canvas.height};
 pageImageCache.set(number,result);return result
}
async function analyzePdf(file){
 const pdfjs=await import(PDF).catch(()=>{throw Error('Leitor de PDF indisponível. Para importar um novo PDF é necessária a primeira conexão com a internet.')});
 pdfjs.GlobalWorkerOptions.workerSrc=PDF.replace('pdf.min.mjs','pdf.worker.min.mjs');
 doc=await pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise;
 if(doc.numPages>30)throw Error('Use um PDF de até 30 páginas.');
 const all=[];let detected=0;
 for(let p=1;p<=doc.numPages;p++){
  status('Reconhecendo página '+p+'/'+doc.numPages+'…');
  const page=await renderPage(p);
  const part=assignFixedCases([page],stage,detected);
  detected+=part.detected;
  for(const c of part.cases)all.push({...c,imageData:cropDiagram(page,c.rect),sourcePage:c.page,rotation:0});
  page.canvas.width=0;page.canvas.height=0;pageImageCache.clear();
 }
 records=all;
 // Tentar identificar os casos pela sequência, sem confiar apenas na posição da página.
 try{
  await loadOriginalBase();
  const reference=['f2l','oll','pll'].flatMap(originalCases);
  const index=algorithmIndex(reference);const used=new Set();
  for(const r of records){const match=identifyByAlgorithm(stage,r.algorithm,index);
   if(match&&!used.has(match)){r.case_id=match;r.name=CASE_BY_ID.get(match)?.name;r.confidence='algoritmo';used.add(match)}
  }
  try{
   status('Comparando os diagramas com bibliotecas já aprovadas…');
   const refs=await cloudTable('cfop_library_cases',{query:'select=case_id,image_data&status=eq.approved&image_data=not.is.null&limit=140'});
   const unique=new Map((refs||[]).filter(v=>CASE_BY_ID.get(v.case_id)?.stage===stage).map(v=>[v.case_id,v]));
   const matches=await matchDiagrams(records.filter(r=>r.confidence==='ordem'),[...unique.values()]);
   for(const [r,id] of matches)if(!used.has(id)){r.case_id=id;r.name=CASE_BY_ID.get(id).name;r.confidence='visual';used.add(id)}
  }catch{}
  for(const r of records){if(!used.has(r.case_id)){used.add(r.case_id);continue}
   if(['algoritmo','visual'].includes(r.confidence))continue;
   const available=FIXED_CASES.find(x=>x.stage===stage&&!used.has(x.id));
   if(available){r.case_id=available.id;r.name=available.name;used.add(r.case_id)}
  }
 }catch{}
 const result={incomplete:records.length!==LIMITS[stage]};
 records.sort((a,b)=>CASE_BY_ID.get(a.case_id).ordinal-CASE_BY_ID.get(b.case_id).ordinal);
 update();
 status(result.incomplete?
 'Reconhecidos '+records.length+' de '+LIMITS[stage]+' casos. Revise as associações e os casos faltantes antes de publicar.':
 'Detectados '+records.length+' casos. Confira os nomes atribuídos por posição, os setups e cada recorte; nada foi publicado.');
}
$('import-file').addEventListener('change',()=>{
 const file=$('import-file').files?.[0];if(!file)return;
 if(!$('import-library').value&&!$('import-new-library').value.trim())$('import-new-library').value=file.name.replace(/\.pdf$/i,'').replace(/[-_]+/g,' ').trim().slice(0,90);
 $('import-run').click();
});
$('import-run').addEventListener('click',async()=>{
 if(busy||libraryLoading)return;try{guard();if(editingOriginal())throw Error('Para adicionar casos por PDF, crie uma biblioteca comum. Na Original, edite os casos diretamente ou envie a imagem de cada caso.');const file=$('import-file').files[0];if(!file)throw Error('Selecione um PDF.');
 if(file.size>20e6)throw Error('PDF maior que 20 MB.');if(!/\.pdf$/i.test(file.name)&&file.type!=='application/pdf')throw Error('Para reconhecimento automático, envie um PDF.');
 stage=$('import-stage').value;busy=true;$('import-run').disabled=true;pdfFile=file;
 await analyzePdf(file);for(const r of records)markEdited(r);switchHub('cases');
 }catch(e){status('Não foi possível analisar. Tente novamente.')}finally{busy=false;$('import-run').disabled=false}
});
$('import-cards').addEventListener('change',async e=>{
 const fileInput=e.target.closest('input[data-image-upload]');
 if(fileInput){
  try{
   guard();if(originalUnavailable())throw Error(originalBaseInfo().editError);
   const record=records[Number(fileInput.dataset.imageUpload)],file=fileInput.files?.[0];
   if(!record||!file)return;
   const normalized=await normalizeUploadedImage(file);
   record.imageData=normalized;record.imageOriginal ||= normalized;
   record.status='draft';record.imageUpdatedAt=Date.now();markEdited(record);
   update();status('Imagem de '+record.case_id+' adicionada. Ajuste pelo editor, aprove e publique.');
  }catch(err){status('Erro ao importar imagem. Tente novamente.')}
  return;
 }
 const card=e.target.closest('[data-index]');if(!card)return;const r=records[Number(card.dataset.index)],field=e.target.dataset.field;if(!r||!field)return;
 if(originalUnavailable())return status('Edição temporariamente indisponível.');
 const next=e.target.value;
 if(field==='case_id'&&editingOriginal()){e.target.value=r.case_id;return status('A identidade do caso original é fixa.');}
 if(field==='case_id'){
  if(next===r.case_id)return;
  const other=records.find(o=>o!==r&&o.case_id===next);
  if(other){
   const previous=r.case_id;
   other.case_id=previous;r.case_id=next;
   r.confidence='manual';other.confidence='manual';
   r.status='draft';other.status='draft';
   markEdited(r);markEdited(other);
   update();status('Associações de '+previous+' e '+next+' trocadas. Confira os dois casos e aprove novamente.');
   return;
  }
  if(existingRecords.some(x=>x.case_id===r.case_id)){
   e.target.value=r.case_id;
   return status('Para uma biblioteca já publicada, troque a posição com outro caso existente ou importe o caso ausente. Isso evita deixar uma cópia antiga publicada.');
  }
 }
 const previous=r[field];r[field]=next;if(field==='case_id')r.confidence='manual';
 if(previous!==next&&['algorithm','setup','orientation','case_id','status'].includes(field))markEdited(r);
 if(field==='status'&&next==='approved'&&!r.algorithm.trim()){r.status='draft';e.target.value='draft';return status('Informe um algoritmo antes de aprovar o caso.')}
 if(['algorithm','setup','orientation','case_id'].includes(field)&&r.status==='approved'){
   r.status='draft';update();status('Edição salva somente como rascunho. Aprove novamente para publicar.');
 }else if(field==='case_id'||field==='status')update()
});
$('import-cards').addEventListener('click',async e=>{
 const a=e.target.closest('[data-rotate]'),b=e.target.closest('[data-download]'),approve=e.target.closest('[data-approve]');
 const crop=e.target.closest('button[data-crop]');
 const editImage=e.target.closest('button[data-edit-image]');
 const restore=e.target.closest('button[data-restore-original]');
 if(restore){
  try{
   guard();if(!editingOriginal())return;
   const item=records[Number(restore.dataset.restoreOriginal)];if(!item)return;
   if(!confirm('Restaurar '+item.case_id+' para a versão original do sistema? A edição salva e publicada será removida.'))return;
   await restoreOriginalCase(item.case_id);await loadExistingLibrary();
   status('Caso '+item.case_id+' restaurado à versão original e confirmado.');
  }catch(err){status('Erro ao restaurar. Tente novamente.')}return;
 }
 if(originalUnavailable()){status('Edição temporariamente indisponível.');return;}
 if(editImage){
  const r=records[Number(editImage.dataset.editImage)];if(!r)return;
  try{
   const source=r.imageData||(editingOriginal()?await normalizedOriginalImage(r.case_id):null);
   if(!source)throw Error('Este caso não possui imagem. Selecione uma imagem para adicionar.');
   // Cancelar o editor não altera a imagem anteriormente salva.
   const candidate={...r,imageData:source,imageOriginal:r.imageOriginal||source};
   await openImageEditor(candidate,(result,original)=>{
    r.imageOriginal ||= original;r.imageData=result;r.status='draft';
    r.imageUpdatedAt=Date.now();markEdited(r);update();
    status('Imagem de '+r.case_id+' corrigida. Aprove e publique para atualizar o treino.');
   });
  }catch(err){status('Não foi possível abrir o editor. Tente novamente.')}
  return;
}
 if(crop){
  const r=records[Number(crop.dataset.index)];if(!r?.rect||!doc)return status('Reimporte o PDF para ajustar o recorte.');
  const page=await renderPage(r.page);
  const rect={...r.rect},step=Math.max(4,Math.round(rect.w*.065));
  switch(crop.dataset.crop){
   case'up':rect.y-=step;break;case'down':rect.y+=step;break;
   case'left':rect.x-=step;break;case'right':rect.x+=step;break;
   case'zoom-in':rect.x+=step;rect.y+=step;rect.w-=2*step;rect.h-=2*step;break;
   case'zoom-out':rect.x-=step;rect.y-=step;rect.w+=2*step;rect.h+=2*step;break;
  }
  rect.w=Math.max(35,Math.min(page.width,rect.w));
  rect.h=Math.max(35,Math.min(page.height,rect.h));
  rect.x=Math.max(0,Math.min(page.width-rect.w,rect.x));
  rect.y=Math.max(0,Math.min(page.height-rect.h,rect.y));
  r.rect=rect;r.imageData=cropDiagram(page,rect);r.status='draft';markEdited(r);
  page.canvas.width=0;page.canvas.height=0;pageImageCache.clear();
  update();status('Recorte de '+r.case_id+' ajustado. Confira a imagem e aprove novamente.');
  return;
 }
 if(approve){const r=records[Number(approve.dataset.approve)];if(!r)return;
  if(!r.algorithm?.trim())return status('Informe o algoritmo desse caso antes de aprová-lo.');
  r.status='approved';markEdited(r);update();status('Caso '+r.case_id+' aprovado para publicação.');return
 }
 if(a){
  const r=records[Number(a.dataset.rotate)];
  if(r){
   try{
    const source=r.imageData||(editingOriginal()?await normalizedOriginalImage(r.case_id):null);
    if(!source)throw Error('Imagem não cadastrada. Escolha uma imagem.');
    const direction=Number(a.dataset.direction)===-1?-1:1;
    const rotated=await cropRotated(source,direction);
    r.imageOriginal ||=source;r.imageData=rotated;
    r.rotation=((r.rotation||0)+direction+4)%4;
    markEdited(r);if(r.status==='approved')r.status='draft';
    update();status('Imagem girada '+(direction===1?'no sentido horário':'no sentido anti-horário')+'. Aprove novamente e publique.');
   }catch(err){status('Rotação não aplicada. Tente novamente.')}
  }
}
 if(b){
 const r=records[Number(b.dataset.download)];
 if(r){
  const source=r.imageData||(editingOriginal()?originalImagePath(r.case_id):'');
  if(source){const link=document.createElement('a');link.href=source;link.download=r.case_id+(r.imageData?'.webp':'.png');link.click()}
 }
}
});
$('import-create-library').addEventListener('click',async()=>{
 try{guard();const title=$('import-new-library').value.trim();if(title.length<2)throw Error('Informe o nome da biblioteca.');
 const l=await createLibrary(title);libraryOptions();$('import-library').value=l.id;localStorage.setItem(LAST_LIBRARY,l.id);await loadExistingLibrary();renderDefaults();status('Biblioteca '+title+' criada. Adicione casos por PDF ou selecione outra biblioteca existente.')}catch(e){status('Não foi possível criar a biblioteca. Confira o nome e tente novamente.')}
});
async function loadExistingLibrary(){
 if(libraryLoading)return;libraryLoading=true;for(const id of ['hub-cases','hub-pdf'])$(id).inert=true;openCaseId=null;status('Carregando casos…');$('importer-workspace').setAttribute('aria-busy','true');
 try{return await fetchExistingLibrary()}finally{libraryLoading=false;for(const id of ['hub-cases','hub-pdf'])$(id).inert=false;$('importer-workspace').setAttribute('aria-busy','false');switchHub(hubTab)}
}
async function fetchExistingLibrary(){
 const id=$('import-library').value;
 if(!id){
  existingRecords=[];records=[];clearLocalEdits();editedCaseIds.clear();loadedLibraryId='';
  renderLibraryCards();update();return;
 }
 if(id===ORIGINAL){
  try{
   await loadOriginalBase();
   const info=originalBaseInfo();
   if(info.state!=='active')throw Error(info.error||'A Base Original não está disponível.');
   existingRecords=['f2l','pll'].flatMap(originalEditorCases).map(r=>({
    case_id:r.case_id,algorithm:r.algorithm,setup:r.setup,orientation:r.orientation||'',
    image_data:r.imageData||null,image_original:r.imageOriginal||null,
    status:r.status,source_page:r.sourcePage||null,
    hasDraft:r.hasDraft,hasPublished:r.hasPublished,originalEdited:r.originalEdited
   }));
   loadedLibraryId=ORIGINAL;clearLocalEdits();editedCaseIds.clear();
   if(stage==='oll'){stage='f2l';$('import-stage').value='f2l';}
   $('import-rename-title').value='';
   $('import-rename-library').disabled=true;$('import-delete-library').disabled=true;
   resetCaseFilters();showExistingStage();renderLibraryCards();
   status('Base Original carregada ('+existingRecords.length+' casos de F2L e PLL). '+(info.editable?
    'Escolha um caso para editar ou restaurar.':'Edição indisponível.'));
  }catch(e){$('import-library').value=loadedLibraryId||'';renderLibraryCards();status('Não foi possível abrir a Base Original. Tente novamente.');}
  return;
 }
 try{
  const query='select=case_id,algorithm,setup,orientation,image_data,image_original,status,source_page&library_id=eq.'+encodeURIComponent(id)+'&limit=150';
  const fallback='select=case_id,algorithm,setup,orientation,image_data,status,source_page&library_id=eq.'+encodeURIComponent(id)+'&limit=150';
  const fetchRows=async(table)=>{try{return await cloudTable(table,{query})}catch(e){
   if(!/image_original|schema cache|does not exist|PGRST204/i.test(e.message))throw e;
   return cloudTable(table,{query:fallback});
  }};
  let draftLoadError='';
  const [drafts,published]=await Promise.all([
   fetchRows('cfop_library_case_drafts').catch(e=>{draftLoadError=e.message;return []}),
   fetchRows('cfop_library_cases')
  ]);
  const byId=new Map((published||[]).map(r=>[r.case_id,r]));
  for(const d of drafts||[]){const previous=byId.get(d.case_id);if(!previous||d.status==='approved'||d.status==='draft')byId.set(d.case_id,{...previous,...d,image_data:d.image_data||previous?.image_data,image_original:d.image_original||previous?.image_original});}
  existingRecords=[...byId.values()];
  const currentLibrary=libraryList().find(l=>l.id===id);
  if(currentLibrary)$('import-rename-title').value=currentLibrary.title;
  $('import-rename-library').disabled=false;$('import-delete-library').disabled=false;
  clearLocalEdits();editedCaseIds.clear();loadedLibraryId=id;
  resetCaseFilters();showExistingStage();
  if(!records.length&&existingRecords.length&&!context.get('stage')){
   const first=existingRecords.map(r=>CASE_BY_ID.get(r.case_id)?.stage).find(Boolean);
   if(first){stage=first;$('import-stage').value=stage;showExistingStage();}
  }
  renderLibraryCards();
  status((existingRecords.length?'Biblioteca carregada: '+existingRecords.length+' casos. Edite e salve aqui mesmo.':'Biblioteca vazia. Você pode importar um PDF para adicionar casos.')+(draftLoadError?' Não foi possível carregar os rascunhos.':''));
 }catch(e){
  $('import-library').value=loadedLibraryId||'';
  renderLibraryCards();status('Erro ao carregar casos. Tente novamente.');
 }
}
function showExistingStage(){
 if(unsavedStages.has(stage)){records=unsavedStages.get(stage).map(r=>({...r}));update();return;}
 records=existingRecords.filter(r=>CASE_BY_ID.get(r.case_id)?.stage===stage).map(r=>({
 case_id:r.case_id,algorithm:r.algorithm,setup:r.setup,orientation:r.orientation,imageData:r.image_data||r.image_original||null,imageOriginal:r.image_original||r.image_data||null,
 status:r.status,sourcePage:r.source_page,page:r.source_page,confidence:'manual',alternatives:[],
 hasDraft:!!r.hasDraft,hasPublished:!!r.hasPublished,originalEdited:!!r.originalEdited}));
 update();
}
$('import-reload')?.addEventListener('click',async()=>{
 if(editedCaseIds.size&&!confirm('Descartar alterações locais não publicadas e recarregar o banco?'))return;
 await loadExistingLibrary();
});
async function selectLibrary(id,scroll=false){
 if(libraryLoading||busy)return;
 if(loadedLibraryId&&id!==loadedLibraryId&&editedCaseIds.size&&
  !confirm('Você tem alterações em andamento. Trocar de biblioteca descartará alterações locais não salvas. Continuar?')){
  $('import-library').value=loadedLibraryId;return;
 }
 $('import-library').value=id;
 if(id)localStorage.setItem(LAST_LIBRARY,id);
 const library=libraryList().find(l=>l.id===id);
 if(library)$('import-rename-title').value=library.title;
 if(id===ORIGINAL)$('import-rename-title').value='';
 $('import-rename-library').disabled=id===ORIGINAL;
 $('import-delete-library').disabled=id===ORIGINAL;
 await loadExistingLibrary();
 if(scroll)switchHub('cases');
}
$('import-library').addEventListener('change',async()=>{
 await selectLibrary($('import-library').value);
});
$('import-case-search').addEventListener('input',update);
$('import-case-filter').addEventListener('change',update);
$('import-library-cards').addEventListener('click',async event=>{
 const btn=event.target.closest('button[data-open-library]');if(!btn)return;
 await selectLibrary(btn.dataset.openLibrary,true);
});
$('import-default-cards').addEventListener('click',async event=>{
 const btn=event.target.closest('button[data-save-default]');if(!btn)return;
 const s=btn.dataset.saveDefault;
 if(!['f2l','oll','pll'].includes(s)||defaultSaving.has(s))return;
 const value=$('hub-default-'+s)?.value;if(!value)return;
 defaultSaving.add(s);defaultMessages[s]='';renderDefaults();
 try{
  await setDefaultLibrary(s,value);
  await loadLibraries();
  defaultMessages[s]='Salvo e confirmado no banco.';
  renderLibraryCards();
 }catch(e){defaultMessages[s]='Não foi possível salvar. Tente novamente.';}
 finally{defaultSaving.delete(s);renderDefaults();}
});
$('import-rename-library').addEventListener('click',async()=>{try{
 guard();const id=$('import-library').value;if(!id)throw Error('Selecione uma biblioteca.');
 const title=$('import-rename-title').value.trim();if(title.length<2)throw Error('Digite um nome com pelo menos 2 caracteres.');
 await renameLibrary(id,title,'');
 libraryOptions();$('import-library').value=id;renderLibraryCards();renderDefaults();
 status('Nome da biblioteca atualizado.');
}catch(e){status('Não foi possível renomear. Tente novamente.')}});
$('import-delete-library').addEventListener('click',async()=>{
 try{
  guard();const id=$('import-library').value,lib=libraryList().find(l=>l.id===id);
  if(!lib)throw Error('Selecione a biblioteca que deseja excluir.');
  if(!confirm('Excluir permanentemente a biblioteca "'+lib.title+'", incluindo os casos? Esta operação não pode ser desfeita.'))return;
  if(prompt('Digite o nome exato da biblioteca para confirmar:')!==lib.title){status('Exclusão cancelada: o nome não corresponde.');return}
  await deleteLibrary(id);
  existingRecords=[];records=[];clearLocalEdits();editedCaseIds.clear();loadedLibraryId='';
  localStorage.removeItem(LAST_LIBRARY);
  await loadLibraries();libraryOptions();$('import-library').value='';$('import-rename-title').value='';
  renderLibraryCards();renderDefaults();update();
  status('Biblioteca excluída. Os demais dados foram preservados.');
 }catch(e){status('Não foi possível excluir. Tente novamente.')}
});
$('admin-pdf-stage').addEventListener('change',()=>{$('import-stage').value=$('admin-pdf-stage').value;$('import-stage').dispatchEvent(new Event('change'))});
$('import-stage').addEventListener('change',()=>{if(busy||libraryLoading){$('import-stage').value=stage;$('admin-pdf-stage').value=stage;return}rememberStage();stage=$('import-stage').value;resetCaseFilters();showExistingStage();$('admin-pdf-stage').value=stage;status('Etapa alterada.')});
$('import-new-library').addEventListener('input',()=>{
 const anyApproved=allCaseRecords().some(r=>r.status==='approved');
 $('import-publish').disabled=busy||!anyApproved||notYetApproved().length>0||(!$('import-library').value&&$('import-new-library').value.trim().length<2);
});
$('import-global-apply').addEventListener('click',async()=>{
 try{guard();if(busy)return;const x=Number($('import-global-x').value),y=Number($('import-global-y').value),zoom=Number($('import-global-zoom').value)/100;
  if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(zoom)||Math.abs(x)>45||Math.abs(y)>45||zoom<.5||zoom>2.5)throw Error('Valores de alinhamento inválidos.');
  const all=$('import-global-all').checked;
  let targets=records.filter(r=>r.imageData);
  if(all){
   const library=$('import-library').value;
   if(!library)throw Error('Selecione uma biblioteca existente para ajustar todas as etapas.');
   if(originalUnavailable())throw Error(originalBaseInfo().editError);
   const combined=new Map(existingRecords.map(r=>[r.case_id,{
     case_id:r.case_id,algorithm:r.algorithm,setup:r.setup,orientation:r.orientation,
     imageData:r.image_data,imageOriginal:r.image_original||null,status:r.status,
     sourcePage:r.source_page,confidence:'manual',hasDraft:r.hasDraft,hasPublished:r.hasPublished}]));
   for(const r of stagedRecords())combined.set(r.case_id,r);
   targets=[...combined.values()];
  }
  if(!targets.some(r=>r.imageData))throw Error('Não há imagens disponíveis.');
  if(!confirm('Aplicar o ajuste às imagens de '+(all?'toda a biblioteca':'etapa '+stage.toUpperCase())+'? '+(all?'As mudanças de todas as etapas serão salvas como rascunhos. ':'')+'Os casos alterados precisarão de nova aprovação.'))return;
  busy=true;$('import-global-apply').disabled=true;
  const changed=await bulkAdjustImages(targets,{x,y,zoom},(done,total)=>status('Ajustando imagens: '+done+'/'+total));
  targets.filter(r=>r.imageUpdatedAt).forEach(markEdited);
  if(all){
   const changedRecords=targets.filter(r=>r.imageUpdatedAt);
   if(editingOriginal()){
    await saveOriginalDraftsBatch(changedRecords,(done,total)=>status('Salvando ajustes da Original: '+done+'/'+total));
    changedRecords.forEach(r=>{r.hasDraft=true;r.originalEdited=true});
   }else{
    await saveLibraryCasesBatch($('import-library').value,targets,(done,total)=>status('Salvando rascunhos: '+done+'/'+total));
   }
   existingRecords=targets.map(r=>({
     case_id:r.case_id,algorithm:r.algorithm,setup:r.setup,orientation:r.orientation,
     image_data:r.imageData,image_original:r.imageOriginal,status:r.status,source_page:r.sourcePage,
     hasDraft:r.hasDraft,hasPublished:r.hasPublished,originalEdited:r.originalEdited
   }));
   clearLocalEdits();showExistingStage();
  }else update();
  status(changed+' imagens ajustadas. Revise, aprove e publique para atualizar os casos.');
 }catch(err){status('Ajuste geral não aplicado. Tente novamente.')}finally{busy=false;$('import-global-apply').disabled=false}
});
$('import-approve-all').addEventListener('click',()=>{
 if(originalUnavailable())return status('Edição temporariamente indisponível.');
 records.forEach(r=>{if(r.algorithm.trim()&&r.status!=='approved'){r.status='approved';markEdited(r)}});update();
 status('Casos com algoritmo marcados como aprovados. Confira individualmente a identidade e o recorte antes de salvar.');
});
async function verifyPublishedEdits(libraryId,approved){
 const changed=approved.filter(r=>editedCaseIds.has(r.case_id));
 const targets=changed.length?changed:approved.slice(0,1);
 for(let start=0;start<targets.length;start+=12){
  const batch=targets.slice(start,start+12);
  const ids=batch.map(r=>r.case_id);
  if(ids.some(id=>!/^[A-Za-z0-9-]+$/.test(id)))throw Error('Identificação de caso inválida na verificação.');
  const query='select=case_id,algorithm,setup,orientation,image_data,status&library_id=eq.'+encodeURIComponent(libraryId)+'&case_id=in.('+ids.join(',')+')&limit=150';
  const visible=await cloudTable('cfop_library_cases',{query});
  const rows=new Map((visible||[]).map(r=>[r.case_id,r]));
  for(const caseRecord of batch){
   const row=rows.get(caseRecord.case_id);
   if(!row||row.status!=='approved'||row.image_data!==(caseRecord.imageData||null)||String(row.algorithm||'')!==String(caseRecord.algorithm||'')||String(row.setup||'')!==String(caseRecord.setup||'')||String(row.orientation||'')!==String(caseRecord.orientation||'')){
    throw Error('O banco não confirmou a versão publicada de '+caseRecord.case_id+'. O rascunho foi salvo, mas a imagem pública não foi atualizada.');
   }
  }
 }
}
async function saveAll(){
 guard();
 if(editingOriginal()){
  if(originalUnavailable())throw Error(originalBaseInfo().editError);
  const changed=stagedRecords().filter(r=>editedCaseIds.has(r.case_id));
  if(!changed.length)return ORIGINAL;
  if(changed.some(r=>!String(r.algorithm||'').trim()))throw Error('Os casos editados precisam ter algoritmo.');
  busy=true;$('import-save').disabled=true;$('import-publish').disabled=true;
  try{
   await standardizeImages(changed);
   await saveOriginalDraftsBatch(changed,(done,total)=>status('Salvando edições originais: '+done+'/'+total));
   const mapped=new Map(existingRecords.map(r=>[r.case_id,r]));
   for(const r of changed){
    r.hasDraft=true;r.originalEdited=true;
    mapped.set(r.case_id,{case_id:r.case_id,algorithm:r.algorithm,setup:r.setup,
     orientation:r.orientation,image_data:r.imageData,image_original:r.imageOriginal,
     status:r.status,source_page:r.sourcePage,hasDraft:true,
     hasPublished:!!r.hasPublished,originalEdited:true});
   }
   existingRecords=[...mapped.values()];clearLocalEdits();
  }finally{busy=false;$('import-save').disabled=false;update();}
  return ORIGINAL;
 }
 const pending=stagedRecords();if(!pending.length){if($('import-library').value&&existingRecords.length)return $('import-library').value;throw Error('Nenhum caso para salvar.');}
 if(pending.some(r=>r.status==='approved'&&!String(r.algorithm||'').trim()))throw Error('Preencha o algoritmo de cada caso aprovado.');
 let libraryId=$('import-library').value;
 if(!libraryId){
  const title=$('import-new-library').value.trim();
  if(title.length<2)throw Error('Escolha uma biblioteca ou informe um nome para criar uma nova.');
  const newLibrary=await createLibrary(title);
  libraryOptions();libraryId=newLibrary.id;$('import-library').value=libraryId;
  localStorage.setItem(LAST_LIBRARY,libraryId);
  status('Biblioteca '+title+' criada. Salvando revisão…');
 }

 busy=true;$('import-save').disabled=true;$('import-publish').disabled=true;
 try{
  await standardizeImages(pending);
  await saveLibraryCasesBatch(libraryId,pending,(done,total)=>status('Salvando '+done+'/'+total+' casos…'));
  const combined=new Map(existingRecords.map(r=>[r.case_id,r]));
  for(const r of pending)combined.set(r.case_id,{
   case_id:r.case_id,algorithm:r.algorithm,setup:r.setup,orientation:r.orientation,
   image_data:r.imageData,image_original:r.imageOriginal||null,status:r.status,source_page:r.sourcePage
  });
  existingRecords=[...combined.values()];clearLocalEdits();
 } finally{busy=false;$('import-save').disabled=false;update()}
 return libraryId;
}
$('import-save').addEventListener('click',async()=>{try{await saveAll();status('Alterações salvas como rascunhos. Para atualizar a biblioteca pública, aprove os casos e publique.')}catch(e){status('Erro ao salvar. Tente novamente.')}});
$('import-publish').addEventListener('click',async()=>{
 try{
  guard();if(notYetApproved().length)throw Error('Aprove antes os casos editados: '+notYetApproved().join(', '));
  const approved=allCaseRecords().filter(r=>r.status==='approved'&&(!editingOriginal()||editedCaseIds.has(r.case_id)||r.hasDraft));
  if(!approved.length)throw Error('Aprove ao menos um caso antes de publicar.');
  const target=editingOriginal()?'Base Original':libraryList().find(l=>l.id===$('import-library').value)?.title||$('import-new-library').value.trim();
  if(!confirm('Publicar os casos aprovados em "'+target+'"? Os alunos poderão escolher esta biblioteca após sincronizar.'))return;
  const id=await saveAll();
  let count;
  if(id===ORIGINAL){
   count=await publishOriginalOverrides(approved.map(r=>r.case_id));
   const verified=await verifyOriginalCases(approved.map(r=>r.case_id));
   const byId=new Map(verified.map(r=>[r.id,r]));
   for(const row of approved){
    const final=byId.get(row.case_id);
    if(!final||String(final.algorithm||'')!==String(row.algorithm||'')||
     String(final.setup||'')!==String(row.setup||'')||
     String(final.orientation||'')!==String(row.orientation||'')||
     (final.imageData||null)!==(row.imageData||null))
      throw Error('O banco não confirmou a publicação da edição original '+row.case_id);
   }
  }else{
   count=await publishApprovedLibrary(id);
   await verifyPublishedEdits(id,approved);
  }
  editedCaseIds.clear();libraryOptions();$('import-library').value=id;renderLibraryCards();renderDefaults();update();
  await loadExistingLibrary();
  status('Publicação confirmada para '+count+' caso'+(count===1?'':'s')+' aprovado'+(count===1?'':'s')+'. ');
 }catch(e){status('Erro ao publicar. Tente novamente.')}
});
$('import-download').addEventListener('click',()=>{if(!records.length)return status('Nenhum caso.');saveBlob('biblioteca-'+stage+'-revisao.json',JSON.stringify({format:'cfop-library-review-v2',stage,items:records},null,2))});
$('import-clear').addEventListener('click',()=>{records=[];unsavedStages.delete(stage);update();status('Revisão local limpa nesta etapa. Os dados salvos permanecem.')});
(async()=>{try{
 await acceptAuthRedirect();await initializeCloud();
 if(!isConfigured()||!owner()){$('importer-access').textContent='Acesso exclusivo do administrador fundador. Entre na conta autorizada no Studio.';return}
 $('importer-access').hidden=true;$('importer-workspace').hidden=false;status('Carregando bibliotecas…');$('importer-workspace').setAttribute('aria-busy','true');
 await loadLibraries();libraryOptions();renderDefaults();$('importer-workspace').setAttribute('aria-busy','false');switchHub('libraries');
 if(['f2l','oll','pll'].includes(context.get('stage'))){stage=context.get('stage');$('import-stage').value=stage}
 if($('import-library').value){
  localStorage.setItem(LAST_LIBRARY,$('import-library').value);
  const library=libraryList().find(l=>l.id===$('import-library').value);
  if(library)$('import-rename-title').value=library.title;
  await loadExistingLibrary();
 }
 update();status(existingRecords.length?'Biblioteca pronta para edição. Escolha a etapa e abra o editor do caso.':'Escolha uma biblioteca existente ou crie uma nova; o PDF só é necessário para adicionar casos.');
 if(['#hub-defaults','#hub-libraries','#hub-cases','#hub-pdf'].includes(location.hash)){
  switchHub(location.hash.slice(5));
 }
 }catch(e){console.warn(e);$('importer-workspace').setAttribute('aria-busy','false');$('importer-access').hidden=false;$('importer-access').textContent='Não foi possível carregar a administração. Tente atualizar a página.'}
})();
