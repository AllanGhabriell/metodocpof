import {icon} from './admin-icons.js?v=5.11';
/* Editor contextual do caso em treino. Exige autorização no servidor para gravar. */
import {checkAdmin,isAdmin,cloudUser,cloudTable} from '../../v2/cloud/cloud.mjs?v=20261031-58';
import {selectedLibrary,selectedLibraryName,loadLibraryCases,loadOriginalBase,originalEditorCases,originalBaseInfo,saveLibraryCase,publishApprovedLibrary,saveOriginalDraftsBatch,publishOriginalOverrides,verifyOriginalCases,isOriginalOwner} from '../../v2/cloud/libraries.mjs?v=5.15';
import {trainerCaseToCatalog} from '../../v2/data/case-catalog.mjs';
import {openImageEditor} from './importer-editor.js?v=5.11';

const stage=(document.body.dataset.set||'').toLowerCase();
const authorized=()=>isAdmin()&&isOriginalOwner()&&cloudUser()?.email?.toLowerCase()==='coelhodatoca124@gmail.com';
let currentCase=null,finished=false,working=false,dialog=null;
const pencil=document.createElement('button');
pencil.type='button';
pencil.id='trainer-quick-edit';
pencil.className='trainer-quick-edit';
pencil.innerHTML=icon('paint');
pencil.title='Editar este caso (administrador)';
pencil.setAttribute('aria-label','Editar caso atual');
pencil.hidden=true;
const locationInTrainer=document.querySelector('.trainer-toolbar-title')||document.querySelector('.trainer-toolbar');
locationInTrainer?.append(pencil);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const announce=s=>{const el=dialog?.querySelector('[data-edit-status]');if(el)el.textContent=s};
const isSelectedCase=()=>currentCase&&!finished&&selectedLibrary(stage)!=='none';
function updatePencil(){pencil.hidden=!(authorized()&&isSelectedCase())}
document.addEventListener('cpof:trainer-current-case',e=>{
 if(e.detail?.stage!==stage)return;
 currentCase=e.detail.caseId||null;finished=Boolean(e.detail.completed);updatePencil();
});
document.addEventListener('cpof:libraries-changed',updatePencil);
(window.CPOFLibrary?.adminReady||checkAdmin()).then(updatePencil).catch(()=>{pencil.hidden=true});

