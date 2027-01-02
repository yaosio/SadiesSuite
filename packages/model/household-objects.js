// Generic data-driven household object interpreter. Shapes are emitted as
// ordinary checked Workshop commands; no asset can run arbitrary code.
import {HOUSEHOLD_CATALOG} from './household-catalog.js?v=0.17.20';
const numbers=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite);
const shapes=new Set(['block','slab','panel','cylinder','sphere','wedge','cone','dome','pyramid']),roles=new Set(['wood','light','hue','metal','blue','coral','sage','glaze','textile']);
const fail=id=>{throw Error('Invalid household asset: '+id)};
const deepFreeze=v=>{if(v&&typeof v==='object'&&!Object.isFrozen(v)){for(const child of Object.values(v))deepFreeze(child);Object.freeze(v)}return v};
export function validateHouseholdCatalog(catalog){
 if(!catalog||Array.isArray(catalog)||typeof catalog!=='object')fail('catalog');
 for(const [id,a] of Object.entries(catalog)){
  if(!/^[a-z][a-z0-9-]*$/.test(id)||a.version!==1||a.id!==id||!numbers(a.foot,2)||a.foot.some(n=>n<=0)||!Number.isFinite(a.height)||a.height<=0||!Array.isArray(a.parts)||!a.parts.length||!Array.isArray(a.strokes)||!a.spots||Array.isArray(a.spots)||typeof a.spots!=='object')fail(id);
  if(a.tints!==undefined&&(!a.tints||Array.isArray(a.tints)||typeof a.tints!=='object'||Object.entries(a.tints).some(([role,tint])=>!roles.has(role)||typeof tint!=='string'||!/^#[0-9a-f]{6}$/i.test(tint))))fail(id);
  for(const p of a.parts){
   if(typeof p.name!=='string'||!/^[a-z][a-z0-9-]*$/.test(p.name)||!shapes.has(p.shape)||!roles.has(p.finish)||!numbers(p.size,3)||p.size.some(n=>n<.125||n>20)||!numbers(p.position,3)||p.position[1]-p.size[1]/2<-1e-7||p.position[1]+p.size[1]/2>a.height+1e-7||Math.abs(p.position[0])+p.size[0]/2>a.foot[0]/2+1e-7||Math.abs(p.position[2])+p.size[2]/2>a.foot[1]/2+1e-7)fail(id);
  }
  for(const s of a.strokes){
   if(!Number.isInteger(s.part)||!a.parts[s.part]||!Number.isInteger(s.face)||s.face<0||s.face>5||!/^#[0-9a-f]{6}$/i.test(s.color)||!Number.isFinite(s.width)||s.width<=0||!Array.isArray(s.points)||s.points.length<2||s.points.some(p=>!numbers(p,2)||p.some(x=>x<0||x>1024)))fail(id);
  }
  for(const [name,s] of Object.entries(a.spots)){
   if(!/^[a-z][a-z0-9-]*$/.test(name)||!Number.isInteger(s.part)||!a.parts[s.part]||!['block','slab'].includes(a.parts[s.part].shape)||!Array.isArray(s.allows)||!s.allows.length||s.allows.some(k=>!Object.hasOwn(catalog,k)))fail(id);
  }
 }
 return deepFreeze(catalog);
}
const catalog=validateHouseholdCatalog(HOUSEHOLD_CATALOG);
export const householdTints=kind=>catalog[kind]?.tints??Object.freeze({});
export const householdSpecs=Object.freeze(Object.fromEntries(Object.entries(catalog).map(([id,a])=>[id,Object.freeze({foot:a.foot,height:a.height,partCount:a.parts.length})])));
const validSurface=(center,foot,allows)=>numbers(center,3)&&numbers(foot,2)&&foot.every(v=>v>0)&&Array.isArray(allows)&&allows.every(k=>Object.hasOwn(householdSpecs,k));
export function householdSurface(center,foot,allows){
 if(!validSurface(center,foot,allows))throw Error('Invalid object support surface.');
 return Object.freeze({center:Object.freeze([...center]),foot:Object.freeze([...foot]),allows:Object.freeze([...allows])});
}
export function assetOnSurface(kind,surface,offset=[0,0]){
 const spec=householdSpecs[kind];
 if(!spec||!surface||!validSurface(surface.center,surface.foot,surface.allows)||!surface.allows.includes(kind)||!numbers(offset,2))return null;
 if(offset.some((n,i)=>Math.abs(n)+spec.foot[i]/2>surface.foot[i]/2+1e-7))return null;
 return [surface.center[0]+offset[0],surface.center[1],surface.center[2]+offset[1]];
}
export function emitHousehold(kind,origin,p,paint,finishes,prefix='',observe=null){
 if(!Object.hasOwn(catalog,kind)||!numbers(origin,3))throw Error('Invalid household object placement.');
 const asset=catalog[kind],ids=[],surfaces={};
 // Preserve object-local coordinates and semantic part names. A caller may
 // rotate/translate the resulting primitives, but cannot bypass model edits.
 for(const part of asset.parts){
  const pos=origin.map((n,i)=>n+part.position[i]),finish=finishes[part.finish];
  if(finish===undefined)throw Error('Missing household material role: '+part.finish);
  ids.push(p(prefix+part.name,part.shape,[...part.size],...pos,finish));
 }
 for(const s of asset.strokes)paint(ids[s.part],s.face,s.points.map(p=>[...p]),s.color,s.width);
 for(const [name,s] of Object.entries(asset.spots)){
  const part=asset.parts[s.part],center=origin.map((n,i)=>n+part.position[i]+(i===1?part.size[1]/2:0));
  surfaces[name]=householdSurface(center,[part.size[0],part.size[2]],s.allows);
 }
 observe?.(kind,ids);
 return Object.freeze(surfaces);
}
