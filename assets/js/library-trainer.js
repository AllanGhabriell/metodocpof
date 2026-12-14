import {loadLibraries,libraryList,selectedLibrary,chooseLibrary,libraryCase,selectedLibraryName,libraryError,selectedVariants,isOriginalOwner,originalBaseInfo,loadOriginalBase,defaultForStage,publicCasesInStage,publicLibraryStatus} from '../../v2/cloud/libraries.mjs?v=5.15';
import {CASE_BY_ID,LIMITS,trainerCaseToCatalog} from '../../v2/data/case-catalog.mjs';
import {checkAdmin,isAdmin,cloudUser} from '../../v2/cloud/cloud.mjs?v=20261031-58';

// Os IDs dos casos não são editáveis; OLL 01–57 usa a ordem da biblioteca,
// que pode diferir da numeração das imagens legadas do treinador.
export {trainerCaseToCatalog};
window.CPOFLibrary={
 ready:null,
 allowed(stage,ids){
  if(selectedLibrary(stage)==='original'&&(isOriginalOwner()&&originalBaseInfo().state==='active'||defaultForStage(stage)==='original'))return ids;
  return ids.filter(id=>{
   const key=trainerCaseToCatalog(stage,id);
   return key&&selectedVariants(stage).some(r=>r.case_id===key&&r.status==='approved');
  });
 },
 get(stage,legacy){
  const id=trainerCaseToCatalog(stage,legacy);
  const original=selectedLibrary(stage)==='original'&&
   (isOriginalOwner()&&originalBaseInfo().state==='active'||defaultForStage(stage)==='original');
  if(original){
   // Sem correção publicada, preservar as imagens e algoritmos legados.
   // Com correção, substituir somente os dados editados e reaproveitar a imagem
   // local quando a edição não informar uma imagem personalizada.
   if(!id)return null;
   const variant=libraryCase(stage,id);
   return variant?.originalEdited?{...variant,originalFallback:true}:null;
  }
  if(!id)return {missing:true,algorithm:'',setup:'',imageData:null,name:'Caso não publicado'};
  const variant=libraryCase(stage,id);
  return variant||{
   id,stage,name:CASE_BY_ID.get(id)?.name||id,
   missing:true,algorithm:'',setup:'',imageData:null
  };
 },
 get name(){return selectedLibraryName('f2l')}
};
function mount(){
 const stage=document.body.dataset.set||'f2l';
 const bar=document.querySelector('.topbar');
 if(!bar||document.getElementById('trainer-library-choice'))return;
 const label=document.createElement('label');
 label.className='trainer-library-choice';
 label.htmlFor='trainer-library-choice';
 const span=document.createElement('span');
 span.textContent='Biblioteca';
 label.append(span);
 const select=document.createElement('select');
 select.id='trainer-library-choice';
 select.setAttribute('aria-label','Biblioteca de algoritmos');
 label.append(select);
 const notice=document.createElement('small');
 notice.className='trainer-library-note';
 notice.setAttribute('role','status');
 label.append(notice);
 bar.insertBefore(label,bar.lastElementChild);
 function update(){
  const id=selectedLibrary(stage);
  select.replaceChildren();
  if((isOriginalOwner()&&originalBaseInfo().state==='active'||defaultForStage(stage)==='original')&&stage!=='oll'){
   const basic=document.createElement('option');basic.value='original';basic.textContent=isOriginalOwner()?'Base original (privada)':'Original · padrão público';select.append(basic);
  }
  const publicState=publicLibraryStatus();
  for(const library of libraryList().filter(l=>l.is_public)){
   const amount=publicCasesInStage(library.id,stage);
   const option=document.createElement('option');
   option.value=library.id;
   option.textContent=library.title+(publicState.lastSync?(amount?' · '+amount+' casos '+stage.toUpperCase():' · sem casos '+stage.toUpperCase()):'');
   // Mostrar outras etapas como opção identificável, mas não permitir treino vazio.
   option.disabled=!!publicState.lastSync&&amount===0&&id!==library.id;
   select.append(option)
  }
  const valid=libraryList().some(l=>l.id===id&&l.is_public)||(id==='original'&&(isOriginalOwner()||defaultForStage(stage)==='original')&&stage!=='oll');
  if(!valid){
   const unavailable=document.createElement('option');unavailable.value='none';unavailable.textContent='Nenhuma biblioteca publicada';select.append(unavailable);
  }
  select.value=valid?id:'none';
  if(id==='original'&&valid){
   notice.textContent=isOriginalOwner()?'Base original':'Base definida pelo administrador';
   return
  }
  if(!valid){
   const err=publicState.error||libraryError()||'';
   notice.textContent=/permission denied|cfop_is_owner|42501/i.test(err)
     ?'Acesso público bloqueado no Supabase. O administrador precisa aplicar a correção de permissões.'
     :err?'Bibliotecas indisponíveis: '+err.replace(/^Falha ao consultar bibliotecas( visíveis a todos)?:?\s*/i,'')
         :'Nenhuma biblioteca publicada nesta etapa.';
   return;
  }
  const amount=selectedVariants(stage).filter(r=>r.status==='approved'&&CASE_BY_ID.get(r.case_id)?.stage===stage).length;
  notice.textContent=amount
   ?amount+'/'+LIMITS[stage]+' casos aprovados'
   :publicState.error?publicState.error:
    publicState.lastSync?'Esta biblioteca ainda não tem casos '+stage.toUpperCase()+' publicados.':'Carregando casos da biblioteca…';
 }
 select.addEventListener('change',async()=>{
  select.disabled=true;
  try{await chooseLibrary(select.value,stage)}
  catch(e){notice.textContent=e.message}
  finally{select.disabled=false;update()}
 });
 document.addEventListener('cpof:libraries-changed',update);
 update();
}
function mountAdminPublishShortcut(){
 if(!isAdmin()||cloudUser()?.email?.toLowerCase()!=='coelhodatoca124@gmail.com')return;
 if(document.getElementById('trainer-admin-publish'))return;
 const bar=document.querySelector('.header-right')||document.querySelector('.topbar');
 if(!bar)return;
 const link=document.createElement('a');
 link.id='trainer-admin-publish';
 link.className='trainer-admin-publish';
 link.textContent='Bibliotecas';
 link.setAttribute('aria-label','Abrir editor de bibliotecas nesta etapa');
 const stage=document.body.dataset.set||'f2l';
 const update=()=>{
  const params=new URLSearchParams({stage});
  if(selectedLibrary(stage)!=='none')params.set('library',selectedLibrary(stage));
  link.href='importer.html?'+params.toString();
 };
 update();
 document.addEventListener('cpof:libraries-changed',update);
 bar.prepend(link);
}
// Inicia antes da montagem da interface para impedir o primeiro frame com
// PNG original em uma biblioteca personalizada ou não publicada.
// Uma única leitura da etapa aberta. Somente a conta que pode usar a
// base privada precisa aguardar a autorização; o banco continua validando RLS.
const founderCandidate=cloudUser()?.email?.toLowerCase()==='coelhodatoca124@gmail.com';
const adminReady=checkAdmin().catch(err=>{
 console.warn('Permissões da biblioteca indisponíveis:',err);
});
window.CPOFLibrary.adminReady=adminReady;
window.CPOFLibrary.ready=loadLibraries({
 stage:document.body.dataset.set,
 permissionsReady:founderCandidate?adminReady:null
}).catch(err=>{
 console.warn('Sincronização da biblioteca indisponível:',err);
 return [];
});
document.addEventListener('DOMContentLoaded',()=>{
 mount();
 Promise.all([adminReady,window.CPOFLibrary.ready]).then(mountAdminPublishShortcut).catch(()=>{});
});