function imageToWebp(source){
 return new Promise((resolve,reject)=>{
  if(!source)return reject(Error('Nenhuma imagem disponível para edição.'));
  const img=new Image();
  img.onload=()=>{
   const canvas=document.createElement('canvas');canvas.width=512;canvas.height=512;
   const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,512,512);
   const fit=Math.min(512/img.naturalWidth,512/img.naturalHeight);
   ctx.drawImage(img,(512-img.naturalWidth*fit)/2,(512-img.naturalHeight*fit)/2,img.naturalWidth*fit,img.naturalHeight*fit);
   const data=canvas.toDataURL('image/webp',.84);
   if(data.length>650000)return reject(Error('Imagem muito grande; use outra imagem.'));
   resolve(data);
  };
  img.onerror=()=>reject(Error('A imagem não pôde ser carregada.'));
  img.src=source;
 });
}
async function getRecord(library,id,legacy){
 if(library==='original'){
  await loadOriginalBase();
  if(!originalBaseInfo().editable)throw Error(originalBaseInfo().editError||'Edição da base original indisponível.');
  const record=originalEditorCases(stage).find(r=>r.case_id===id);
  if(!record)throw Error('Caso não encontrado na Base Original.');
  return {case_id:id,algorithm:record.algorithm||'',setup:record.setup||'',orientation:record.orientation||'',
   imageData:record.imageData||null,imageOriginal:record.imageOriginal||null,status:record.status||'approved'};
 }
 const query='library_id=eq.'+encodeURIComponent(library)+'&case_id=eq.'+encodeURIComponent(id)+'&limit=1';
 const fields='select=case_id,algorithm,setup,orientation,image_data,image_original,status,source_page&';
 const fallback='select=case_id,algorithm,setup,orientation,image_data,status,source_page&';
 const read=async table=>{
  try{return await cloudTable(table,{query:fields+query})}
  catch(e){
   if(!/image_original|schema cache|does not exist|PGRST204/i.test(e.message))throw e;
   return cloudTable(table,{query:fallback+query});
  }
 };
 const [drafts,publicRows]=await Promise.all([read('cfop_library_case_drafts'),read('cfop_library_cases')]);
 const d=drafts?.[0],p=publicRows?.[0],row=d||p;
 if(!row)throw Error('Caso não cadastrado nesta biblioteca. Abra o gerenciador para adicioná-lo.');
 return {case_id:id,algorithm:row.algorithm||'',setup:row.setup||'',orientation:row.orientation||'',
  imageData:row.image_data||p?.image_data||null,
  imageOriginal:row.image_original||p?.image_original||row.image_data||p?.image_data||null,
  sourcePage:row.source_page||null,status:row.status||'draft'};
}
function closeDialog(){dialog?.remove();dialog=null;}
async function verifyPublished(library,record){
 if(library==='original'){
  const rows=await verifyOriginalCases([record.case_id]);const r=rows.find(x=>x.id===record.case_id);
  if(!r||String(r.algorithm||'')!==record.algorithm||String(r.setup||'')!==record.setup||
   String(r.orientation||'')!==record.orientation||(r.imageData||null)!==(record.imageData||null))
   throw Error('A publicação da Base Original ainda não foi confirmada.');
 }else{
  const query='select=algorithm,setup,orientation,image_data,status&library_id=eq.'+encodeURIComponent(library)+'&case_id=eq.'+encodeURIComponent(record.case_id)+'&limit=1';
  const rows=await cloudTable('cfop_library_cases',{query});
  const r=rows?.[0];
  if(!r||r.status!=='approved'||String(r.algorithm||'')!==record.algorithm||String(r.setup||'')!==record.setup||
    String(r.orientation||'')!==record.orientation||(r.image_data||null)!==(record.imageData||null))
   throw Error('O banco não confirmou a publicação. O rascunho permanece salvo.');
 }
}
async function guardSingleCasePublication(library,targetId){
 // A RPC existente publica todos os rascunhos aprovados da biblioteca.
 // Não permitir que uma edição rápida publique alterações pendentes de outros casos.
 const query='select=case_id,algorithm,setup,orientation,image_data,status&library_id=eq.'+encodeURIComponent(library)+'&status=eq.approved&limit=150';
 const [drafts,published]=await Promise.all([
  cloudTable('cfop_library_case_drafts',{query}),
  cloudTable('cfop_library_cases',{query})
 ]);
 const publicById=new Map((published||[]).map(row=>[row.case_id,row]));
 const changed=(drafts||[]).filter(row=>{
  if(row.case_id===targetId)return false;
  const original=publicById.get(row.case_id);
  return !original||['algorithm','setup','orientation','image_data'].some(field=>String(row[field]||'')!==String(original[field]||''));
 });
 if(changed.length)throw Error('Há '+changed.length+' outra(s) edição(ões) aprovadas aguardando publicação nesta biblioteca. Para não publicar outros casos, conclua essas edições no Gerenciador de Bibliotecas.');
}
async function openCaseEditor(){
 if(working||dialog)return;
 if(!authorized())return;
 const legacy=currentCase,library=selectedLibrary(stage),id=trainerCaseToCatalog(stage,legacy);
 if(!legacy||!id||library==='none')return;
 working=true;pencil.disabled=true;
 try{
  // Conferir as permissões novamente antes de consultar a versão editável.
  await checkAdmin();
  if(!authorized()||selectedLibrary(stage)!==library||currentCase!==legacy)throw Error('Acesso ou caso alterado; tente novamente.');
  const record=await getRecord(library,id,legacy);
  const win=document.createElement('div');dialog=win;win.className='trainer-quick-backdrop';
  win.innerHTML='<section class="trainer-quick-dialog" role="dialog" aria-modal="true" aria-labelledby="trainer-quick-heading">'+
    '<header class="trainer-quick-header"><div><small>ADMINISTRADOR · '+esc(stage.toUpperCase())+'</small><h2 id="trainer-quick-heading">Editar caso '+esc(String(legacy))+'</h2><p>Biblioteca: '+esc(library==='original'?'Base original':selectedLibraryName(stage))+'</p></div><button type="button" data-close aria-label="Fechar">'+icon('close')+'</button></header>'+
    '<div class="trainer-quick-body"><div class="trainer-quick-image"><img data-preview alt="Imagem atual do caso"><button type="button" data-edit-image>'+icon('paint')+' Editar imagem</button>'+
    '<label>Substituir imagem <input data-upload type="file" accept="image/png,image/jpeg,image/webp"></label></div>'+
    '<div class="trainer-quick-fields"><div class="trainer-quick-field"><label for="trainer-algorithm-input">Algoritmo</label><div class="trainer-quick-clipboard-actions"><button type="button" data-clipboard-paste="algorithm" title="Colar texto" aria-label="Colar texto">'+icon('paste')+'</button><button type="button" data-clipboard-copy="algorithm" aria-label="Copiar texto" title="Copiar texto">'+icon('copy')+'</button></div><textarea id="trainer-algorithm-input" data-algorithm rows="3" spellcheck="false" placeholder="Algoritmo de resolução"></textarea></div>'+
    '<div class="trainer-quick-field"><label for="trainer-setup-input">Setup</label><div class="trainer-quick-clipboard-actions"><button type="button" data-clipboard-paste="setup" title="Colar texto" aria-label="Colar texto">'+icon('paste')+'</button><button type="button" data-clipboard-copy="setup" aria-label="Copiar texto" title="Copiar texto">'+icon('copy')+'</button></div><textarea id="trainer-setup-input" data-setup rows="3" spellcheck="false" placeholder="Sequência para montar o caso"></textarea></div>'+
    '<div class="trainer-quick-field"><label for="trainer-orientation-input">Orientação</label><div class="trainer-quick-clipboard-actions"><button type="button" data-clipboard-paste="orientation" title="Colar texto" aria-label="Colar texto">'+icon('paste')+'</button></div><input id="trainer-orientation-input" data-orientation type="text" maxlength="160" placeholder="Ex.: branco embaixo, frente vermelha"></div>'+
    '<p>Rascunhos não alteram a versão pública.</p></div></div>'+
    '<p class="trainer-quick-status" data-edit-status role="status" aria-live="polite"></p>'+
    '<footer class="trainer-quick-footer"><button type="button" data-close>Cancelar</button><button type="button" data-save>Salvar rascunho</button><button type="button" data-publish class="trainer-quick-primary">Salvar e publicar</button></footer></section>';
  document.body.append(win);
  // Não deixe eventos de teclado da edição chegarem aos atalhos de treino.
  win.addEventListener('keydown',event=>{
   if(event.key==='Escape'&&!working){event.stopPropagation();closeDialog();return}
   event.stopPropagation();
  });
  const preview=win.querySelector('[data-preview]'),upload=win.querySelector('[data-upload]');
  win.querySelector('[data-algorithm]').value=record.algorithm;
  win.querySelector('[data-setup]').value=record.setup;
  win.querySelector('[data-orientation]').value=record.orientation;
  win.querySelector('[data-algorithm]').focus();
  // Acesso à área de transferência acontece exclusivamente após clique explícito.
  // O navegador pode negar permissão, inclusive com o conteúdo copiado corretamente.
  const editable={algorithm:win.querySelector('[data-algorithm]'),setup:win.querySelector('[data-setup]'),orientation:win.querySelector('[data-orientation]')};
  win.querySelectorAll('[data-clipboard-paste]').forEach(button=>button.addEventListener('click',async()=>{
   const field=editable[button.dataset.clipboardPaste];
   if(!field||working)return;
   try{
    if(!navigator.clipboard?.readText)throw Error('clipboard-unavailable');
    const value=await navigator.clipboard.readText();
    if(!value){announce('A área de transferência está vazia. Copie primeiro o algoritmo na origem (Ctrl+C) e tente novamente.');field.focus();return}
    field.focus();
    const start=field.selectionStart??field.value.length,end=field.selectionEnd??start;
    field.setRangeText(value,start,end,'end');
    field.dispatchEvent(new Event('input',{bubbles:true}));
    announce('Texto colado no campo de '+button.dataset.clipboardPaste+'. Confira antes de salvar.');
   }catch(err){
    console.warn('Leitura da área de transferência não autorizada:',err?.name||'indisponível');
    field.focus();
    announce('Colagem automática indisponível. Use Ctrl+V no campo.');
   }
  }));
  win.querySelectorAll('[data-clipboard-copy]').forEach(button=>button.addEventListener('click',async()=>{
   const field=editable[button.dataset.clipboardCopy];
   if(!field||working)return;
   if(!field.value){announce('Este campo está vazio.');field.focus();return}
   try{
    if(!navigator.clipboard?.writeText)throw Error('clipboard-unavailable');
    await navigator.clipboard.writeText(field.value);
    announce('Texto copiado para a área de transferência.');
   }catch(err){
    field.focus();field.select();
    announce('O navegador não autorizou copiar automaticamente. O texto foi selecionado; pressione Ctrl+C.');
   }
  }));

  const fallback=document.getElementById('case-image')?.getAttribute('src')||'';
  let imageData=record.imageData,imageOriginal=record.imageOriginal||record.imageData||null;
  const updatePreview=()=>{preview.src=imageData||fallback;preview.hidden=!(imageData||fallback)};
  updatePreview();
  const setBusy=busy=>{working=busy;win.querySelectorAll('button,input,textarea').forEach(el=>el.disabled=busy);pencil.disabled=busy};
  const imgButton=win.querySelector('[data-edit-image]');
  imgButton.addEventListener('click',async()=>{
   if(working)return;
   try{
    const image=imageData||await imageToWebp(fallback);
    const original=imageOriginal||image;
    await openImageEditor({case_id:id,imageData:image,imageOriginal:original},(result,orig)=>{
     imageData=result;imageOriginal=orig;updatePreview();announce('Imagem alterada na prévia. Salve para registrar.');
    });
   }catch(err){console.warn(err);announce('Não foi possível editar a imagem. Confira o arquivo e tente novamente.')}
  });
  upload.addEventListener('change',async()=>{
   const file=upload.files?.[0];if(!file)return;
   try{
    if(!/^image\/(png|jpeg|webp)$/.test(file.type)||file.size>10e6)throw Error('Use PNG, JPEG ou WebP com até 10 MB.');
    const url=URL.createObjectURL(file);
    try{const updated=await imageToWebp(url);imageOriginal=imageOriginal||imageData||updated;imageData=updated;updatePreview();announce('Imagem substituída na prévia. Salve para registrar.')}
    finally{URL.revokeObjectURL(url)}
   }catch(err){announce(err.message)}
  });
  win.querySelectorAll('[data-close]').forEach(button=>button.addEventListener('click',()=>{if(!working)closeDialog()}));
  const save=async publish=>{
   if(working)return;
   if(!authorized()||selectedLibrary(stage)!==library||currentCase!==legacy){announce('Caso ou biblioteca alterados. Feche e abra novamente.');return}
   const algorithm=win.querySelector('[data-algorithm]').value.trim();
   if(!algorithm){announce('Informe o algoritmo antes de salvar.');return}
   const updated={...record,case_id:id,algorithm,setup:win.querySelector('[data-setup]').value.trim(),
     orientation:win.querySelector('[data-orientation]').value.trim(),imageData,imageOriginal,
     status:publish?'approved':'draft'};
   if(publish&&!confirm('Publicar a correção do caso '+String(legacy)+' na biblioteca selecionada? Ela ficará visível aos alunos.'))return;
   setBusy(true);
   try{
    await checkAdmin();
    if(!authorized())throw Error('Permissão administrativa não confirmada.');
    if(library==='original'){
     await saveOriginalDraftsBatch([updated]);
     if(publish)await publishOriginalOverrides([id]);
    }else{
     if(publish)await guardSingleCasePublication(library,id);
     await saveLibraryCase(library,updated);
     if(publish)await publishApprovedLibrary(library);
    }
    if(publish){
     await verifyPublished(library,updated);
     if(library==='original')await loadOriginalBase();
     else await loadLibraryCases(library);
     document.dispatchEvent(new CustomEvent('cpof:case-edited',{detail:{stage,caseId:legacy,library}}));
     closeDialog();
     return;
    }
    announce('Rascunho salvo. A versão pública não foi modificada.');
   }catch(err){console.warn(err);announce('Não foi possível '+(publish?'publicar':'salvar')+'. Confira o caso e tente novamente.')}
   finally{setBusy(false)}
  };
  win.querySelector('[data-save]').addEventListener('click',()=>save(false));
  win.querySelector('[data-publish]').addEventListener('click',()=>save(true));
 }catch(err){console.warn('Editor rápido indisponível:',err);alert('Não foi possível abrir o editor. Tente novamente.')}
 finally{working=false;pencil.disabled=false}
}
pencil.addEventListener('click',openCaseEditor);
