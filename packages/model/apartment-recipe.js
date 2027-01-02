// First rule in an incremental recipe system. Spatial facts are shared;
// edited columns invalidate their old and new neighborhoods, not the town.
import {compileRecipes} from './recipe-matcher.js?v=0.17.23';
import {spatial} from './continuous-space.js?v=0.17.23';
import {directWorld,directTop} from './direct-plan.js?v=0.17.23';
const RADIUS=8.5,CELL=2.5;
export const TOWER_RECIPES=Object.freeze([
 {id:'tower-original',subject:'tower',slot:'appearance',base:.20,gate:{fact:'type',op:'eq',value:'tower'},output:'original'},
 {id:'tower-apartment',subject:'tower',slot:'appearance',base:0,gate:{fact:'confidence',op:'gte',value:0},terms:[{fact:'confidence',from:0,to:1,weight:1}],output:'apartment'}
]);
const matcher=compileRecipes(TOWER_RECIPES,{margin:.04}),initialMatch=matcher.choose('tower',{type:'tower',confidence:0});
const box=([x,z],r=0)=>[x-r,x+r,z-r,z+r];
export const towerKey=(place,cell)=>place+':'+cell[0]+','+cell[1];
export function towerFacts(place){
 if(place?.kind!=='house')return [];
 return place.cells.map(cell=>({key:towerKey(place.id,cell),place:place.id,cell,center:directWorld(place,cell[0]*CELL,cell[1]*CELL),floors:directTop(place,cell)+1}));
}
export function apartmentConfidence(tower,neighbors){
 if(tower.floors<3)return 0;
 // A smooth height and distance score, not a grid pattern. One tall tower
 // can support a shorter neighbor; several modest nearby towers can combine.
 let support=0;
 for(const n of neighbors){
  if(n.key===tower.key||n.floors<3)continue;
  const d=Math.hypot(n.center[0]-tower.center[0],n.center[1]-tower.center[1]);if(d>=RADIUS)continue;
  support+=Math.max(0,1-d/RADIUS)*Math.min(1.4,(n.floors-2)/2);
 }
 return Math.min(1,support*Math.min(1.2,(tower.floors-2)/2));
}
export function createApartmentRecognizer(){
 const index=spatial(RADIUS),facts=new Map(),places=new Map(),states=new Map(),matches=new Map();
 let checked=0;
 const nearby=t=>index.query(box(t.center,RADIUS));
 function update(placeId,place=null){
  const dirty=new Set(),old=places.get(placeId)??[],next=towerFacts(place);
  if(old.length===next.length&&next.every((n,i)=>{const prior=facts.get(old[i])?.fact;return prior?.key===n.key&&prior.floors===n.floors&&prior.center.every((v,j)=>Math.abs(v-n.center[j])<1e-8)})){checked=0;return []}
  for(const key of old){const t=facts.get(key);for(const n of nearby(t.fact))dirty.add(n.key);index.remove(t.handle);facts.delete(key);dirty.add(key)}
  for(const t of next){facts.set(t.key,{fact:t,handle:index.add(t,box(t.center))});dirty.add(t.key)}
  if(next.length)places.set(placeId,next.map(t=>t.key));else places.delete(placeId);
  for(const t of next)for(const n of nearby(t))dirty.add(n.key);
  const changes=[];checked=0;
  for(const key of dirty){
   const t=facts.get(key)?.fact,prev=states.get(key)?.apartment??false;
   if(!t){if(states.has(key))changes.push({key,apartment:false,removed:true});states.delete(key);matches.delete(key);continue}
   const neighbors=nearby(t);checked++;const confidence=apartmentConfidence(t,neighbors);
   // Separate enter/leave thresholds keep tiny edits from causing flicker.
   const match=matcher.choose('tower',{type:'tower',confidence},matches.get(key)??initialMatch);matches.set(key,match);const apartment=match.winners.get('appearance')?.output==='apartment';const state={...t,apartment,confidence};states.set(key,state);
   if(apartment!==prev)changes.push(state);
  }
  return changes
 }
 return Object.freeze({update,get:key=>states.get(key),neighbors:key=>facts.has(key)?nearby(facts.get(key).fact):[],stats:()=>({towers:facts.size,checked}),values:()=>[...states.values()]})
}
