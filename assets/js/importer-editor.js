import {icon} from './admin-icons.js?v=5.11';
/* Academia CPOF — editor visual administrativo. Imagens 1:1 WebP; sem alterar algoritmos. */
const SIZE=512,QUALITY=.84,LIMIT=650000;
const $=id=>document.getElementById(id);
const load=data=>new Promise((resolve,reject)=>{if(!/^data:image\/(png|webp|jpeg);base64,/.test(data||''))return reject(Error('Imagem não cadastrada.'));const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(Error('Não foi possível abrir a imagem.'));img.src=data});
const canvas=()=>{const c=document.createElement('canvas');c.width=SIZE;c.height=SIZE;return c};
const exportImage=c=>{const v=c.toDataURL('image/webp',QUALITY);if(v.length>LIMIT)throw Error('Imagem excedeu o limite de armazenamento. Reduza a área editada.');return v};
function paintBase(c,img,{x=0,y=0,zoom=1,rotation=0}={}){
 const ctx=c.getContext('2d',{willReadFrequently:true});ctx.clearRect(0,0,SIZE,SIZE);ctx.fillStyle='#ffffff';ctx.fillRect(0,0,SIZE,SIZE);
 const fit=Math.min(SIZE/img.width,SIZE/img.height)*zoom;
 ctx.save();ctx.translate(SIZE/2+x*SIZE/100,SIZE/2+y*SIZE/100);ctx.rotate(rotation*Math.PI/180);ctx.scale(fit,fit);ctx.drawImage(img,-img.width/2,-img.height/2);ctx.restore();
}
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export async function bulkAdjustImages(records,settings,onProgress=()=>{}){
 const changed=[];for(let i=0;i<records.length;i++){
  const r=records[i];if(!r.imageData)continue;
  const img=await load(r.imageData),c=canvas();paintBase(c,img,settings);
  const updated=exportImage(c);changed.push({r,updated});onProgress(i+1,records.length);
 }
 // Atomic local commit: invalid images do not leave a half-adjusted library.
 for(const {r,updated} of changed){r.imageOriginal ||= r.imageData;r.imageData=updated;r.status='draft';r.imageUpdatedAt=Date.now()}
 return changed.length
}
export async function standardizeImages(records){
 let normalized=0;
 for(const record of records){
  if(!record.imageData)continue;
  const img=await load(record.imageData);
  if(img.naturalWidth===SIZE&&img.naturalHeight===SIZE&&record.imageData.startsWith('data:image/webp;'))continue;
  const target=canvas();paintBase(target,img);
  record.imageOriginal ||= record.imageData;
  record.imageData=exportImage(target);normalized++;
 }
 return normalized
}


