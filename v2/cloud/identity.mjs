import {cloudTable,isAuthenticated,cloudUser,isAdmin} from './cloud.mjs?v=20261031-58';

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let profile={userId:null,nickname:'Cubista Anônimo',avatar:null,ready:false,nameLocked:false,avatarBlocked:false,quota:null,error:''};
let lastMessage='';
const cachedIdentity=id=>{try{return JSON.parse(localStorage.getItem('cpof-identity-'+id)||'null')}catch{return null}};
const cacheIdentity=id=>{try{localStorage.setItem('cpof-identity-'+id,JSON.stringify({
 nickname:profile.nickname,avatar:profile.avatar,nameLocked:profile.nameLocked,avatarBlocked:profile.avatarBlocked,quota:profile.quota
}))}catch{}};
export const identityState=()=>{
 const id=isAuthenticated()?cloudUser()?.id:null;
 if(!id)return {userId:null,nickname:'Cubista Anônimo',avatar:null,ready:true,nameLocked:true,avatarBlocked:true,quota:null,error:''};
 if(profile.userId===id)return {...profile};
 const old=cachedIdentity(id);
 return {userId:id,nickname:old?.nickname||'',avatar:old?.avatar||null,ready:false,nameLocked:!!old?.nameLocked,avatarBlocked:!!old?.avatarBlocked,quota:old?.quota||null,error:''};
};
let identityFlight=null;
export const identityMessage=()=>lastMessage;
function announce(){if(typeof document!=='undefined')document.dispatchEvent(new Event('cpof:identity-changed'))}
export async function loadIdentity(){
 if(!isAuthenticated()){profile=identityState();announce();return profile}
 const user=cloudUser();if(!user?.id)return profile;
 const id=user.id;
 if(identityFlight?.id===id)return identityFlight.promise;
 profile=identityState();
 const promise=fetchIdentity(id);identityFlight={id,promise};
 try{return await promise}finally{if(identityFlight?.promise===promise)identityFlight=null}
}
async function fetchIdentity(id){
 try{
  const [profiles,restrictions,limits]=await Promise.all([
   cloudTable('cfop_profiles',{query:'select=user_id,nickname,avatar_data&user_id=eq.'+encodeURIComponent(id)+'&limit=1'}),
   cloudTable('cfop_user_admin_state',{query:'select=name_locked,avatar_blocked&user_id=eq.'+encodeURIComponent(id)+'&limit=1'}).catch(()=>[]),
   cloudTable('rpc/cfop_identity_limits',{method:'POST',body:{}}).catch(()=>[])
  ]);
  if(cloudUser()?.id!==id)return identityState();
  const item=profiles?.[0]||{},flags=restrictions?.[0]||{};
  profile={
   userId:id,
   nickname:item.nickname||'',
   avatar:typeof item.avatar_data==='string'&&item.avatar_data.startsWith('data:image/webp;base64,')?item.avatar_data:null,
   ready:true,nameLocked:!!flags.name_locked,avatarBlocked:!!flags.avatar_blocked,quota:limits?.[0]||null,error:''
  };
  lastMessage='';cacheIdentity(id);
 }catch(e){
  if(cloudUser()?.id!==id)return identityState();
  const old=cachedIdentity(id);
  profile={userId:id,nickname:old?.nickname||'',avatar:old?.avatar||null,ready:false,
   nameLocked:!!old?.nameLocked,avatarBlocked:!!old?.avatarBlocked,quota:old?.quota||null,
   error:'Não foi possível atualizar o perfil agora.'};
  lastMessage='Não foi possível verificar o perfil agora.';
 }
 announce();return profile;
}
export async function saveIdentity({name=null,avatar=undefined}={}){
 if(!isAuthenticated())throw Error('Entre na sua conta para salvar seu perfil.');
 const requested=name===null?null:String(name).trim().replace(/\s+/g,' ');
 if(requested!==null&&!/^[\p{L}\p{N}][\p{L}\p{N} ._-]{2,35}$/u.test(requested))
  throw Error('Escolha um nome com 3 a 36 caracteres, letras, números, espaço, ponto, hífen ou _.');
 if(requested!==null&&['cubista anônimo','cubista anonimo'].includes(requested.toLocaleLowerCase('pt-BR')))
  throw Error('Cubista Anônimo é reservado para visitantes sem conta.');
 if(avatar!==undefined&&avatar!==null&&(!avatar.startsWith('data:image/webp;base64,')||avatar.length>80000))
  throw Error('Não foi possível preparar esta foto. Escolha outra imagem.');
 const uid=cloudUser()?.id;
 const results=await cloudTable('rpc/cfop_set_identity',{method:'POST',body:{
  p_new_name:requested,p_set_avatar:avatar!==undefined,p_avatar_data:avatar??null
 }});
 if(!Array.isArray(results)||!results[0]?.nickname)throw Error('Não foi possível confirmar a alteração do perfil.');
 if(cloudUser()?.id!==uid)throw Error('A conta mudou durante o salvamento.');
 if(identityFlight?.id===uid)await identityFlight.promise;
 if(cloudUser()?.id!==uid)throw Error('A conta mudou durante o salvamento.');
 await loadIdentity();
 lastMessage='Perfil atualizado e confirmado na sua conta.';
 announce();return profile;
}
function whenNext(value){
 if(!value)return '';
 const date=new Date(value);
 return Number.isNaN(date.getTime())?'':' Próxima alteração: '+date.toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
}
export function identityPanel(){
 const id=identityState(),authenticated=isAuthenticated();
 const av=id.avatar?'<img class="identity-current-photo" src="'+id.avatar+'" alt="Sua foto atual">':
  '<span class="identity-avatar-initial">'+esc((id.nickname||'C')[0].toUpperCase())+'</span>';
 const first=!id.nickname||/^Cubista-[0-9a-f]{12}$/i.test(id.nickname);
 const quota=id.quota||null;
 const privileged=isAdmin();
 const nameRemaining=privileged?Infinity:quota?Number(quota.name_remaining):null;
 const photoRemaining=privileged?Infinity:quota?Number(quota.photo_remaining):null;
 const nameWaiting=quota?.name_next_at?new Date(quota.name_next_at)>new Date():false;
 const photoWaiting=quota?.photo_next_at?new Date(quota.photo_next_at)>new Date():false;
 const cantRename=!privileged&&(id.nameLocked||nameRemaining===0||nameWaiting);
 const cantPhoto=!privileged&&(id.avatarBlocked||photoRemaining===0||photoWaiting);
 return '<section class="card identity-editor"><div class="identity-editor-heading"><div class="identity-photo-frame">'+av+'</div><div><h2>'+
  (authenticated?'Seu nome e foto':'Cubista Anônimo')+'</h2><p class="muted">'+
  (authenticated?'Personalize como você aparece na Academia CFOP.':
   'Você pode treinar sem login. Seus registros ficam somente neste navegador e podem desaparecer ao limpar os dados ou trocar de aparelho.')+
  '</p></div></div>'+
  (authenticated?
   (id.error?'<p role="alert" class="notice">'+esc(id.error)+'</p>':'')+
   (first?'<p class="notice">Escolha um nome para personalizar sua conta. Nenhuma outra conta poderá usar o mesmo apelido.</p>':'')+
   ((nameWaiting||photoWaiting||nameRemaining===0||photoRemaining===0)?'<p class="notice" role="status">'+(nameWaiting?'Você poderá alterar seu nome '+whenNext(quota.name_next_at)+'. ':'')+(photoWaiting?'Você poderá alterar sua foto '+whenNext(quota.photo_next_at)+'. ':'')+(nameRemaining===0&&!nameWaiting?'Limite de alterações de nome atingido hoje. ':'')+(photoRemaining===0&&!photoWaiting?'Limite de alterações de foto atingido hoje.':'')+'</p>':'')+
   '<form id="cfop-identity-form" class="studio-form identity-form">'+
    '<label>Nome de usuário<input class="field" name="nickname" autocomplete="nickname" maxlength="36" minlength="3" required value="'+esc(id.nickname||'')+'" '+(cantRename?'disabled':'')+' placeholder="Escolha seu apelido"></label>'+
    (id.nameLocked&&!privileged?'<p class="muted">A administração bloqueou mudanças no nome.</p>':'')+
    '<div class="identity-actions"><button type="submit" '+(cantRename?'disabled':'')+'>Salvar nome</button>'+
    '<label class="identity-upload-link '+(cantPhoto?'disabled':'')+'">Escolher foto<input type="file" id="cfop-avatar-file" accept="image/*" '+(cantPhoto?'disabled':'')+' hidden></label>'+
    (id.avatar?'<button class="secondary" type="button" data-identity="remove-avatar" '+(cantPhoto?'disabled':'')+'>Remover foto</button>':'')+'</div>'+
    (id.avatarBlocked&&!privileged?'<p class="notice">O envio de fotos foi bloqueado pela administração.</p>':'')+
   '</form>'+
   '<div id="cfop-avatar-crop-host"></div>'+
   '<p id="cfop-identity-status" role="status" class="muted">'+esc(lastMessage)+'</p>'
  :'<a class="identity-signin-hint" href="#account-login">Entre ou crie uma conta para proteger seu histórico e escolher nome e foto.</a>')+
  '</section>';
}
