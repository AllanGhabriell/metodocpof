import {originalTrainerReference} from '../data/trainer-reference.mjs';
import {CASE_BY_ID} from '../data/case-catalog.mjs';
const safeImage=value=>typeof value==='string'&&/^data:image\/(png|jpeg|webp);base64,/.test(value)?value:null;
// The original fallback is only available when the existing authorization/default logic permits it.
export function consultationCases(stage,{source,originalAllowed=false,rows=[]}={}){
 if(source==='original'){
  if(!originalAllowed||stage==='oll')return [];
  return [...CASE_BY_ID.values()].filter(c=>c.stage===stage).map(c=>{
   const base=originalTrainerReference(stage,c.id);if(!base)return null;
   const edit=rows.find(r=>r.id===c.id&&r.stage===stage&&r.originalEdited===true);
   return {...base,algorithm:edit?edit.algorithm||'':base.algorithm,setup:edit?edit.setup||'':base.setup,imageUrl:safeImage(edit?.imageData)||base.imageUrl};
  }).filter(Boolean);
 }
 if(!source||source==='none')return [];
 return rows.filter(r=>r.stage===stage&&r.libraryApproved===true&&CASE_BY_ID.get(r.id)?.stage===stage).map(r=>({...r,imageUrl:safeImage(r.imageData)})).sort((a,b)=>CASE_BY_ID.get(a.id).ordinal-CASE_BY_ID.get(b.id).ordinal);
}