// Flood-fill only the connected region, respecting a configurable color distance.
export function floodRegion(image,x,y,color,tolerance=24){
 const {width:w,height:h,data:d}=image; x=Math.max(0,Math.min(w-1,Math.floor(x)));y=Math.max(0,Math.min(h-1,Math.floor(y)));
 const start=y*w+x,base=[...d.slice(start*4,start*4+4)],seen=new Uint8Array(w*h),queue=new Int32Array(w*h);let read=0,write=1;queue[0]=start;seen[start]=1;
 const match=i=>Math.max(...base.map((v,k)=>Math.abs(v-d[i*4+k])))<=tolerance;
 while(read<write){const i=queue[read++];if(!match(i))continue;d.set(color,i*4);for(const n of [i%w?i-1:-1,i%w<w-1?i+1:-1,i-w,i+w])if(n>=0&&n<w*h&&!seen[n]){seen[n]=1;queue[write++]=n}}
 return image;
}
export function openImageEditor(record,onSave){
 if(!record?.imageData)return Promise.reject(Error('Este caso ainda não tem imagem.'));
 if(document.getElementById('cpof-image-editor-modal'))return Promise.resolve();
 const host=document.createElement('div');host.id='cpof-image-editor-modal';host.className='cpof-editor-backdrop admin-workspace-modal';
 const toolList=[['move','Mover'],['paint','Pincel corretivo'],['erase','Borracha'],['picker','Conta-gotas'],['fill','Preenchimento'],['crop','Recortar'],['zoom','Zoom'],['rotate','Rotação'],['adjust','Brilho e contraste']];
 const button=(id,label,glyph)=>'<button type="button" data-edit="'+id+'" title="'+label+'" aria-label="'+label+'">'+icon(glyph)+'<span>'+label+'</span></button>';
 const range=(id,label,min,max,val,step=1)=>'<label>'+label+' <output id="cpof-editor-'+id+'-value">'+val+'</output><input id="cpof-editor-'+id+'" type="range" min="'+min+'" max="'+max+'" value="'+val+'" step="'+step+'"></label>';
 host.innerHTML='<section class="cpof-editor-dialog" role="dialog" aria-modal="true" aria-labelledby="cpof-editor-title"><header class="cpof-editor-title"><h2 id="cpof-editor-title">Editar imagem · '+String(record.case_id).replace(/[<>&"]/g,'')+'</h2><div class="admin-history">'+button('undo','Desfazer','undo')+button('redo','Refazer','redo')+button('close','Fechar','close')+'</div></header><div class="admin-image-workspace"><nav class="admin-tool-rail" aria-label="Ferramentas">'+toolList.map(([id,label])=>'<button type="button" data-tool="'+id+'" aria-pressed="false" title="'+label+'" aria-label="'+label+'">'+icon(id)+'<span>'+label+'</span></button>').join('')+'</nav><div class="cpof-editor-art"><canvas id="cpof-editor-canvas" width="512" height="512" aria-label="Imagem em edição"></canvas><button type="button" data-edit="compare" aria-pressed="false">Comparar original</button></div><aside class="cpof-editor-sidebar"><h3 id="cpof-tool-name"></h3><div data-tools="move">'+range('x','Horizontal',-45,45,0)+range('y','Vertical',-45,45,0)+'</div><div data-tools="move zoom">'+range('zoom','Zoom',50,250,100,5)+'</div><div data-tools="paint fill picker"><label>Cor <input id="cpof-editor-color" type="color" value="#ffffff"></label><div class="admin-color-palette">'+['#ffffff','#ffd500','#0051ba','#009b48','#b71234','#ff5800','#808080','#222222'].map(c=>'<button type="button" data-color="'+c+'" style="--swatch:'+c+'" aria-label="Cor '+c+'"></button>').join('')+'</div></div><div data-tools="paint erase">'+range('size','Espessura',1,48,6)+'</div><div data-tools="fill">'+range('tolerance','Tolerância',0,100,24)+'</div><div data-tools="crop"><p>Arraste para selecionar uma área quadrada.</p></div><div data-tools="rotate" class="cpof-editor-buttons">'+button('left','90° esquerda','undo')+button('right','90° direita','redo')+'</div><div data-tools="adjust">'+range('brightness','Brilho',50,150,100)+range('contrast','Contraste',50,150,100)+'</div><details class="admin-editor-more"><summary>Outras ações</summary><button type="button" data-edit="reset">Reiniciar ajuste</button><button type="button" data-edit="original">Restaurar original</button></details></aside></div><footer class="cpof-editor-footer"><span id="cpof-editor-message" role="status">Carregando imagem…</span><button type="button" data-edit="close">Cancelar</button><button type="button" data-edit="save" class="cpof-editor-confirm" disabled>Aplicar ao caso</button></footer></section>';
 document.body.appendChild(host);
 let source=record.imageData,original=record.imageOriginal||source,img=null,originalImg=null,preview=$('cpof-editor-canvas'),ctx=preview.getContext('2d',{willReadFrequently:true});
 let overlay=canvas(),oc=overlay.getContext('2d',{willReadFrequently:true}),state={x:0,y:0,zoom:1,rotation:0,brightness:100,contrast:100},undo=[],redo=[],pointer=null,tool='move',dirty=false,compare=false,locked=false;
 const msg=s=>$('cpof-editor-message').textContent=s;
 const snapshot=()=>({source,state:{...state},overlay:oc.getImageData(0,0,SIZE,SIZE)});
 const updateHistory=()=>{host.querySelector('[data-edit="undo"]').disabled=!undo.length||locked;host.querySelector('[data-edit="redo"]').disabled=!redo.length||locked;host.querySelector('[data-edit="save"]').disabled=!img||locked};
 const push=()=>{undo.push(snapshot());if(undo.length>20)undo.shift();redo=[];dirty=true;updateHistory()};
 function sync(){for(const key of ['x','y','zoom','brightness','contrast']){const v=key==='zoom'?Math.round(state.zoom*100):state[key];$('cpof-editor-'+key).value=v;$('cpof-editor-'+key+'-value').textContent=v+'%'}}
 function draw(){if(!img)return;ctx.filter='none';if(compare){paintBase(preview,originalImg||img);return}ctx.filter='brightness('+state.brightness+'%) contrast('+state.contrast+'%)';paintBase(preview,img,state);ctx.filter='none';ctx.drawImage(overlay,0,0)}
 async function restore(s){source=s.source;img=await load(source);state={...s.state};oc.putImageData(s.overlay,0,0);sync();draw()}
 function choose(id){tool=id;compare=false;host.querySelector('[data-edit="compare"]').setAttribute('aria-pressed','false');for(const b of host.querySelectorAll('[data-tool]'))b.setAttribute('aria-pressed',String(b.dataset.tool===id));for(const p of host.querySelectorAll('[data-tools]'))p.hidden=!p.dataset.tools.split(' ').includes(id);$('cpof-tool-name').textContent=toolList.find(t=>t[0]===id)[1];preview.style.cursor=id==='move'?'grab':'crosshair';draw()}
 const at=e=>{const r=preview.getBoundingClientRect();return{x:clamp((e.clientX-r.left)*SIZE/r.width,0,SIZE-1),y:clamp((e.clientY-r.top)*SIZE/r.height,0,SIZE-1)}};
 const brush=(a,b)=>{oc.save();oc.globalCompositeOperation=tool==='erase'?'destination-out':'source-over';oc.lineCap='round';oc.lineJoin='round';oc.lineWidth=Number($('cpof-editor-size').value)||6;oc.strokeStyle=$('cpof-editor-color').value;oc.beginPath();oc.moveTo(a.x,a.y);oc.lineTo(b.x+.01,b.y);oc.stroke();oc.restore();draw()};
 const reset=()=>{state={x:0,y:0,zoom:1,rotation:0,brightness:100,contrast:100};oc.clearRect(0,0,SIZE,SIZE);sync();draw()};
 const flatten=async c=>{source=exportImage(c);img=await load(source);reset()};
 preview.addEventListener('pointerdown',e=>{if(!img||locked||compare||pointer)return;const p=at(e);
 if(tool==='picker'){const pixel=ctx.getImageData(p.x,p.y,1,1).data;$('cpof-editor-color').value='#'+[...pixel.slice(0,3)].map(v=>v.toString(16).padStart(2,'0')).join('');choose('paint');return}
 if(tool==='fill'){push();const im=ctx.getImageData(0,0,SIZE,SIZE),hex=$('cpof-editor-color').value;const rgba=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)).concat(255);const before=im.data.slice();floodRegion(im,p.x,p.y,rgba,Number($('cpof-editor-tolerance').value));const diff=oc.getImageData(0,0,SIZE,SIZE);for(let i=0;i<before.length;i+=4)if(before[i]!==im.data[i]||before[i+1]!==im.data[i+1]||before[i+2]!==im.data[i+2])diff.data.set(im.data.subarray(i,i+4),i);oc.putImageData(diff,0,0);draw();return}
 if(!['move','paint','erase','crop'].includes(tool))return;
 if(tool!=='crop')push();pointer={id:e.pointerId,start:p,last:p};preview.setPointerCapture(e.pointerId);if(['paint','erase'].includes(tool))brush(p,p);
 });
 function cropBox(a,b){const size=Math.min(Math.max(Math.abs(b.x-a.x),Math.abs(b.y-a.y)),b.x<a.x?a.x:SIZE-a.x,b.y<a.y?a.y:SIZE-a.y);return{x:b.x<a.x?a.x-size:a.x,y:b.y<a.y?a.y-size:a.y,size}}
 preview.addEventListener('pointermove',e=>{if(!pointer||pointer.id!==e.pointerId)return;const p=at(e),last=pointer.last; if(tool==='move'){state.x=clamp(state.x+(p.x-last.x)*100/SIZE,-45,45);state.y=clamp(state.y+(p.y-last.y)*100/SIZE,-45,45);sync();draw()}else if(tool==='crop'){draw();const r=cropBox(pointer.start,p);ctx.save();ctx.strokeStyle='#00b9fa';ctx.lineWidth=2;ctx.setLineDash([5,4]);ctx.strokeRect(r.x,r.y,r.size,r.size);ctx.restore()}else brush(last,p);pointer.last=p});
 preview.addEventListener('pointerup',async e=>{if(!pointer||pointer.id!==e.pointerId)return;const p=pointer;pointer=null;if(tool==='crop'){const r=cropBox(p.start,at(e));draw();if(r.size<12)return;push();locked=true;updateHistory();try{const c=canvas();c.getContext('2d').drawImage(preview,r.x,r.y,r.size,r.size,0,0,SIZE,SIZE);await flatten(c)}catch(err){msg('Não foi possível aplicar o recorte.')}finally{locked=false;updateHistory()}}});
 preview.addEventListener('pointercancel',()=>{pointer=null;draw()});
 for(const key of ['x','y','zoom','brightness','contrast']){const el=$('cpof-editor-'+key);let started=false;el.addEventListener('pointerdown',()=>{if(img&&!locked&&!started){push();started=true}});el.addEventListener('input',()=>{if(!img||locked)return;if(!started){push();started=true}state[key]=Number(el.value)/(key==='zoom'?100:1);sync();draw()});el.addEventListener('change',()=>{started=false});el.addEventListener('blur',()=>{started=false})}
 for(const key of ['size','tolerance'])$('cpof-editor-'+key).oninput=e=>$('cpof-editor-'+key+'-value').textContent=e.target.value+(key==='size'?' px':'');
 async function action(id){if(locked)return;if(id==='close'){if(!dirty||confirm('Descartar os retoques não aplicados?')){host.remove();document.removeEventListener('keydown',keys,true)}return}if(!img)return;
 if(id==='compare'){compare=!compare;host.querySelector('[data-edit="compare"]').setAttribute('aria-pressed',String(compare));draw();return}
 compare=false;host.querySelector('[data-edit="compare"]').setAttribute('aria-pressed','false');locked=true;updateHistory();
 try{if(id==='left'||id==='right'){push();state.rotation=(state.rotation+(id==='left'?270:90))%360;draw()}
 if(id==='reset'){if(confirm('Reiniciar os ajustes desta imagem?')){push();reset()}}
 if(id==='original'){if(confirm('Restaurar a imagem original na prévia?')){push();source=original;img=await load(source);reset()}}
 if(id==='undo'&&undo.length){redo.push(snapshot());await restore(undo.pop())}
 if(id==='redo'&&redo.length){undo.push(snapshot());await restore(redo.pop())}
 if(id==='save'){draw();await onSave(exportImage(preview),original);host.remove();document.removeEventListener('keydown',keys,true)}
 }catch(e){console.warn(e);msg('Não foi possível concluir a edição. Tente novamente.')}finally{locked=false;updateHistory()}}
 function keys(e){if(!host.isConnected)return;if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();action('close')}else if((e.ctrlKey||e.metaKey)&&['z','y'].includes(e.key.toLowerCase())){e.preventDefault();e.stopImmediatePropagation();action(e.key.toLowerCase()==='y'||e.shiftKey?'redo':'undo')}else if(host.contains(e.target))e.stopPropagation()}
 document.addEventListener('keydown',keys,true);
 host.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(locked||pointer)return;if(b.dataset.tool){choose(b.dataset.tool);return}if(b.dataset.color){$('cpof-editor-color').value=b.dataset.color;return}if(b.dataset.edit)action(b.dataset.edit)});
 choose('move');updateHistory();load(source).then(async v=>{img=v;originalImg=await load(original).catch(()=>v);sync();draw();updateHistory();msg('')}).catch(e=>msg('Não foi possível abrir a imagem.'));
 host.querySelector('[data-tool="move"]').focus();return Promise.resolve();
}
